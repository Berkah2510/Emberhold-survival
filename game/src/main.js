// Boot + loop, screens: title -> play -> game over; pause overlay. Shot staging for screenshots.
import { STEP, FIELD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, updateWorldRespawns } from './world.js';
import { createPlayer, updatePlayer, playerAttack } from './player.js';
import { createInventory, tryEatBerries } from './inventory.js';
import { createBuildState, getBuildGhost, tryPlaceBuild, BUILD_TYPES } from './build.js';
import { createCreatures, updateCreatures, applyPlayerAttackHit } from './creatures.js';
import { createGatherState, updateGatherAnim, tryGather } from './gather.js';
import { createHud, updateHud, drawHud } from './hud.js';
import { createTimeCycle, getTimeInfo, updateTimeCycle } from './timecycle.js';
import { drawWorld } from './render.js';
import { createInput, ACTION_PAUSE, ACTION_INTERACT, ACTION_CLICK } from './input.js';
import { stageShot, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './shots.js';
import { createAudio } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : ((Math.random() * 0xffffffff) >>> 0);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
}
resize();
window.addEventListener('resize', resize);

function getView() {
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  return { scale, x: (canvas.width - FIELD.width * scale) / 2, y: (canvas.height - FIELD.height * scale) / 2 };
}

function announce(msg) { if (status) status.textContent = msg; }

