// The painter. Everything visible in the meadow is drawn here from code: the sky and its sun, moon
// and stars, the far treeline, layered grass, trees, rocks and berry bushes, the built campfire,
// walls and torch posts, the survivor and the creatures, loose loot, the little numbers that pop
// off gathered resources, and the night's darkness with its warm pools of light. Nothing is loaded
// from disk. The HUD lives in hud.js and is called at the end of each frame.
import { FIELD, PALETTE, PLAYER, TIME } from './config.js';
import { skyFor, isNight } from './timecycle.js';
import { drawHud, drawTitle, drawPaused, drawGameOver, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './hud.js';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };

const { width: W, height: H } = FIELD;

const MAX_PARTICLES = 320;

/** Append a particle, dropping the oldest when the cap is reached. */
export function addParticle(world, particle) {
  if (world.particles.length > MAX_PARTICLES) world.particles.shift();
  world.particles.push(particle);
}

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function drawShadow(ctx, x, y, rx, ry, alpha) {
  ctx.fillStyle = `rgba(20, 34, 18, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function radial(ctx, x, y, r, inner, outer) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  return g;
}

let WORLD_STARS = [];
function setStars(stars) {
  WORLD_STARS = stars;
}

// ---------------------------------------------------------------- world pieces

function drawSky(ctx, cycle, time) {
  const sky = skyFor(cycle, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.skyHeight + 120);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(1, sky.bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, FIELD.skyHeight + 130);

  if (sky.stars > 0.02) {
    ctx.save();
    ctx.globalAlpha = sky.stars;
    for (let s = 0; s < WORLD_STARS.length; s += 1) {
      const star = WORLD_STARS[s];
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
      ctx.fillStyle = `rgba(230, 236, 255, ${0.35 + tw * 0.65})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size * (0.7 + tw * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (sky.sunAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = sky.sunAlpha;
    const glow = ctx.createRadialGradient(sky.sunX, sky.sunY, 0, sky.sunX, sky.sunY, 120);
    glow.addColorStop(0, 'rgba(255, 220, 130, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 190, 90, 0.28)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sky.sunX - 130, sky.sunY - 130, 260, 260);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sky.sunX, sky.sunY, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (sky.moonAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = sky.moonAlpha;
    const glow = ctx.createRadialGradient(sky.moonX, sky.moonY, 0, sky.moonX, sky.moonY, 90);
    glow.addColorStop(0, 'rgba(190, 205, 255, 0.5)');
    glow.addColorStop(1, 'rgba(150, 170, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sky.moonX - 95, sky.moonY - 95, 190, 190);
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(sky.moonX, sky.moonY, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150, 165, 205, 0.55)';
    ctx.beginPath();
    ctx.arc(sky.moonX - 7, sky.moonY - 4, 4, 0, Math.PI * 2);
    ctx.arc(sky.moonX + 6, sky.moonY + 5, 3, 0, Math.PI * 2);
    ctx.arc(sky.moonX + 3, sky.moonY - 8, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFarTrees(ctx, world) {
  for (let layer = 0; layer < 2; layer += 1) {
    ctx.fillStyle = layer === 0 ? PALETTE.forestFar : PALETTE.forestNear;
    const baseY = FIELD.skyHeight + (layer === 0 ? 24 : 58);
    ctx.beginPath();
    for (let i = 0; i < world.farTrees.length; i += 1) {
      const t = world.farTrees[i];
      if ((i % 2) !== layer) continue;
      const h = (58 + t.shade * 42) * t.scale;
      ctx.moveTo(t.x - 30 * t.scale, baseY);
      ctx.lineTo(t.x, baseY - h);
      ctx.lineTo(t.x + 30 * t.scale, baseY);
      ctx.closePath();
    }
    ctx.fill();
    ctx.fillRect(0, baseY - 4, W, 10);
  }
}

function drawGround(ctx, world) {
  const grad = ctx.createLinearGradient(0, FIELD.skyHeight, 0, H);
  grad.addColorStop(0, PALETTE.meadowDark);
  grad.addColorStop(0.25, PALETTE.meadow);
  grad.addColorStop(1, PALETTE.meadowLight);
  ctx.fillStyle = grad;
  ctx.fillRect(0, FIELD.skyHeight, W, H - FIELD.skyHeight);

  for (let i = 0; i < world.patches.length; i += 1) {
    const p = world.patches[i];
    ctx.fillStyle = p.shade < 0.5 ? 'rgba(74, 110, 52, 0.35)' : 'rgba(160, 190, 110, 0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const pathGrad = ctx.createLinearGradient(0, FIELD.skyHeight + 30, 0, H);
  pathGrad.addColorStop(0, 'rgba(138, 106, 67, 0)');
  pathGrad.addColorStop(1, 'rgba(138, 106, 67, 0.22)');
  ctx.fillStyle = pathGrad;
  ctx.beginPath();
  ctx.ellipse(world.campSite.x, world.campSite.y + 90, 300, 210, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < world.grass.length; i += 1) {
    const g = world.grass[i];
    const shade = g.shade < 0.33 ? PALETTE.grassDark : g.shade < 0.7 ? PALETTE.grass : PALETTE.meadowLight;
    ctx.strokeStyle = shade;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.quadraticCurveTo(g.x + g.lean * 5, g.y - g.h * 0.6, g.x + g.lean * 9, g.y - g.h);
    ctx.stroke();
  }

  for (let i = 0; i < world.flowers.length; i += 1) {
    const f = world.flowers[i];
    ctx.strokeStyle = PALETTE.grassDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x, f.y - 7);
    ctx.stroke();
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 8, f.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, tree, time) {
  const s = tree.scale;
  const sway = Math.sin(time * 1.3 + tree.sway) * 2 + (tree.shake > 0 ? Math.sin(tree.shake * 40) * tree.shake * 4 : 0);
  drawShadow(ctx, tree.x + 6, tree.y + 3, 34 * s, 11 * s, 0.28);
  if (!tree.alive) {
    ctx.fillStyle = PALETTE.trunkDark;
    ctx.fillRect(tree.x - 8 * s, tree.y - 16 * s, 16 * s, 16 * s);
    ctx.fillStyle = '#a98b5c';
    ctx.beginPath();
    ctx.ellipse(tree.x, tree.y - 16 * s, 8 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6a43';
    ctx.fillRect(tree.x - 13 * s, tree.y - 4, 26 * s, 5);
    return;
  }
  ctx.fillStyle = PALETTE.trunk;
  ctx.beginPath();
  ctx.moveTo(tree.x - 7 * s, tree.y);
  ctx.lineTo(tree.x - 4 * s + sway * 0.4, tree.y - 56 * s);
  ctx.lineTo(tree.x + 5 * s + sway * 0.4, tree.y - 56 * s);
  ctx.lineTo(tree.x + 8 * s, tree.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.trunkDark;
  ctx.fillRect(tree.x + 1 * s, tree.y - 50 * s, 4 * s, 50 * s);

  const cx = tree.x + sway;
  const cy = tree.y - 70 * s;
  const blobs = [
    [-20, 8, 26], [20, 6, 25], [0, -14, 30], [-8, 24, 22], [14, 22, 20], [0, 30, 20],
  ];
  ctx.fillStyle = PALETTE.canopyDark;
  for (let i = 0; i < blobs.length; i += 1) {
    const b = blobs[i];
    ctx.beginPath();
    ctx.arc(cx + b[0] * s, cy + b[1] * s, b[2] * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = tree.tint < 0.5 ? PALETTE.canopy : PALETTE.canopyLight;
  for (let i = 0; i < blobs.length; i += 1) {
    const b = blobs[i];
    ctx.beginPath();
    ctx.arc(cx + b[0] * s - 2, cy + b[1] * s - 3, b[2] * s * 0.86, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(180, 220, 130, 0.28)';
  ctx.beginPath();
  ctx.arc(cx - 10 * s, cy - 16 * s, 15 * s, 0, Math.PI * 2);
  ctx.arc(cx + 12 * s, cy - 4 * s, 11 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, rock) {
  const s = rock.scale;
  drawShadow(ctx, rock.x + 4, rock.y + 2, 24 * s, 8 * s, 0.26);
  if (!rock.alive) {
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y - 4, 12 * s, 5 * s, rock.tilt, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.tilt * 0.15);
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(-22 * s, 0);
  ctx.lineTo(-16 * s, -18 * s);
  ctx.lineTo(-2 * s, -26 * s);
  ctx.lineTo(14 * s, -20 * s);
  ctx.lineTo(22 * s, -6 * s);
  ctx.lineTo(12 * s, 2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(-18 * s, -2);
  ctx.lineTo(-13 * s, -16 * s);
  ctx.lineTo(-1 * s, -22 * s);
  ctx.lineTo(11 * s, -17 * s);
  ctx.lineTo(16 * s, -6 * s);
  ctx.lineTo(6 * s, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rockLight;
  ctx.beginPath();
  ctx.moveTo(-11 * s, -15 * s);
  ctx.lineTo(-1 * s, -20 * s);
  ctx.lineTo(4 * s, -16 * s);
  ctx.lineTo(-6 * s, -12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 48, 58, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(2 * s, -18 * s);
  ctx.lineTo(6 * s, -8 * s);
  ctx.lineTo(1 * s, -2 * s);
  ctx.stroke();
  ctx.restore();
}

function drawBush(ctx, bush) {
  const s = bush.scale;
  drawShadow(ctx, bush.x + 3, bush.y + 2, 22 * s, 7 * s, 0.24);
  if (!bush.alive) {
    ctx.strokeStyle = '#4d5a3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bush.x - 10, bush.y);
    ctx.lineTo(bush.x - 4, bush.y - 10);
    ctx.moveTo(bush.x + 2, bush.y);
    ctx.lineTo(bush.x + 8, bush.y - 8);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = PALETTE.bush;
  ctx.beginPath();
  ctx.ellipse(bush.x, bush.y - 12 * s, 24 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(bush.x - 12 * s, bush.y - 16 * s, 13 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(bush.x + 12 * s, bush.y - 15 * s, 12 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.bushLight;
  ctx.beginPath();
  ctx.ellipse(bush.x - 4 * s, bush.y - 22 * s, 10 * s, 6 * s, -0.3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < bush.berries; i += 1) {
    const a = (i / Math.max(1, bush.berries)) * Math.PI * 2 + bush.x;
    const bx = bush.x + Math.cos(a) * 14 * s;
    const by = bush.y - 12 * s + Math.sin(a) * 9 * s;
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(bx, by, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.berryLight;
    ctx.beginPath();
    ctx.arc(bx - 0.8, by - 0.9, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfire(ctx, b, time) {
  const flick = 0.85 + Math.sin(time * 9 + b.flicker) * 0.1 + Math.sin(time * 21 + b.flicker) * 0.05;
  const glowR = 150 * flick;
  ctx.fillStyle = radial(ctx, b.x, b.y - 10, glowR, 'rgba(255, 176, 84, 0.42)', 'rgba(255, 140, 60, 0)');
  ctx.beginPath();
  ctx.arc(b.x, b.y - 10, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(b.x, b.y);
  for (let i = 0; i < 5; i += 1) {
    ctx.save();
    ctx.rotate((i / 5) * Math.PI * 2 + 0.2);
    ctx.fillStyle = i % 2 === 0 ? '#6f4a2a' : '#825834';
    ctx.fillRect(-4, -6, 26, 8);
    ctx.restore();
  }
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath();
  ctx.ellipse(0, -2, 26, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  const h = 30 * flick;
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.quadraticCurveTo(-10, -h * 0.6, 0, -h);
  ctx.quadraticCurveTo(10, -h * 0.6, 14, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.moveTo(-8, -4);
  ctx.quadraticCurveTo(-5, -h * 0.55, 2, -h * 0.78);
  ctx.quadraticCurveTo(7, -h * 0.4, 8, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.ellipse(1, -9, 4.5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWall(ctx, b) {
  drawShadow(ctx, b.x + 4, b.y + 2, 30, 8, 0.28);
  ctx.fillStyle = '#5c4026';
  ctx.fillRect(b.x - 28, b.y - 4, 56, 6);
  for (let i = 0; i < 5; i += 1) {
    const px = b.x - 24 + i * 12;
    const h = 30 + ((i * 7) % 9);
    ctx.fillStyle = i % 2 === 0 ? '#b07a3e' : '#9a6933';
    ctx.beginPath();
    ctx.moveTo(px - 5, b.y);
    ctx.lineTo(px - 5, b.y - h + 5);
    ctx.lineTo(px, b.y - h);
    ctx.lineTo(px + 5, b.y - h + 5);
    ctx.lineTo(px + 5, b.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(70, 45, 24, 0.5)';
    ctx.fillRect(px + 2, b.y - h + 8, 2, h - 10);
  }
  ctx.strokeStyle = '#7a5a32';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(b.x - 26, b.y - 20);
  ctx.lineTo(b.x + 26, b.y - 22);
  ctx.stroke();
}

function drawTorchPost(ctx, b, time) {
  const flick = 0.85 + Math.sin(time * 10 + b.flicker) * 0.12;
  drawShadow(ctx, b.x + 3, b.y + 2, 10, 4, 0.24);
  ctx.fillStyle = PALETTE.trunkDark;
  ctx.fillRect(b.x - 3, b.y - 54, 6, 54);
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(b.x - 2, b.y - 54, 2.5, 54);
  ctx.fillStyle = '#4a3326';
  ctx.fillRect(b.x - 8, b.y - 56, 16, 5);
  const glowR = 54 * flick;
  ctx.fillStyle = radial(ctx, b.x, b.y - 64, glowR, 'rgba(255, 186, 92, 0.4)', 'rgba(255, 150, 60, 0)');
  ctx.beginPath();
  ctx.arc(b.x, b.y - 64, glowR, 0, Math.PI * 2);
  ctx.fill();
  const h = 18 * flick;
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(b.x - 7, b.y - 56);
  ctx.quadraticCurveTo(b.x - 4, b.y - 56 - h * 0.7, b.x, b.y - 56 - h);
  ctx.quadraticCurveTo(b.x + 4, b.y - 56 - h * 0.7, b.x + 7, b.y - 56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y - 60, 3.5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBuilt(ctx, b, time) {
  if (b.type === 'campfire') drawCampfire(ctx, b, time);
  else if (b.type === 'wall') drawWall(ctx, b);
  else if (b.type === 'torchpost') drawTorchPost(ctx, b, time);
}

// ---------------------------------------------------------------- the survivor

export function drawSurvivor(ctx, x, y, opts) {
  const {
    facing = -Math.PI / 2,
    walkPhase = 0,
    moving = false,
    swing = -1,
    torch = false,
    time = 0,
    hurt = 0,
    carrying = false,
    scale = 1,
  } = opts;
  const fx = Math.cos(facing);
  const flip = fx < 0 ? -1 : 1;
  const bob = moving ? Math.sin(walkPhase * 2) * 1.6 : Math.sin(walkPhase) * 0.8;
  const legSwing = moving ? Math.sin(walkPhase) * 7 : 0;

  ctx.save();
  ctx.translate(x, y);
  drawShadow(ctx, 3, 1, 17, 6, 0.3);
  ctx.scale(flip * scale, scale);
  ctx.translate(0, bob);

  if (hurt > 0) {
    ctx.fillStyle = `rgba(226, 84, 63, ${0.5 * hurt})`;
    ctx.beginPath();
    ctx.ellipse(0, -30, 20, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = PALETTE.playerBoot;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -20);
  ctx.lineTo(-5 + legSwing, -5);
  ctx.moveTo(5, -20);
  ctx.lineTo(6 - legSwing, -5);
  ctx.stroke();
  ctx.strokeStyle = '#2f231b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-5 + legSwing, -5);
  ctx.lineTo(-2 + legSwing, -4);
  ctx.moveTo(6 - legSwing, -5);
  ctx.lineTo(9 - legSwing, -4);
  ctx.stroke();

  ctx.fillStyle = PALETTE.playerCloakDark;
  ctx.beginPath();
  ctx.moveTo(-11, -42);
  ctx.quadraticCurveTo(-16, -30, -13, -17);
  ctx.lineTo(12, -17);
  ctx.quadraticCurveTo(15, -31, 10, -42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(-8, -41);
  ctx.quadraticCurveTo(-12, -30, -9, -19);
  ctx.lineTo(8, -19);
  ctx.quadraticCurveTo(12, -31, 8, -41);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.moveTo(-6, -39);
  ctx.lineTo(-8, -22);
  ctx.lineTo(-4, -22);
  ctx.lineTo(-2, -39);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.playerScarf;
  ctx.beginPath();
  ctx.ellipse(0, -42, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(6, -42, 4, 12);

  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(0, -52, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerHair;
  ctx.beginPath();
  ctx.arc(-1, -54, 8.5, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-6, -52, 3.5, 6, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerSkinDark;
  ctx.beginPath();
  ctx.arc(5.5, -51, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2320';
  ctx.beginPath();
  ctx.arc(4.5, -54, 1.2, 0, Math.PI * 2);
  ctx.fill();

  let armAngle = -0.5;
  if (swing >= 0) {
    const s = Math.sin(Math.min(1, swing) * Math.PI);
    armAngle = -1.5 + s * 2.3;
  }
  ctx.save();
  ctx.translate(4, -36);
  ctx.rotate(armAngle);
  ctx.strokeStyle = PALETTE.playerSkin;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(15, 2);
  ctx.stroke();
  ctx.translate(15, 2);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-3, 2);
  ctx.lineTo(9, -12);
  ctx.stroke();
  ctx.fillStyle = '#b9c3cd';
  ctx.beginPath();
  ctx.moveTo(5, -12);
  ctx.lineTo(14, -16);
  ctx.lineTo(16, -8);
  ctx.lineTo(8, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8b95a3';
  ctx.beginPath();
  ctx.moveTo(9, -12);
  ctx.lineTo(14, -16);
  ctx.lineTo(12, -10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (torch) {
    const flick = 0.9 + Math.sin(time * 12) * 0.1;
    ctx.save();
    ctx.translate(-11, -34);
    ctx.rotate(-0.45);
    ctx.strokeStyle = '#6f4a2a';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -12);
    ctx.stroke();
    const glow = ctx.createRadialGradient(0, -16, 0, 0, -16, 34 * flick);
    glow.addColorStop(0, 'rgba(255, 200, 110, 0.85)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -16, 34 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.quadraticCurveTo(-2, -20, 0, -25 * flick);
    ctx.quadraticCurveTo(3, -20, 4, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.ellipse(0, -16, 2, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (carrying) {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-13, -38, 4, 16);
    ctx.fillRect(-11, -36, 4, 14);
    ctx.fillStyle = '#a8763c';
    ctx.fillRect(-14, -40, 5, 4);
  }

  ctx.restore();
}

// ---------------------------------------------------------------- creatures

function drawWolf(ctx, wolf, time) {
  ctx.save();
  ctx.translate(wolf.x, wolf.y);
  drawShadow(ctx, 3, 1, 24, 8, 0.32);
  const flip = Math.cos(wolf.facing) < 0 ? -1 : 1;
  ctx.scale(flip, 1);
  const gait = Math.sin(wolf.gait) * 4;
  const body = wolf.hurtFlash > 0 ? '#6a3a3a' : PALETTE.wolf;

  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.lineTo(-14 + gait, -1);
  ctx.moveTo(-6, -14);
  ctx.lineTo(-5 - gait, -1);
  ctx.moveTo(10, -14);
  ctx.lineTo(12 - gait, -1);
  ctx.moveTo(15, -14);
  ctx.lineTo(16 + gait, -1);
  ctx.stroke();

  ctx.strokeStyle = body;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-18, -20);
  ctx.quadraticCurveTo(-30, -22 + Math.sin(time * 6 + wolf.howl) * 3, -34, -32);
  ctx.stroke();

  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, -19, 21, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(20, -25, 10, 8, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -22);
  ctx.lineTo(35, -19);
  ctx.lineTo(24, -16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(15, -31);
  ctx.lineTo(16, -42);
  ctx.lineTo(23, -32);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -32);
  ctx.lineTo(28, -41);
  ctx.lineTo(30, -30);
  ctx.closePath();
  ctx.fill();

  const glow = ctx.createRadialGradient(26, -26, 0, 26, -26, 12);
  glow.addColorStop(0, 'rgba(255, 214, 110, 0.75)');
  glow.addColorStop(1, 'rgba(255, 190, 70, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(26, -26, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.ellipse(25, -27, 2.1, 2.6, 0, 0, Math.PI * 2);
  ctx.ellipse(31, -27, 2.1, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6d0';
  ctx.beginPath();
  ctx.arc(25.5, -27.8, 0.8, 0, Math.PI * 2);
  ctx.arc(31.5, -27.8, 0.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f0ead8';
  ctx.beginPath();
  ctx.moveTo(29, -18);
  ctx.lineTo(30, -14);
  ctx.lineTo(31, -18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (wolf.hp < wolf.maxHp) {
    const w = 34;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.7)';
    ctx.fillRect(wolf.x - w / 2, wolf.y - 54, w, 4);
    ctx.fillStyle = '#e2604f';
    ctx.fillRect(wolf.x - w / 2, wolf.y - 54, (w * wolf.hp) / wolf.maxHp, 4);
  }
}

function drawRabbit(ctx, rabbit) {
  ctx.save();
  ctx.translate(rabbit.x, rabbit.y);
  drawShadow(ctx, 2, 1, 9, 3, 0.22);
  const hop = Math.abs(Math.sin(rabbit.hop)) * (rabbit.moving ? 5 : 1);
  ctx.translate(0, -hop);
  ctx.scale(rabbit.facing, rabbit.scale);
  ctx.fillStyle = PALETTE.rabbit;
  ctx.beginPath();
  ctx.ellipse(0, -8, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(8, -13, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.rabbitDark;
  ctx.beginPath();
  ctx.ellipse(7, -19, 2, 6, 0.2, 0, Math.PI * 2);
  ctx.ellipse(11, -18, 1.8, 5.5, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4efe2';
  ctx.beginPath();
  ctx.arc(10, -13, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3b2a22';
  ctx.beginPath();
  ctx.arc(10.2, -13.4, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.rabbitDark;
  ctx.beginPath();
  ctx.arc(-9, -8, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLoot(ctx, drop) {
  const bob = Math.sin(drop.bob) * 2;
  drawShadow(ctx, drop.x + 2, drop.y + 2, 8, 3, 0.2);
  ctx.save();
  ctx.translate(drop.x, drop.y - 8 + bob);
  if (drop.item === 'hide') {
    ctx.fillStyle = PALETTE.hide;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8814e';
    ctx.beginPath();
    ctx.ellipse(-1, -1, 3, 2, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(-2, 0, 3, 0, Math.PI * 2);
    ctx.arc(2.5, 1, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.bush;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-1, -3);
    ctx.lineTo(1, -6);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- effects

function drawParticles(ctx, world) {
  for (let i = 0; i < world.particles.length; i += 1) {
    const p = world.particles[i];
    const a = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'firefly') {
      const tw = 0.5 + 0.5 * Math.sin(p.life * 9 + p.seed);
      ctx.fillStyle = `rgba(220, 255, 150, ${a * 0.9 * tw})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(200, 255, 120, ${a * 0.2 * tw})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255, ${160 + Math.floor(70 * a)}, 80, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'leaf') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 3 + p.seed);
      ctx.fillStyle = `rgba(120, 170, 80, ${a})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.6, p.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = p.color ?? '#c3ccd6';
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawPops(ctx, pops) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < pops.length; i += 1) {
    const p = pops[i];
    const a = clamp(p.life / p.maxLife, 0, 1);
    const pop = Math.sin((1 - a) * Math.PI) * 0.18 + 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(p.x, p.y);
    ctx.scale(pop, pop);
    ctx.font = '800 22px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10, 16, 12, 0.75)';
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, 0, 0);
    ctx.restore();
  }
}

function drawGhost(ctx, ghost, time) {
  if (ghost === null) return;
  ctx.save();
  ctx.globalAlpha = 0.55 + Math.sin(time * 6) * 0.12;
  const tint = ghost.valid ? 'rgba(140, 220, 120, 0.85)' : 'rgba(226, 96, 79, 0.85)';
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.ellipse(ghost.x, ghost.y, 34, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const b = { x: ghost.x, y: ghost.y, type: ghost.type, flicker: 0 };
  ctx.globalAlpha = 0.55;
  if (ghost.type === 'campfire') drawCampfire(ctx, b, time);
  else if (ghost.type === 'wall') drawWall(ctx, b);
  else drawTorchPost(ctx, b, time);
  ctx.restore();
  ctx.fillStyle = tint;
  ctx.font = '700 15px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ghost.valid ? 'Click to build' : !ghost.afford ? 'Need materials' : 'Blocked', ghost.x, ghost.y - 74);
}

function nearestLiving(world, x, y, range) {
  let best = null;
  let bestD = range * range;
  const check = (list, kind) => {
    for (let i = 0; i < list.length; i += 1) {
      const n = list[i];
      if (!n.alive) continue;
      const dx = n.x - x;
      const dy = n.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = { node: n, kind };
      }
    }
  };
  check(world.trees, 'tree');
  check(world.rocks, 'rock');
  check(world.bushes, 'bush');
  return best;
}

function drawResourceMarks(ctx, world, player, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 4);
  const focus = nearestLiving(world, player.x, player.y - 6, 64);
  if (focus === null) return;
  ctx.save();
  ctx.strokeStyle = `rgba(255, 240, 190, ${0.35 + pulse * 0.35})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  const y = focus.kind === 'tree' ? focus.node.y - 12 : focus.node.y;
  ctx.beginPath();
  ctx.ellipse(focus.node.x, y, focus.kind === 'tree' ? 26 : 20, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 240, 190, 0.9)';
  ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = focus.kind === 'tree' ? 'E  chop' : focus.kind === 'rock' ? 'E  mine' : 'E  pick';
  ctx.fillText(label, focus.node.x, y - 20);
  ctx.restore();
}

// ---------------------------------------------------------------- darkness

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dark = document.createElement('canvas');
  dark.width = W;
  dark.height = H;
  const darkCtx = dark.getContext('2d');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / W, height / H);
    view.x = (width - W * view.scale) / 2;
    view.y = (height - H * view.scale) / 2;
  }

  function drawDarkness(state) {
    const cycle = state.cycle;
    const darkness = (1 - cycle.light) * TIME.maxDarkness + (isNight(cycle) ? 0.06 : 0);
    if (darkness <= 0.02) return;
    darkCtx.setTransform(1, 0, 0, 1, 0, 0);
    darkCtx.globalCompositeOperation = 'source-over';
    const skyTop = FIELD.skyHeight - 16;
    darkCtx.clearRect(0, 0, W, H);
    darkCtx.fillStyle = `rgba(6, 12, 30, ${clamp(darkness, 0, 0.9)})`;
    darkCtx.fillRect(0, skyTop, W, H - skyTop);

    darkCtx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < state.lights.length; i += 1) {
      const l = state.lights[i];
      const r = l.radius;
      const g = darkCtx.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
      g.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      g.addColorStop(0.55, 'rgba(0, 0, 0, 0.55)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      darkCtx.fillStyle = g;
      darkCtx.beginPath();
      darkCtx.arc(l.x, l.y, r, 0, Math.PI * 2);
      darkCtx.fill();
    }
    ctx.drawImage(dark, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < state.lights.length; i += 1) {
      const l = state.lights[i];
      if (!l.warm) continue;
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.radius * 0.85);
      g.addColorStop(0, 'rgba(255, 150, 60, 0.16)');
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEyeGlow(state) {
    if (!isNight(state.cycle)) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < state.creatures.wolves.length; i += 1) {
      const wolf = state.creatures.wolves[i];
      const flip = Math.cos(wolf.facing) < 0 ? -1 : 1;
      const ex = wolf.x + 26 * flip;
      const ey = wolf.y - 27;
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 16);
      g.addColorStop(0, 'rgba(255, 214, 110, 0.95)');
      g.addColorStop(0.4, 'rgba(255, 190, 70, 0.4)');
      g.addColorStop(1, 'rgba(255, 190, 70, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, ey, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(ex - 3 * flip, ey - 1, 1.7, 0, Math.PI * 2);
      ctx.arc(ex + 3 * flip, ey - 1, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWorld(state) {
    const cycle = state.cycle;
    const time = state.time;
    setStars(state.world.stars);
    drawSky(ctx, cycle, time);
    drawFarTrees(ctx, state.world);
    drawGround(ctx, state.world);

    for (let i = 0; i < state.world.built.length; i += 1) {
      const b = state.world.built[i];
      if (b.type === 'campfire') {
        const flick = 0.9 + Math.sin(time * 9 + b.flicker) * 0.1;
        ctx.fillStyle = radial(ctx, b.x, b.y, 120 * flick, 'rgba(255, 170, 70, 0.3)', 'rgba(255, 150, 60, 0)');
        ctx.beginPath();
        ctx.arc(b.x, b.y, 120 * flick, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const drawables = [];
    for (let i = 0; i < state.world.trees.length; i += 1) drawables.push({ y: state.world.trees[i].y, kind: 'tree', o: state.world.trees[i] });
    for (let i = 0; i < state.world.rocks.length; i += 1) drawables.push({ y: state.world.rocks[i].y, kind: 'rock', o: state.world.rocks[i] });
    for (let i = 0; i < state.world.bushes.length; i += 1) drawables.push({ y: state.world.bushes[i].y, kind: 'bush', o: state.world.bushes[i] });
    for (let i = 0; i < state.world.built.length; i += 1) drawables.push({ y: state.world.built[i].y, kind: 'built', o: state.world.built[i] });
    for (let i = 0; i < state.world.loot.length; i += 1) drawables.push({ y: state.world.loot[i].y, kind: 'loot', o: state.world.loot[i] });
    for (let i = 0; i < state.creatures.rabbits.length; i += 1) drawables.push({ y: state.creatures.rabbits[i].y, kind: 'rabbit', o: state.creatures.rabbits[i] });
    for (let i = 0; i < state.creatures.wolves.length; i += 1) drawables.push({ y: state.creatures.wolves[i].y, kind: 'wolf', o: state.creatures.wolves[i] });
    drawables.push({ y: state.player.y, kind: 'player', o: state.player });
    drawables.sort((a, b) => a.y - b.y);

    for (let i = 0; i < drawables.length; i += 1) {
      const d = drawables[i];
      if (d.kind === 'tree') drawTree(ctx, d.o, time);
      else if (d.kind === 'rock') drawRock(ctx, d.o);
      else if (d.kind === 'bush') drawBush(ctx, d.o);
      else if (d.kind === 'built') drawBuilt(ctx, d.o, time);
      else if (d.kind === 'loot') drawLoot(ctx, d.o);
      else if (d.kind === 'rabbit') drawRabbit(ctx, d.o);
      else if (d.kind === 'wolf') drawWolf(ctx, d.o, time);
      else if (d.kind === 'player') {
        const swing = state.player.swing > 0 ? 1 - state.player.swing / PLAYER.swingSeconds : -1;
        drawSurvivor(ctx, state.player.x, state.player.y, {
          facing: state.player.facing,
          walkPhase: state.player.walkPhase,
          moving: state.player.moving,
          swing,
          torch: state.player.torchOut && isNight(state.cycle),
          time,
          hurt: state.player.hurtFlash,
          carrying: state.player.carrying > 0,
        });
      }
    }

    drawGhost(ctx, state.build.ghost, time);
    drawParticles(ctx, state.world);
    drawPops(ctx, state.gather.pops);
    if (state.showMarks) drawResourceMarks(ctx, state.world, state.player, time);
    drawDarkness(state);
    drawEyeGlow(state);

    if (state.player.swing > 0) {
      const p = state.player.swing;
      const t = 1 - p / PLAYER.swingSeconds;
      ctx.save();
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.5;
      ctx.strokeStyle = '#fff1c8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y - 30, 58, state.player.facing - 0.9 + t * 1.8, state.player.facing - 0.4 + t * 1.8);
      ctx.stroke();
      ctx.restore();
    }
    if (state.player.invuln > 0 && Math.floor(state.player.invuln * 14) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#f6c3a6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y - 28, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWorld(state);
    if (state.screen === SCREEN_TITLE) {
      drawTitle(ctx, state);
    } else {
      drawHud(ctx, state);
      if (state.screen === SCREEN_PAUSED) drawPaused(ctx, state);
      else if (state.screen === SCREEN_OVER) drawGameOver(ctx, state);
    }
  }

  resize();
  let lastState = null;
  window.addEventListener('resize', () => {
    resize();
    if (lastState !== null) draw(lastState);
  });
  const drawAndRemember = (state) => {
    lastState = state;
    draw(state);
  };
  return { draw: drawAndRemember, resize };
}

// ---------------------------------------------------------------- effects update

/** Move every particle and let the meadow breathe: drifting leaves by day, fireflies at night. */
export function updateEffects(world, state, dt, night, time) {
  const r = world.random;
  const particles = world.particles;
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    if (p.kind === 'firefly') {
      p.x += Math.sin(time * 1.3 + p.seed) * 12 * dt;
      p.y += Math.cos(time * 1.7 + p.seed * 2) * 9 * dt;
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gravity) p.vy += p.gravity * dt;
      if (p.kind === 'leaf') p.vx += Math.sin(time * 2 + p.seed) * 14 * dt;
      if (p.kind === 'spark') p.vy -= 30 * dt;
    }
  }

  if (night && r() < dt * 5 && particles.length < 90) {
    addParticle(world, {
      kind: 'firefly',
      x: 80 + r() * (W - 160),
      y: 240 + r() * (H - 300),
      vx: 0,
      vy: 0,
      life: 3 + r() * 4,
      maxLife: 7,
      seed: r() * 10,
      size: 2,
    });
  }
  if (!night && r() < dt * 1.6) {
    const tree = world.trees[Math.floor(r() * world.trees.length)];
    if (tree) {
      addParticle(world, {
        kind: 'leaf',
        x: tree.x + (r() - 0.5) * 50,
        y: tree.y - 70 - r() * 30,
        vx: (r() - 0.5) * 20,
        vy: 12 + r() * 10,
        life: 2.4,
        maxLife: 2.4,
        seed: r() * 10,
        size: 2.6,
        gravity: 4,
      });
    }
  }
  for (let i = 0; i < world.built.length; i += 1) {
    const b = world.built[i];
    if (b.type !== 'campfire') continue;
    if (r() < dt * 9) {
      addParticle(world, {
        kind: 'spark',
        x: b.x + (r() - 0.5) * 14,
        y: b.y - 14,
        vx: (r() - 0.5) * 18,
        vy: -40 - r() * 40,
        life: 0.5 + r() * 0.5,
        maxLife: 1,
        size: 1.2 + r() * 1.4,
      });
    }
  }
}
