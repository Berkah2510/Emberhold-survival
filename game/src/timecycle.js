// The day/night clock and the light it leaves in the world. Time is a single number t in [0, 1):
// 0 is dawn, 0.5 is high noon, 0.66 is nightfall and 0.96 is the first hint of morning. Everything
// drawn about the sky (gradient stops, sun and moon on their arcs, the darkness of the overlay) is
// derived from t here, so the renderer never invents its own idea of the time of day.
import { PALETTE, TIME } from './config.js';

export const PHASE = { DAY: 'day', DUSK: 'dusk', NIGHT: 'night', DAWN: 'dawn' };

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1));
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const r = Math.round(lerp(ca[0], cb[0], t));
  const g = Math.round(lerp(ca[1], cb[1], t));
  const bl = Math.round(lerp(ca[2], cb[2], t));
  return `rgb(${r},${g},${bl})`;
}

export function createTimeCycle() {
  return { t: TIME.startT, day: 1, phase: PHASE.DAY, light: 1 };
}

/**
 * Advance the clock. Returns true on the step that crosses midnight, so the caller can count a new
 * day and spawn its threats.
 */
export function updateTimeCycle(cycle, dt) {
  const before = cycle.t;
  cycle.t += dt / TIME.cycleSeconds;
  let newDay = false;
  if (cycle.t >= 1) {
    cycle.t -= 1;
    cycle.day += 1;
    newDay = true;
  }
  cycle.phase = phaseOf(cycle.t);
  cycle.light = lightOf(cycle.t);
  return newDay || before > cycle.t;
}

/** Map a normalized cycle time to its named day phase. */
export function phaseOf(t) {
  if (t < TIME.dayStart) return PHASE.DAWN;
  if (t < TIME.duskStart) return PHASE.DAY;
  if (t < TIME.nightStart) return PHASE.DUSK;
  if (t < TIME.dawnStart) return PHASE.NIGHT;
  return PHASE.DAWN;
}

/** 1 in full daylight down to about 0.2 at deep night; the renderer darkens the world by (1 - light). */
export function lightOf(t) {
  if (t < TIME.dayStart) return lerp(0.2, 1, smoothstep(0, TIME.dayStart, t));
  if (t < TIME.duskStart) return 1;
  if (t < TIME.nightStart) return lerp(1, 0.26, smoothstep(TIME.duskStart, TIME.nightStart, t));
  if (t < TIME.dawnStart) return 0.26;
  return lerp(0.26, 1, smoothstep(TIME.dawnStart, 1, t));
}

export function isNight(cycle) {
  return cycle.phase === PHASE.NIGHT || cycle.phase === PHASE.DUSK;
}

/** The clock's word for the HUD: "Day", "Dusk", "Night", "Dawn". */
export function phaseLabel(cycle) {
  const names = { day: 'Day', dusk: 'Dusk', night: 'Night', dawn: 'Dawn' };
  return names[cycle.phase];
}

/**
 * The sky for this moment: top and bottom gradient stops, how many stars to show, and where the
 * sun and moon sit. The sun rises at the left horizon near t=0 and sets at the right near t=0.66;
 * the moon runs the opposite arc during the night.
 */
export function skyFor(cycle, width, height) {
  const t = cycle.t;
  let top;
  let bottom;
  let stars = 0;
  let sunAlpha = 0;
  let moonAlpha = 0;

  if (t < TIME.dayStart) {
    const k = smoothstep(0, TIME.dayStart, t);
    top = mixColor(PALETTE.skyDawnTop, PALETTE.skyDayTop, k);
    bottom = mixColor(PALETTE.skyDawnBottom, PALETTE.skyDayBottom, k);
    stars = (1 - k) * 0.35;
    moonAlpha = 1 - k;
    sunAlpha = k * 0.4;
  } else if (t < TIME.duskStart) {
    top = PALETTE.skyDayTop;
    bottom = PALETTE.skyDayBottom;
  } else if (t < TIME.nightStart) {
    const k = smoothstep(TIME.duskStart, TIME.nightStart, t);
    top = mixColor(PALETTE.skyDayTop, PALETTE.skyDuskTop, k);
    bottom = mixColor(PALETTE.skyDayBottom, PALETTE.skyDuskBottom, k);
    stars = k * 0.5;
    sunAlpha = 1 - k;
    moonAlpha = k * 0.75;
  } else if (t < TIME.dawnStart) {
    top = PALETTE.skyNightTop;
    bottom = PALETTE.skyNightBottom;
    stars = 1;
    moonAlpha = 1;
  } else {
    const k = smoothstep(TIME.dawnStart, 1, t);
    top = mixColor(PALETTE.skyNightTop, PALETTE.skyDawnTop, k);
    bottom = mixColor(PALETTE.skyNightBottom, PALETTE.skyDawnBottom, k);
    stars = 1 - k;
    moonAlpha = 1 - k * 0.8;
    sunAlpha = k * 0.5;
  }

  // Sun arcs left-to-right across the sky band during the day, the moon during the night. Both
  // stay inside the sky strip above the treeline so the darkness overlay never swallows them.
  const horizon = height * 0.2;
  const zenith = 34;
  const sunPhase = clamp01(t / TIME.nightStart);
  const sunAngle = Math.PI * (1 - sunPhase);
  const sunX = width * 0.5 + Math.cos(sunAngle) * width * 0.42;
  const sunY = horizon - Math.sin(sunAngle) * (horizon - zenith);

  const moonPhase = t < TIME.nightStart ? (t + 1 - TIME.nightStart) / (1 - TIME.nightStart) : (t - TIME.nightStart) / (1 - TIME.nightStart);
  const moonAngle = Math.PI * (1 - clamp01(moonPhase));
  const moonX = width * 0.5 + Math.cos(moonAngle) * width * 0.4;
  const moonY = horizon - Math.sin(moonAngle) * (horizon - zenith);

  return { top, bottom, stars, sunX, sunY, sunAlpha, moonX, moonY, moonAlpha };
}