function makeGameState(s) {
  return {
    seed: s,
    rng: createRandom(s),
    world: createWorld(createRandom(s ^ 0x9e3779b9)),
    player: createPlayer(),
    inv: createInventory(),
    build: createBuildState(),
    creatures: createCreatures(createRandom(s ^ 0x85ebca6b)),
    gather: createGatherState(),
    hud: createHud(),
    time: createTimeCycle(),
    screen: SCREEN_TITLE,
    paused: false,
    overReason: '',
    t: 0,
    nightStingPlayed: false,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPortrait(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b59b5a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#2d5f8a';
  ctx.beginPath(); ctx.roundRect(-18, 0, 36, 34, 8); ctx.fill();
  ctx.fillStyle = '#d9b38c';
  ctx.beginPath(); ctx.arc(0, -14, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3b2a1f';
  ctx.beginPath(); ctx.arc(0, -20, 18, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.arc(-6, -14, 2.2, 0, Math.PI * 2); ctx.arc(6, -14, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(16, 4); ctx.lineTo(34, -16); ctx.stroke();
  ctx.restore();
}

function drawTitle(ctx, g) {
  const ti = getTimeInfo(g.time);
  drawWorld(ctx, g.world, g.player, g.creatures, g.build, g.inv, ti, g.t);
  drawNightOverlay(ctx, g, ti);
  ctx.fillStyle = 'rgba(20, 30, 18, 0.72)';
  roundRect(ctx, 340, 120, 600, 460, 14); ctx.fill();
  ctx.strokeStyle = '#b59b5a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#f3e8c2'; ctx.font = 'bold 72px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Emberhold', FIELD.width / 2, 200);
  ctx.fillStyle = '#d8ccb0'; ctx.font = '24px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('A small survival tale in the wilds', FIELD.width / 2, 245);
  drawPortrait(ctx, FIELD.width / 2, 340);
  ctx.fillStyle = '#efe6cf'; ctx.font = '20px system-ui, -apple-system, "Segoe UI", sans-serif';
  const lines = [
    'WASD / Arrows: Move    ·    Mouse: Aim',
    'E: Gather / Use    ·    Click: Attack / Place',
    'F: Eat Berry    ·    B: Build Mode    ·    P: Pause',
  ];
  for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], FIELD.width / 2, 430 + i * 32);
  ctx.fillStyle = '#f2b84b'; ctx.font = 'bold 28px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('Press Enter or Click to Begin', FIELD.width / 2, 540);
}

function drawNightOverlay(ctx, g, ti) {
  const darkness = 1 - ti.light;
  if (darkness <= 0.05) return;
  const lights = [];
  for (const b of g.world.built) {
    if (b.type === 'campfire') lights.push({ x: b.x, y: b.y - 10, r: 220 });
    if (b.type === 'torch') lights.push({ x: b.x, y: b.y - 30, r: 160 });
  }
  if (ti.isNight) lights.push({ x: g.player.x, y: g.player.y, r: 90 });

  ctx.save();
  ctx.fillStyle = `rgba(8, 12, 28, ${0.55 * darkness})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const grad = ctx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
    grad.addColorStop(0, `rgba(0,0,0,${0.95 * darkness})`);
    grad.addColorStop(0.6, `rgba(0,0,0,${0.45 * darkness})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  if (ti.isNight) {
    ctx.save();
    ctx.fillStyle = '#e9eef7';
    for (let i = 0; i < 80; i++) {
      const sx = (i * 97) % FIELD.width;
      const sy = (i * 53) % 220;
      const tw = (Math.sin(g.t * 2 + i) + 1) * 0.5;
      ctx.globalAlpha = 0.3 + tw * 0.7;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.restore();
  }
}

function drawSky(ctx, ti) {
  const grad = ctx.createLinearGradient(0, 0, 0, 220);
  grad.addColorStop(0, ti.skyTop);
  grad.addColorStop(1, ti.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, 220);
  if (!ti.isNight) {
    ctx.fillStyle = '#ffd36b';
    ctx.beginPath(); ctx.arc(ti.sunX, Math.max(40, ti.sunY * 0.35), 28, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#e8e6d8';
    ctx.beginPath(); ctx.arc(ti.moonX, Math.max(50, ti.moonY * 0.35), 22, 0, Math.PI * 2); ctx.fill();
  }
}

function drawGameOver(ctx, g) {
  ctx.fillStyle = 'rgba(10, 10, 12, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = 'rgba(28, 22, 18, 0.9)';
  roundRect(ctx, 390, 200, 500, 260, 12); ctx.fill();
  ctx.strokeStyle = '#b59b5a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f3e8c2'; ctx.font = 'bold 56px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Game Over', FIELD.width / 2, 260);
  ctx.fillStyle = '#e0d4b8'; ctx.font = '24px system-ui, -apple-system, "Segoe UI", sans-serif';
  const reason = g.overReason === 'starve' ? 'You succumbed to hunger.' : 'The wolves got you.';
  ctx.fillText(reason, FIELD.width / 2, 315);
  ctx.fillText(`Survived ${g.time.dayCount} day${g.time.dayCount === 1 ? '' : 's'}`, FIELD.width / 2, 350);
  ctx.fillStyle = '#f2b84b'; ctx.font = 'bold 24px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('Press Enter or Click to Restart', FIELD.width / 2, 410);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = 'rgba(20, 26, 18, 0.88)';
  roundRect(ctx, 470, 270, 340, 140, 10); ctx.fill();
  ctx.strokeStyle = '#b59b5a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f3e8c2'; ctx.font = 'bold 44px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Paused', FIELD.width / 2, 320);
  ctx.fillStyle = '#e0d4b8'; ctx.font = '20px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('Press P to resume', FIELD.width / 2, 365);
}

function render(g) {
  const view = getView();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#11141b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

  const ti = getTimeInfo(g.time);
  drawSky(ctx, ti);
  drawWorld(ctx, g.world, g.player, g.creatures, g.build, g.inv, ti, g.t);
  drawNightOverlay(ctx, g, ti);

  if (g.screen === SCREEN_PLAY) {
    drawHud(ctx, g.hud, g.player, g.inv, g.build, ti, g.time.dayCount);
    if (g.paused) drawPause(ctx);
  } else if (g.screen === SCREEN_TITLE) {
    drawTitle(ctx, g);
  } else if (g.screen === SCREEN_OVER) {
    drawHud(ctx, g.hud, g.player, g.inv, g.build, ti, g.time.dayCount);
    drawGameOver(ctx, g);
  }
}

function runShot(name) {
  const s = stageShot(name, seed);
  s.build._px = s.player.x; s.build._py = s.player.y;
  let painted = 0;
  function paint() {
    render(s);
    painted++;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let g = makeGameState(seed);
  const input = createInput(canvas);
  const audio = createAudio();
  let accumulator = 0;
  let last = performance.now();

  function restart() {
    g = makeGameState(((Math.random() * 0xffffffff) >>> 0));
    accumulator = 0;
    announce('Emberhold. Survive the wilds.');
  }

  function startPlay() {
    g.screen = SCREEN_PLAY;
    g.paused = false;
    g.time.t = 0.28;
    announce('Day 1. Gather, build, survive.');
  }

  function doStep(dt) {
    g.t += dt;
    updateTimeCycle(g.time, dt);
    const ti = getTimeInfo(g.time);
    if (ti.isNight && !g.nightStingPlayed) { g.nightStingPlayed = true; audio.nightSting(); }
    if (!ti.isNight) g.nightStingPlayed = false;

    updateWorldRespawns(g.world, dt);
    updateGatherAnim(g.gather, dt);
    const dir = input.dir();
    updatePlayer(g.player, dir.x, dir.y, dt, ti.isNight);
    if (g.build.mode) getBuildGhost(g.build, g.player, g.world, g.inv, input.state.mouseX, input.state.mouseY);

    let nearFire = 0;
    for (const b of g.world.built) {
      if (b.type === 'campfire') {
        const d = Math.hypot(b.x - g.player.x, b.y - g.player.y);
        nearFire = Math.max(nearFire, Math.max(0, 1 - d / 220));
      }
      if (b.type === 'torch') {
        const d = Math.hypot(b.x - g.player.x, b.y - g.player.y);
        nearFire = Math.max(nearFire, Math.max(0, 1 - d / 140) * 0.5);
      }
    }
    audio.setFireLevel(nearFire);

    updateCreatures(g.creatures, dt, g.world, g.player, g.inv, ti, audio);
    updateHud(g.hud, g.player, dt);

    if (g.player.dead) {
      g.screen = SCREEN_OVER;
      g.overReason = g.player.deadBy || 'wolf';
      announce(g.overReason === 'starve' ? 'You starved.' : 'You were defeated.');
    }
  }

  function handleActions() {
    const a = input.takeActions();
    if (a.actions & ACTION_PAUSE) {
      if (g.screen === SCREEN_PLAY) { g.paused = !g.paused; announce(g.paused ? 'Paused.' : 'Resumed.'); }
    }
    if (g.screen === SCREEN_TITLE) {
      if (a.clicked) { audio.unlock(); startPlay(); }
    }
    if (g.screen === SCREEN_OVER) {
      if (a.clicked) { audio.unlock(); restart(); startPlay(); }
    }
    if (g.screen !== SCREEN_PLAY || g.paused) return;

    audio.unlock();
    if (a.slot >= 0) {
      g.inv.selected = a.slot;
      if (a.slot === 4) g.build.mode = !g.build.mode;
    }
    if (a.toggleBuild) { g.build.mode = !g.build.mode; g.inv.selected = g.build.mode ? 4 : g.inv.selected; }
    if (a.cycle !== 0 && g.build.mode) {
      g.build.typeIndex = (g.build.typeIndex + a.cycle + BUILD_TYPES.length) % BUILD_TYPES.length;
    }
    if (a.eat) { if (tryEatBerries(g.inv, g.player)) { audio.eat(); announce('Ate berries.'); } }
    if (a.clicked) {
      if (g.build.mode) {
        if (tryPlaceBuild(g.build, g.world, g.inv, audio)) { audio.place(); announce('Built.'); }
      } else {
        if (playerAttack(g.player)) { audio.swing(); applyPlayerAttackHit(g.creatures, g.player, g.world, g.inv, audio); }
      }
    }
    if (a.actions & ACTION_INTERACT) {
      const did = tryGather(g.world, g.player, g.inv, input.state.mouseX, input.state.mouseY, audio, g.rng);
      if (did) g.player.swingT = 0.2;
    }
  }

  window.addEventListener('keydown', (e) => {
    if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
      if (g.screen === SCREEN_TITLE) { audio.unlock(); startPlay(); e.preventDefault(); }
      else if (g.screen === SCREEN_OVER) { audio.unlock(); restart(); startPlay(); e.preventDefault(); }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && g.screen === SCREEN_PLAY) g.paused = true;
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (g.screen === SCREEN_PLAY && !g.paused) {
      accumulator += dt;
      while (accumulator >= STEP) {
        doStep(STEP);
        accumulator -= STEP;
        if (g.screen !== SCREEN_PLAY) { accumulator = 0; break; }
      }
    } else {
      accumulator = 0;
      if (g.screen === SCREEN_TITLE) g.t += dt;
    }
    render(g);
  }

  announce('Emberhold. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();