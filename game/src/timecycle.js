// Day/night cycle: computes time-of-day, sky colors, sun/moon positions, light factor.
import { PALETTE, TIME, WORLD } from './config.js';

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpColor(c1, c2, t) {
  const n1 = parseInt(c1.slice(1), 16);
  const n2 = parseInt(c2.slice(1), 16);
  const r = Math.round(lerp((n1 >> 16) & 255, (n2 >> 16) & 255, t));
  const g = Math.round(lerp((n1 >> 8) & 255, (n2 >> 8) & 255, t));
  const b = Math.round(lerp(n1 & 255, n2 & 255, t));
  return `rgb(${r},${g},${b})`;
}

export function createTimeCycle() {
  return { t: 0.28, dayCount: 1 };
}

export function updateTimeCycle(tc, dt) {
  tc.t += dt / TIME.dayLengthSec;
  if (tc.t >= 1) { tc.t -= 1; tc.dayCount += 1; }
}

export function getTimeInfo(tc) {
  const t = tc.t;
  const isNight = t >= TIME.nightStart || t < TIME.dayStart;
  let light = 1;
  if (t >= TIME.dayStart && t < TIME.nightStart) {
    const dayDur = TIME.nightStart - TIME.dayStart;
    const x = (t - TIME.dayStart) / dayDur;
    if (x > 0.82) light = lerp(1, 0.15, (x - 0.82) / 0.18);
    else if (x < 0.08) light = lerp(0.15, 1, x / 0.08);
    else light = 1;
  } else {
    light = 0.12;
  }
  let skyTop, skyBot;
  if (t >= TIME.dayStart && t < 0.6) {
    const x = (t - TIME.dayStart) / (0.6 - TIME.dayStart);
    skyTop = lerpColor(PALETTE.duskSkyTop, PALETTE.daySkyTop, Math.min(1, x * 1.5));
    skyBot = lerpColor(PALETTE.duskSkyBot, PALETTE.daySkyBot, Math.min(1, x * 1.5));
  } else if (t >= 0.6 && t < TIME.nightStart) {
    const x = (t - 0.6) / (TIME.nightStart - 0.6);
    skyTop = lerpColor(PALETTE.daySkyTop, PALETTE.duskSkyTop, x);
    skyBot = lerpColor(PALETTE.daySkyBot, PALETTE.duskSkyBot, x);
  } else {
    skyTop = PALETTE.nightSkyTop;
    skyBot = PALETTE.nightSkyBot;
  }
  const angle = (t - 0.25) * Math.PI * 2;
  const cx = WORLD.width / 2;
  const cy = WORLD.height * 0.85;
  const r = WORLD.width * 0.42;
  return {
    t, isNight, light, skyTop, skyBot,
    sunX: cx + Math.cos(angle) * r,
    sunY: cy + Math.sin(angle) * r,
    moonX: cx + Math.cos(angle + Math.PI) * r,
    moonY: cy + Math.sin(angle + Math.PI) * r,
  };
}