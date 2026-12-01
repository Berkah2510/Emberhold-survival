// The survivor: position, facing, the walk cycle's phase, the swing clock and the body's own
// survival rules. Health and hunger are the whole game here: hunger drains all day and faster at
// night, an empty stomach eats health, and a belly that is both full and unhurt slowly heals.
// The drawing lives in render.js; this file only decides where the figure is and what it is doing.
import { PLAYER, HUNGER, FIELD } from './config.js';

const { bounds } = FIELD;

export function createPlayer(x, y) {
  return {
    x: x ?? PLAYER.startX,
    y: y ?? PLAYER.startY,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2,
    moving: false,
    walkPhase: 0,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    invuln: 0,
    swing: 0,
    swingCooldown: 0,
    hurtFlash: 0,
    torchOut: false,
    carrying: 0,
  };
}

export function updatePlayer(player, dt, move, aim, night) {
  const len = Math.hypot(move.x, move.y);
  if (len > 0) {
    player.vx = (move.x / len) * PLAYER.speed;
    player.vy = (move.y / len) * PLAYER.speed;
    player.moving = true;
    player.walkPhase += dt * 9;
    player.facing = Math.atan2(move.y, move.x);
  } else {
    player.vx = 0;
    player.vy = 0;
    player.moving = false;
    player.walkPhase += dt * 1.4;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(bounds.minX, Math.min(bounds.maxX, player.x));
  player.y = Math.max(bounds.minY, Math.min(bounds.maxY, player.y));

  if (aim) {
    const dx = aim.x - player.x;
    const dy = aim.y - player.y;
    if (dx * dx + dy * dy > 64) player.facing = Math.atan2(dy, dx);
  }

  if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
  if (player.hurtFlash > 0) player.hurtFlash = Math.max(0, player.hurtFlash - dt);
  if (player.swingCooldown > 0) player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  if (player.swing > 0) player.swing = Math.max(0, player.swing - dt);
  player.torchOut = night;
}

/** Hunger drains with time; an empty stomach costs health; a full one heals a hurt body. */
export function updateSurvival(player, dt, night) {
  const drain = night ? HUNGER.nightDrainPerSecond : HUNGER.drainPerSecond;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    damagePlayer(player, HUNGER.starveDamagePerSecond * dt, null, true);
  } else if (player.hunger > HUNGER.regenThreshold && player.health < PLAYER.maxHealth) {
    player.health = Math.min(PLAYER.maxHealth, player.health + HUNGER.regenPerSecond * dt);
  }
}

/** Apply damage, respecting the short invulnerability window after a hit. Returns true if it landed. */
export function damagePlayer(player, amount, knockFrom, ignoreInvuln) {
  if (!ignoreInvuln && player.invuln > 0) return false;
  player.health = Math.max(0, player.health - amount);
  if (amount >= 1) {
    player.invuln = PLAYER.invulnSeconds;
    player.hurtFlash = 0.3; // brief visual hit flash
  }
  if (knockFrom) {
    const dx = player.x - knockFrom.x;
    const dy = player.y - knockFrom.y;
    const len = Math.hypot(dx, dy) || 1;
    player.x += (dx / len) * 16;
    player.y += (dy / len) * 16;
  }
  return true;
}

export function healPlayer(player, amount) {
  player.health = Math.min(PLAYER.maxHealth, player.health + amount);
}

export function feedPlayer(player, amount) {
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + amount);
}

export function startSwing(player) {
  if (player.swingCooldown > 0 || player.swing > 0) return false;
  player.swing = PLAYER.swingSeconds;
  player.swingCooldown = PLAYER.swingSeconds + PLAYER.swingCooldown;
  return true;
}

export function swingProgress(player) {
  if (player.swing <= 0) return -1;
  return 1 - player.swing / PLAYER.swingSeconds;
}

export function isDead(player) {
  return player.health <= 0;
}
