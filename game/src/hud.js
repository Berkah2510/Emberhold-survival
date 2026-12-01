// The heads-up display: two big bars with a pale ghost that lags behind damage so a hit is legible,
// the day counter with a small sun/moon clock dial, the five-slot hotbar with hand-drawn icons and
// counts, a hint strip that says what is near, and the crafting panel when it is open. Everything
// is drawn at the logical 1280x720 size with large type so it stays readable when scaled down.
import { FIELD, PALETTE, HUD, PLAYER, FONT } from './config.js';
import { recipes, costLine } from './inventory.js';
import { phaseLabel } from './timecycle.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const { width: W, height: H } = FIELD;
const HOTBAR_HINT_BOTTOM_GAP = 8;

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, hot) {
  ctx.fillStyle = PALETTE.panel;
  roundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = hot ? PALETTE.panelEdgeHot : PALETTE.panelEdge;
  ctx.lineWidth = hot ? 2.4 : 1.6;
  ctx.stroke();
}

function shade(hex, amount) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function drawBar(ctx, x, y, w, h, value, ghost, color, ghostColor, label, icon) {
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const inner = w - 4;
  ctx.save();
  roundedRect(ctx, x + 2, y + 2, inner, h - 4, (h - 4) / 2);
  ctx.clip();
  ctx.fillStyle = ghostColor;
  ctx.globalAlpha = 0.6;
  ctx.fillRect(x + 2, y + 2, Math.max(0, Math.min(1, ghost)) * inner, h - 4);
  ctx.globalAlpha = 1;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, color);
  grad.addColorStop(1, shade(color, -22));
  ctx.fillStyle = grad;
  ctx.fillRect(x + 2, y + 2, Math.max(0, Math.min(1, value)) * inner, h - 4);
  ctx.restore();

  ctx.font = `800 17px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 12, y + h / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(value * 100)}`, x + w - 12, y + h / 2 + 1);
  if (icon) icon(ctx, x - 18, y + h / 2);
}

function heartIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = PALETTE.health;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-10, -2, -8, -12, 0, -7);
  ctx.bezierCurveTo(8, -12, 10, -2, 0, 6);
  ctx.fill();
  ctx.restore();
}

function drumstickIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = PALETTE.hunger;
  ctx.beginPath();
  ctx.arc(-2, -2, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.textDim;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(3, 3);
  ctx.lineTo(9, 9);
  ctx.stroke();
  ctx.restore();
}

