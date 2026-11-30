// Day/night cycle: computes time-of-day, sky colors, sun/moon positions, darkness overlay params.
import { PALETTE, TIME, WORLD } from './config.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}
function lerpColor(c1, c2, t) {
  // c1,c2 are hex like #rrggbb
  const n1 = parseInt(c1.slice(1), 16);
  const n2 = parseInt(c2.slice(1), 16);
  const r1 = (n1 >> 16) & 255, g1 = (n1 >> 8) & 255, b1 = n1 & 255;
  const r2 = (n2 >> 16) & 255, g2 = (n2 >> 8) & 255, b2 = n2 & 255;
  const r = Math.round(lerp(r1, r2, t));
  const g = Math.round(lerp(g1, g2, t));
  const b = Math.round(lerp(b1, b2, t));
  return `rgb(${r},${g},${b})`;
}

export function createTimeCycle() {
  return {
    t: 0.25, // 0..1 time of day (0 = midnight-ish start)
    dayCount: 1,
  };
}

export function updateTimeCycle(tc, dt) {
  const prev = tc.t;
  tc.t += dt / TIME.dayLengthSec;
  if (tc.t >= 1) {
    tc.t -= 1;
    tc.dayCount += 1;
  }
  return prev;
}

export function getTimeInfo(tc) {
  const t = tc.t;
  // day: ~0.22-0.72
  const isNight = t >= TIME.nightStart || t < TIME.dayStart;
  // compute a smooth light factor: 1 = full day, 0 = full night
  let light = 1;
  if (t >= TIME.dayStart && t < TIME.nightStart) {
    // day
    const dayDur = TIME.nightStart - TIME.dayStart;
    const x = (t - TIME.dayStart) / dayDur;
    // dusk near end
    if (x > 0.82) light = lerp(1, 0.15, (x - 0.82) / 0.18);
    else if (x < 0.08) light = lerp(0.15, 1, x / 0.08);
    else light = 1;
  } else {
    // night band
    light = 0.12;
  }
  // sky colors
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
  // sun/moon angle: map t 0..1 to arc
  const angle = (t - 0.25) * Math.PI * 2; // sun high around t=0.5
  const cx = WORLD.width / 2;
  const cy = WORLD.height * 0.85;
  const r = WORLD.width * 0.42;
  const sunX = cx + Math.cos(angle) * r;
  const sunY = cy + Math.sin(angle) * r;
  const moonX = cx + Math.cos(angle + Math.PI) * r;
  const moonY = cy + Math.sin(angle + Math.PI) * r;
  return { t, isNight, light, skyTop, skyBot, sunX, sunY, moonX, moonY, angle };
}