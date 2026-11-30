// HUD: health/hunger bars, day counter + clock, hotbar, craft menu, hint strip.
import { PALETTE, FONT, FIELD } from './config.js';
import { BUILD_TYPES } from './build.js';
import { getHotbarSlots } from './inventory.js';

export function createHud() {
  return { hpGhost: 100, hungerGhost: 100, hpGhostTimer: 0, hungerGhostTimer: 0 };
}

export function updateHud(hud, player, dt) {
  if (hud.hpGhost < player.hp) hud.hpGhost = player.hp;
  if (hud.hungerGhost < player.hunger) hud.hungerGhost = player.hunger;
  if (player.hp < hud.hpGhost) {
    hud.hpGhostTimer += dt;
    if (hud.hpGhostTimer > 0.4) hud.hpGhost = Math.max(player.hp, hud.hpGhost - 30 * dt);
  } else hud.hpGhostTimer = 0;
  if (player.hunger < hud.hungerGhost) {
    hud.hungerGhostTimer += dt;
    if (hud.hungerGhostTimer > 0.4) hud.hungerGhost = Math.max(player.hunger, hud.hungerGhost - 30 * dt);
  } else hud.hungerGhostTimer = 0;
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

function drawBar(ctx, x, y, w, h, value, max, color, ghostColor, ghostValue, label) {
  ctx.fillStyle = PALETTE.barBg;
  roundRect(ctx, x, y, w, h, 6); ctx.fill();
  const gv = Math.max(0, Math.min(1, ghostValue / max));
  ctx.fillStyle = ghostColor;
  roundRect(ctx, x + 2, y + 2, (w - 4) * gv, h - 4, 4); ctx.fill();
  const v = Math.max(0, Math.min(1, value / max));
  ctx.fillStyle = color;
  roundRect(ctx, x + 2, y + 2, (w - 4) * v, h - 4, 4); ctx.fill();
  ctx.strokeStyle = PALETTE.uiBorder; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 6); ctx.stroke();
  ctx.fillStyle = PALETTE.uiText; ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 10, y + h / 2);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(value)}/${max}`, x + w - 10, y + h / 2);
}

function drawClock(ctx, timeInfo, dayCount) {
  const cx = FIELD.width / 2, cy = 54, r = 34;
  ctx.fillStyle = PALETTE.uiBg;
  ctx.beginPath(); ctx.arc(cx, cy, r + 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.uiBorder; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  grad.addColorStop(0, timeInfo.isNight ? '#162040' : '#87ceeb');
  grad.addColorStop(1, timeInfo.isNight ? '#0b1020' : '#bfe6ff');
  ctx.fillStyle = grad; ctx.fill();
  ctx.fillStyle = timeInfo.isNight ? '#1a2a1a' : '#5a8a4a';
  ctx.fillRect(cx - r, cy, r * 2, r);
  ctx.restore();
  ctx.strokeStyle = PALETTE.uiBorder; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  const a = (timeInfo.t - 0.25) * Math.PI * 2 - Math.PI / 2;
  const mx = cx + Math.cos(a) * (r - 8), my = cy + Math.sin(a) * (r - 8);
  ctx.fillStyle = timeInfo.isNight ? PALETTE.moon : PALETTE.sun;
  ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.uiText; ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillText(`Day ${dayCount}`, cx, cy + r + 14);
}

function drawIcon(ctx, icon, x, y, size) {
  const s = size;
  if (icon === 'wood') {
    ctx.fillStyle = PALETTE.treeTrunk; ctx.fillRect(x + s * 0.35, y + s * 0.2, s * 0.3, s * 0.6);
    ctx.fillStyle = '#8b5a2b'; ctx.fillRect(x + s * 0.2, y + s * 0.35, s * 0.6, s * 0.18);
  } else if (icon === 'stone') {
    ctx.fillStyle = PALETTE.rock; ctx.beginPath();
    ctx.moveTo(x + s * 0.2, y + s * 0.75); ctx.lineTo(x + s * 0.35, y + s * 0.25);
    ctx.lineTo(x + s * 0.7, y + s * 0.3); ctx.lineTo(x + s * 0.82, y + s * 0.75);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'berry') {
    ctx.fillStyle = PALETTE.bush; ctx.beginPath(); ctx.arc(x + s * 0.5, y + s * 0.55, s * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.berry;
    for (const [ox, oy] of [[0.38,0.5],[0.58,0.45],[0.55,0.62]]) { ctx.beginPath(); ctx.arc(x+s*ox, y+s*oy, s*0.08, 0, Math.PI*2); ctx.fill(); }
  } else if (icon === 'hide') {
    ctx.fillStyle = '#8a6a4a'; ctx.beginPath(); ctx.ellipse(x + s * 0.5, y + s * 0.52, s * 0.28, s * 0.22, -0.2, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'build') {
    ctx.fillStyle = PALETTE.wallWood; ctx.fillRect(x + s * 0.2, y + s * 0.45, s * 0.6, s * 0.35);
    ctx.fillStyle = PALETTE.wallStone; ctx.fillRect(x + s * 0.25, y + s * 0.25, s * 0.5, s * 0.25);
  }
}

function drawHotbar(ctx, inv, build) {
  const slots = getHotbarSlots(inv);
  const slotW = 74, slotH = 74, gap = 8;
  const totalW = slots.length * slotW + (slots.length - 1) * gap;
  const x0 = (FIELD.width - totalW) / 2;
  const y0 = FIELD.height - slotH - 22;
  ctx.fillStyle = PALETTE.hotbarBg; roundRect(ctx, x0 - 12, y0 - 12, totalW + 24, slotH + 24, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.uiBorder; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const x = x0 + i * (slotW + gap);
    const selected = i === inv.selected;
    ctx.fillStyle = selected ? 'rgba(242,184,75,0.18)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, x, y0, slotW, slotH, 8); ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.hotbarSel : 'rgba(168,154,106,0.5)';
    ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
    drawIcon(ctx, s.icon, x + 17, y0 + 10, 40);
    ctx.fillStyle = PALETTE.uiMuted; ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(s.key, x + 6, y0 + 4);
    if (s.count !== null) {
      ctx.fillStyle = PALETTE.uiText; ctx.font = `bold 16px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      ctx.fillText(String(s.count), x + slotW - 6, y0 + slotH - 4);
    }
    if (i === 4 && build.mode) {
      ctx.fillStyle = PALETTE.hotbarSel; ctx.font = `bold 11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('ON', x + slotW / 2, y0 + slotH - 4);
    }
  }
}

function drawCraftMenu(ctx, inv, build) {
  if (!build.mode) return;
  const w = 420, h = 148, x = FIELD.width / 2 - w / 2, y = FIELD.height - 230;
  ctx.fillStyle = PALETTE.uiBg; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.uiBorder; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.uiText; ctx.font = `bold 20px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('Craft / Build', x + 14, y + 10);
  ctx.font = `14px ${FONT}`; ctx.fillStyle = PALETTE.uiMuted;
  ctx.fillText('Q/R cycle  ·  Click to place  ·  B close', x + 14, y + 34);
  for (let i = 0; i < BUILD_TYPES.length; i++) {
    const t = BUILD_TYPES[i];
    const bx = x + 14 + i * 132, by = y + 60;
    const sel = i === build.typeIndex;
    ctx.fillStyle = sel ? 'rgba(242,184,75,0.15)' : 'rgba(255,255,255,0.03)';
    roundRect(ctx, bx, by, 124, 74, 8); ctx.fill();
    ctx.strokeStyle = sel ? PALETTE.hotbarSel : 'rgba(168,154,106,0.4)';
    ctx.lineWidth = sel ? 2 : 1; ctx.stroke();
    ctx.fillStyle = PALETTE.uiText; ctx.font = `bold 16px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(t.name, bx + 8, by + 6);
    ctx.font = `13px ${FONT}`; ctx.fillStyle = PALETTE.uiMuted;
    ctx.fillText(`W:${t.cost.wood} S:${t.cost.stone}`, bx + 8, by + 30);
    const ok = inv.wood >= t.cost.wood && inv.stone >= t.cost.stone;
    ctx.fillStyle = ok ? '#9ad18b' : '#d97a7a';
    ctx.fillText(ok ? 'Ready' : 'Need mats', bx + 8, by + 48);
  }
}

export function drawHud(ctx, hud, player, inv, build, timeInfo, dayCount) {
  drawBar(ctx, 24, 22, 320, 30, player.hp, player.maxHp, PALETTE.health, PALETTE.healthGhost, hud.hpGhost, 'Health');
  drawBar(ctx, 24, 60, 320, 30, player.hunger, player.maxHunger, PALETTE.hunger, PALETTE.hungerGhost, hud.hungerGhost, 'Hunger');
  drawClock(ctx, timeInfo, dayCount);
  drawHotbar(ctx, inv, build);
  drawCraftMenu(ctx, inv, build);
  const hint = build.mode
    ? 'Build mode: Q/R cycle, Click place, B close, E gather'
    : 'WASD move  ·  E gather/use  ·  Click attack  ·  F eat berry  ·  B build  ·  P pause';
  ctx.fillStyle = 'rgba(20,26,18,0.6)';
  roundRect(ctx, FIELD.width / 2 - 360, FIELD.height - 116, 720, 28, 6); ctx.fill();
  ctx.fillStyle = PALETTE.hintText; ctx.font = `15px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(hint, FIELD.width / 2, FIELD.height - 102);
}