function drawClock(ctx, state) {
  const cycle = state.cycle;
  const cx = HUD.clockX;
  const cy = HUD.clockY;
  const r = HUD.clockRadius;
  ctx.save();
  ctx.fillStyle = PALETTE.panelSoft;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 210, 120, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 150, 230, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.fill();

  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(cx + r * 0.45, cy - r * 0.5, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(cx - r * 0.45, cy - r * 0.5, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.arc(cx - r * 0.45 + 2, cy - r * 0.5 - 1, 3.6, 0, Math.PI * 2);
  ctx.fill();

  const angle = cycle.t * Math.PI * 2 - Math.PI / 2;
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * (r - 4), cy + Math.sin(angle) * (r - 4));
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(`Day ${cycle.day}`, cx, cy + r + 12);
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(phaseLabel(cycle), cx, cy + r + 34);
}

function drawIcon(ctx, icon, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 24;
  ctx.scale(s, s);
  if (icon === 'wood') {
    ctx.fillStyle = PALETTE.wood;
    ctx.beginPath();
    ctx.roundRect(-9, -6, 18, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.ellipse(-8, 0, 2.4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.lineTo(6, -3);
    ctx.moveTo(-4, 3);
    ctx.lineTo(6, 3);
    ctx.stroke();
  } else if (icon === 'stone') {
    ctx.fillStyle = PALETTE.stone;
    ctx.beginPath();
    ctx.moveTo(-9, 6);
    ctx.lineTo(-6, -5);
    ctx.lineTo(2, -9);
    ctx.lineTo(9, -2);
    ctx.lineTo(6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b6c0cc';
    ctx.beginPath();
    ctx.moveTo(-5, -4);
    ctx.lineTo(1, -7);
    ctx.lineTo(4, -3);
    ctx.lineTo(-2, -1);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'berry') {
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(-3, 2, 5, 0, Math.PI * 2);
    ctx.arc(4, 4, 4, 0, Math.PI * 2);
    ctx.arc(2, -4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.berryLight;
    ctx.beginPath();
    ctx.arc(-4, 0, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4e7d3f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1, -6);
    ctx.lineTo(-2, -10);
    ctx.stroke();
  } else if (icon === 'hide') {
    ctx.fillStyle = PALETTE.hide;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8814e';
    ctx.beginPath();
    ctx.ellipse(-2, -1, 4, 3, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'torch') {
    ctx.strokeStyle = '#6f4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-3, 9);
    ctx.lineTo(1, -4);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(-4, -8, -1, -12);
    ctx.quadraticCurveTo(5, -9, 3, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.ellipse(0, -7, 1.6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHotbar(ctx, inv) {
  const n = inv.items.length;
  const total = n * HUD.hotbarSlot + (n - 1) * HUD.hotbarGap;
  const startX = (W - total) / 2;
  const y = HUD.hotbarY;
  for (let i = 0; i < n; i += 1) {
    const item = inv.items[i];
    const x = startX + i * (HUD.hotbarSlot + HUD.hotbarGap);
    const selected = i === inv.selected;
    panel(ctx, x, y, HUD.hotbarSlot, HUD.hotbarSlot, selected);
    if (selected) {
      ctx.fillStyle = 'rgba(255, 138, 61, 0.12)';
      roundedRect(ctx, x, y, HUD.hotbarSlot, HUD.hotbarSlot, 14);
      ctx.fill();
    }
    drawIcon(ctx, item.icon, x + HUD.hotbarSlot / 2, y + HUD.hotbarSlot / 2 - 3, 34);
    const count = inv.counts[item.key] ?? 0;
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = count > 0 ? PALETTE.text : PALETTE.textDim;
    ctx.fillText(String(count), x + HUD.hotbarSlot - 7, y + HUD.hotbarSlot - 5);
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(String(i + 1), x + 6, y + 5);
  }
}

function drawHint(ctx, state) {
  const hint = state.hint;
  if (!hint) return;
  ctx.font = `700 17px ${FONT}`;
  const w = ctx.measureText(hint).width + 44;
  const x = (W - w) / 2;
  const y = HUD.hintY;
  ctx.fillStyle = PALETTE.panel;
  roundedRect(ctx, x, y, w, 34, 17);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hint, W / 2, y + 18);
}

function drawCrafting(ctx, inv, build) {
  const list = recipes(inv);
  const w = 396;
  const h = 96 + list.length * 62 + 40;
  const x = W - w - 28;
  const y = 176;
  ctx.fillStyle = 'rgba(10, 14, 21, 0.96)';
  roundedRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdgeHot;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.font = `800 26px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Crafting', x + 24, y + 20);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('pick a build, then click the meadow', x + 24, y + 52);

  for (let i = 0; i < list.length; i += 1) {
    const r = list[i];
    const ry = y + 82 + i * 62;
    const hot = r.index === (build.hoverRecipe ?? -1);
    ctx.fillStyle = hot ? 'rgba(255, 138, 61, 0.18)' : 'rgba(255, 255, 255, 0.04)';
    roundedRect(ctx, x + 16, ry, w - 32, 52, 12);
    ctx.fill();
    if (hot) {
      ctx.strokeStyle = PALETTE.panelEdgeHot;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(x + 42, ry + 26, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 14, 20, 0.7)';
    ctx.beginPath();
    ctx.arc(x + 42, ry + 26, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `800 17px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.name, x + 66, ry + 19);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = r.afford ? PALETTE.good : PALETTE.bad;
    ctx.fillText(costLine(r.cost), x + 66, ry + 37);

    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(r.key, x + w - 30, ry + 26);
  }
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Q or Tab to close', x + w / 2, y + h - 26);
}

export function drawHud(ctx, state) {
  const player = state.player;
  const inv = state.inventory;

  panel(ctx, 20, 16, 366, 96, false);
  drawBar(ctx, HUD.healthX, HUD.healthY, HUD.barWidth, HUD.barHeight, player.health / PLAYER.maxHealth, state.healthGhost, PALETTE.health, PALETTE.healthGhost, 'Health', heartIcon);
  drawBar(ctx, HUD.healthX, HUD.hungerY, HUD.barWidth, HUD.barHeight, player.hunger / PLAYER.maxHunger, state.hungerGhost, PALETTE.hunger, PALETTE.hungerGhost, 'Hunger', drumstickIcon);

  drawClock(ctx, state);
  drawHotbar(ctx, inv);
  drawHint(ctx, state);

  const item = inv.items[inv.selected];
  if (item) {
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = PALETTE.textDim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const itemHint = item.key === 'berries' ? 'R  eat' : item.key === 'torch' ? 'lights your way at night' : item.key === 'wood' || item.key === 'stone' ? 'build material' : 'trade goods';
    ctx.fillText(`${item.name} - ${itemHint}`, W / 2, HUD.hotbarY - HOTBAR_HINT_BOTTOM_GAP);
  }

  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = 'rgba(244, 239, 226, 0.72)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('WASD move   E gather   Click swing   Q craft   R eat   P pause', 24, H - 18);

  if (state.creatures.wolves.length > 0 && state.cycle.phase === 'night') {
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 5);
    ctx.font = `800 16px ${FONT}`;
    ctx.fillStyle = `rgba(226, 96, 79, ${pulse})`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`Wolves: ${state.creatures.wolves.length}`, W - 28, 24);
  }

  if (state.build.messageLife > 0 && state.build.message) {
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mw = ctx.measureText(state.build.message).width + 40;
    const mx = (W - mw) / 2;
    const my = 152;
    ctx.fillStyle = PALETTE.panel;
    roundedRect(ctx, mx, my, mw, 36, 18);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(state.build.message, W / 2, my + 18);
  }

  if (state.build.menuOpen) drawCrafting(ctx, inv, state.build);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6, 10, 16, 0.42)';
  ctx.fillRect(0, 0, W, H);

  if (state.drawSurvivor) {
    ctx.save();
    ctx.translate(W / 2, 470);
    ctx.scale(3.2, 3.2);
    state.drawSurvivor(ctx, 0, 0, { facing: -Math.PI / 2, walkPhase: state.time * 2, moving: false, swing: -1, torch: true, time: state.time });
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 92px ${FONT}`;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillText('Emberhold', W / 2 + 4, 172);
  ctx.fillStyle = PALETTE.fire;
  ctx.fillText('Emberhold', W / 2, 168);

  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('Gather. Build. Keep the fire alive until morning.', W / 2, 236);

  const hints = [
    'WASD / Arrows  move      E  gather      Click  swing / place',
    'Q  crafting      R  eat berries      1-5  hotbar      P  pause',
  ];
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  for (let i = 0; i < hints.length; i += 1) ctx.fillText(hints[i], W / 2, 560 + i * 26);

  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.font = `800 24px ${FONT}`;
  ctx.fillStyle = `rgba(255, 200, 120, ${pulse})`;
  ctx.fillText('Press Space or click to begin', W / 2, 640);

  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(`Best: ${state.best} days survived`, W / 2, 676);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 10, 16, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 58px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('Paused', W / 2, H / 2 - 30);
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('Press P to resume', W / 2, H / 2 + 30);
}

export function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(6, 10, 16, 0.66)';
  ctx.fillRect(0, 0, W, H);
  const w = 520;
  const h = 300;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  panel(ctx, x, y, w, h, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 46px ${FONT}`;
  ctx.fillStyle = state.overReason === 'starved' ? PALETTE.hunger : PALETTE.health;
  ctx.fillText(state.overReason === 'starved' ? 'Starved' : 'The wolves won', W / 2, y + 64);
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`You survived ${state.cycle.day} ${state.cycle.day === 1 ? 'day' : 'days'}`, W / 2, y + 122);
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(`Best: ${state.best} days`, W / 2, y + 156);
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = `rgba(255, 200, 120, ${pulse})`;
  ctx.fillText('Press Space or click to try again', W / 2, y + 236);
}
