// World rendering: ground, resources, built items, player, creatures, lighting helpers.
import { PALETTE, FONT, FIELD, BUILD_CFG } from './config.js';
import { BUILD_TYPES } from './build.js';

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function drawGround(ctx, timeInfo) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, timeInfo.isNight ? '#2e3e2a' : PALETTE.meadowA);
  g.addColorStop(1, timeInfo.isNight ? '#243220' : PALETTE.meadowB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  ctx.fillStyle = timeInfo.isNight ? '#2f4a2a' : PALETTE.meadowTuft;
  for (let y = 40; y < FIELD.height; y += 48) {
    for (let x = 20; x < FIELD.width; x += 64) {
      const ox = ((x * 13 + y * 7) % 23) - 11;
      const oy = ((x * 5 + y * 11) % 17) - 8;
      const tx = x + ox, ty = y + oy;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 4, ty - 8);
      ctx.lineTo(tx, ty - 3);
      ctx.lineTo(tx + 4, ty - 9);
      ctx.lineTo(tx + 2, ty);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.fillStyle = timeInfo.isNight ? '#5a5038' : PALETTE.pathDirt;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.ellipse(FIELD.width / 2, FIELD.height / 2, 120, 70, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawShadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

function drawTree(ctx, t, isNight) {
  if (!t.alive) return;
  drawShadow(ctx, t.x, t.y + 28, 28, 10);
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(t.x - 10, t.y - 10, 20, 40);
  ctx.fillStyle = isNight ? '#214a24' : PALETTE.treeLeaf;
  ctx.beginPath(); ctx.arc(t.x, t.y - 28, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isNight ? '#1b4020' : PALETTE.treeLeafDark;
  ctx.beginPath(); ctx.arc(t.x - 14, t.y - 18, 20, 0, Math.PI * 2); ctx.arc(t.x + 16, t.y - 16, 18, 0, Math.PI * 2); ctx.fill();
}

function drawRock(ctx, r, isNight) {
  if (!r.alive) return;
  drawShadow(ctx, r.x, r.y + 16, 24, 8);
  ctx.fillStyle = isNight ? '#555c64' : PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(r.x - 28, r.y + 16); ctx.lineTo(r.x - 16, r.y - 10); ctx.lineTo(r.x + 4, r.y - 18);
  ctx.lineTo(r.x + 26, r.y - 2); ctx.lineTo(r.x + 20, r.y + 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = isNight ? '#444b54' : PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(r.x - 4, r.y + 16); ctx.lineTo(r.x + 2, r.y - 8); ctx.lineTo(r.x + 26, r.y - 2); ctx.lineTo(r.x + 20, r.y + 16);
  ctx.closePath(); ctx.fill();
}

function drawBush(ctx, b, isNight) {
  if (!b.alive) return;
  drawShadow(ctx, b.x, b.y + 14, 22, 7);
  ctx.fillStyle = isNight ? '#2e5a2c' : PALETTE.bush;
  ctx.beginPath();
  ctx.arc(b.x - 10, b.y + 2, 14, 0, Math.PI * 2);
  ctx.arc(b.x + 8, b.y, 16, 0, Math.PI * 2);
  ctx.arc(b.x + 2, b.y - 8, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.berry;
  for (const [ox, oy] of [[-12,0],[2,-10],[12,2],[-2,6]]) { ctx.beginPath(); ctx.arc(b.x+ox, b.y+oy, 3.5, 0, Math.PI*2); ctx.fill(); }
}

function drawCampfire(ctx, b, t) {
  drawShadow(ctx, b.x, b.y + 14, 24, 8);
  ctx.fillStyle = PALETTE.campfireBase;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.ellipse(b.x + Math.cos(a) * 16, b.y + Math.sin(a) * 10, 6, 4, a, 0, Math.PI * 2); ctx.fill();
  }
  const flick = Math.sin(t * 12 + b.x) * 3;
  ctx.fillStyle = PALETTE.fireOuter;
  ctx.beginPath();
  ctx.moveTo(b.x - 12, b.y + 4);
  ctx.quadraticCurveTo(b.x - 14, b.y - 18 + flick, b.x, b.y - 34 + flick);
  ctx.quadraticCurveTo(b.x + 14, b.y - 18 - flick, b.x + 12, b.y + 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireInner;
  ctx.beginPath();
  ctx.moveTo(b.x - 7, b.y + 2);
  ctx.quadraticCurveTo(b.x - 8, b.y - 12 + flick, b.x, b.y - 24 + flick);
  ctx.quadraticCurveTo(b.x + 8, b.y - 12 - flick, b.x + 7, b.y + 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath(); ctx.ellipse(b.x, b.y - 6 + flick * 0.5, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
}

function drawWall(ctx, b) {
  drawShadow(ctx, b.x, b.y + 20, 24, 8);
  ctx.fillStyle = PALETTE.wallWood; ctx.fillRect(b.x - 20, b.y - 12, 40, 34);
  ctx.fillStyle = PALETTE.wallStone; ctx.fillRect(b.x - 22, b.y - 24, 44, 18);
  ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 2;
  ctx.strokeRect(b.x - 22, b.y - 24, 44, 18); ctx.strokeRect(b.x - 20, b.y - 12, 40, 34);
}

function drawTorch(ctx, b, t) {
  drawShadow(ctx, b.x, b.y + 18, 10, 4);
  ctx.fillStyle = PALETTE.torchPost; ctx.fillRect(b.x - 4, b.y - 26, 8, 44);
  const flick = Math.sin(t * 14 + b.x * 0.3) * 2;
  ctx.fillStyle = PALETTE.torchFlame;
  ctx.beginPath();
  ctx.moveTo(b.x - 7, b.y - 24);
  ctx.quadraticCurveTo(b.x - 8, b.y - 38 + flick, b.x, b.y - 46 + flick);
  ctx.quadraticCurveTo(b.x + 8, b.y - 38 - flick, b.x + 7, b.y - 24);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath(); ctx.ellipse(b.x, b.y - 30 + flick * 0.5, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
}

function drawPlayer(ctx, player, t, night = false) {
  const x = player.x, y = player.y, f = player.facing;
  const walk = Math.sin(player.walkT) * 4;
  const swing = player.swingT > 0 ? (1 - player.swingT / 0.22) : 0;
  const swingA = player.swingT > 0 ? Math.sin(swing * Math.PI) : 0;
  if (player.invuln > 0 && Math.floor(player.invuln * 10) % 2 === 0) ctx.globalAlpha = 0.55;
  drawShadow(ctx, x, y + 20, 18, 7);
  ctx.strokeStyle = PALETTE.playerPants; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 6); ctx.lineTo(x - 7 - walk * 0.3, y + 20);
  ctx.moveTo(x + 5, y + 6); ctx.lineTo(x + 7 + walk * 0.3, y + 20);
  ctx.stroke();
  ctx.fillStyle = PALETTE.playerBody;
  ctx.beginPath(); ctx.roundRect(x - 10, y - 10, 20, 20, 5); ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath(); ctx.arc(x, y - 18, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.playerHair;
  ctx.beginPath(); ctx.arc(x, y - 20, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.playerSkin; ctx.lineWidth = 4;
  ctx.beginPath();
  const armAngle = swingA * 1.5 * f;
  ctx.moveTo(x + 6 * f, y - 4);
  ctx.lineTo(x + 6 * f + Math.cos(-0.5 + armAngle) * 16 * f, y - 4 + Math.sin(-0.5 + armAngle) * 16);
  ctx.stroke();
  // tool / torch
  const tx = x + 6 * f + Math.cos(-0.5 + armAngle) * 16 * f;
  const ty = y - 4 + Math.sin(-0.5 + armAngle) * 16;
  const ta = -0.8 + armAngle;
  ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + Math.cos(ta) * 18 * f, ty + Math.sin(ta) * 18); ctx.stroke();
  if (night) {
    const fx = tx + Math.cos(ta) * 18 * f;
    const fy = ty + Math.sin(ta) * 18;
    const flick = Math.sin(t * 12) * 1.5;
    ctx.fillStyle = PALETTE.torchFlame;
    ctx.beginPath();
    ctx.moveTo(fx - 4, fy);
    ctx.quadraticCurveTo(fx - 5, fy - 10 + flick, fx, fy - 14 + flick);
    ctx.quadraticCurveTo(fx + 5, fy - 10 - flick, fx + 4, fy);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath(); ctx.ellipse(fx, fy - 4 + flick * 0.4, 2, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRabbit(ctx, r) {
  drawShadow(ctx, r.x, r.y + 10, 10, 4);
  ctx.fillStyle = PALETTE.rabbitFur;
  ctx.beginPath(); ctx.ellipse(r.x, r.y, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.rabbitEar;
  ctx.beginPath();
  ctx.ellipse(r.x - 3, r.y - 10, 2.5, 6, -0.2, 0, Math.PI * 2);
  ctx.ellipse(r.x + 3, r.y - 10, 2.5, 6, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.arc(r.x + 4, r.y - 1, 1.5, 0, Math.PI * 2); ctx.fill();
}

function drawWolf(ctx, w) {
  const hit = w.hitFlash > 0;
  drawShadow(ctx, w.x, w.y + 14, 22, 8);
  ctx.fillStyle = hit ? '#5a3a3a' : PALETTE.wolfFur;
  ctx.beginPath(); ctx.ellipse(w.x, w.y, 24, 14, 0, 0, Math.PI * 2); ctx.fill();
  const hx = w.x + 22, hy = w.y - 4;
  ctx.beginPath();
  ctx.moveTo(w.x + 10, w.y - 8); ctx.lineTo(hx + 10, hy); ctx.lineTo(hx + 2, hy + 10); ctx.lineTo(w.x + 8, w.y + 6);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x + 12, w.y - 10); ctx.lineTo(w.x + 16, w.y - 20); ctx.lineTo(w.x + 20, w.y - 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye; ctx.shadowColor = PALETTE.wolfEye; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(hx + 2, hy - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 8, hy, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hit ? '#5a3a3a' : '#22252b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const lx of [-14, -4, 6, 14]) { ctx.beginPath(); ctx.moveTo(w.x + lx, w.y + 8); ctx.lineTo(w.x + lx, w.y + 20); ctx.stroke(); }
  if (w.hp < w.maxHp) {
    ctx.fillStyle = '#300'; ctx.fillRect(w.x - 18, w.y - 28, 36, 5);
    ctx.fillStyle = '#d44'; ctx.fillRect(w.x - 18, w.y - 28, 36 * (w.hp / w.maxHp), 5);
  }
}

function drawYieldPops(ctx, pops) {
  ctx.font = `bold 18px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const p of pops) {
    ctx.globalAlpha = clamp(p.life / 0.3, 0, 1);
    ctx.fillStyle = PALETTE.yieldText;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3;
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

function drawBuildGhost(ctx, build) {
  if (!build.mode) return;
  const type = BUILD_TYPES[build.typeIndex];
  const x = build.ghostX, y = build.ghostY;
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = build.ghostOk ? PALETTE.ghostOk : PALETTE.ghostBad;
  if (type.id === 'campfire') {
    ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  } else if (type.id === 'wall') {
    ctx.fillRect(x - 22, y - 22, 44, 44);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x - 22, y - 22, 44, 44);
  } else if (type.id === 'torch') {
    ctx.fillRect(x - 5, y - 24, 10, 44);
    ctx.beginPath(); ctx.arc(x, y - 30, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(build._px || x, build._py || y, BUILD_CFG.placeRange, 0, Math.PI * 2); ctx.stroke();
}

export function drawWorld(ctx, world, player, creatures, build, inv, timeInfo, t) {
  drawGround(ctx, timeInfo);
  for (const rock of world.rocks) drawRock(ctx, rock, timeInfo.isNight);
  for (const bush of world.bushes) drawBush(ctx, bush, timeInfo.isNight);
  for (const tree of world.trees) drawTree(ctx, tree, timeInfo.isNight);

  const actors = [];
  for (const b of world.built) actors.push({ kind: 'built', y: b.y, obj: b });
  for (const r of creatures.rabbits) actors.push({ kind: 'rabbit', y: r.y, obj: r });
  for (const w of creatures.wolves) actors.push({ kind: 'wolf', y: w.y, obj: w });
  actors.push({ kind: 'player', y: player.y, obj: player });
  actors.sort((a, b) => a.y - b.y);

  for (const a of actors) {
    if (a.kind === 'built') {
      const b = a.obj;
      if (b.type === 'campfire') drawCampfire(ctx, b, t);
      else if (b.type === 'wall') drawWall(ctx, b);
      else if (b.type === 'torch') drawTorch(ctx, b, t);
    } else if (a.kind === 'rabbit') drawRabbit(ctx, a.obj);
    else if (a.kind === 'wolf') drawWolf(ctx, a.obj);
    else if (a.kind === 'player') drawPlayer(ctx, a.obj, t, timeInfo.isNight);
  }

  drawBuildGhost(ctx, build);
  drawYieldPops(ctx, world.yieldPops);
}