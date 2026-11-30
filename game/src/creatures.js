// Creatures: rabbits (harmless) and night wolves (threat).
import { CREATURES_CFG, WORLD } from './config.js';
import { addItem } from './inventory.js';
import { addYieldPop } from './world.js';
import { damagePlayer } from './player.js';

function randRange(rng, a, b) { return a + rng() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function createCreatures(rng) {
  const rabbits = [];
  for (let i = 0; i < CREATURES_CFG.rabbitCount; i++) {
    rabbits.push({
      x: randRange(rng, 60, WORLD.width - 60),
      y: randRange(rng, 60, WORLD.height - 60),
      dir: randRange(rng, 0, Math.PI * 2),
      hopT: randRange(rng, 0, 2),
    });
  }
  return { rabbits, wolves: [], wolfSpawnedTonight: false, rng };
}

function spawnWolf(rng) {
  const edge = Math.floor(rng() * 4);
  let x, y;
  if (edge === 0) { x = -CREATURES_CFG.wolfSpawnPadding; y = randRange(rng, 0, WORLD.height); }
  else if (edge === 1) { x = WORLD.width + CREATURES_CFG.wolfSpawnPadding; y = randRange(rng, 0, WORLD.height); }
  else if (edge === 2) { x = randRange(rng, 0, WORLD.width); y = -CREATURES_CFG.wolfSpawnPadding; }
  else { x = randRange(rng, 0, WORLD.width); y = WORLD.height + CREATURES_CFG.wolfSpawnPadding; }
  return { x, y, hp: CREATURES_CFG.wolfHp, maxHp: CREATURES_CFG.wolfHp, atkCooldown: 0, alive: true, hitFlash: 0 };
}

export function updateCreatures(c, dt, world, player, inv, timeInfo, audio) {
  const rng = c.rng;
  if (timeInfo.isNight && !c.wolfSpawnedTonight) {
    const count = CREATURES_CFG.wolfBaseCount + CREATURES_CFG.wolfNightExtra;
    for (let i = 0; i < count; i++) c.wolves.push(spawnWolf(rng));
    c.wolfSpawnedTonight = true;
  }
  if (!timeInfo.isNight) { c.wolfSpawnedTonight = false; c.wolves.length = 0; }

  for (const r of c.rabbits) {
    r.hopT -= dt;
    const dPlayer = Math.hypot(r.x - player.x, r.y - player.y);
    let speed = CREATURES_CFG.rabbitSpeed;
    if (dPlayer < CREATURES_CFG.rabbitFleeRange) {
      r.dir = Math.atan2(r.y - player.y, r.x - player.x);
      speed *= 1.8;
      r.hopT = 0;
    } else if (r.hopT <= 0) {
      r.dir += randRange(rng, -1.2, 1.2);
      r.hopT = randRange(rng, 0.8, 2.2);
    }
    if (dPlayer < CREATURES_CFG.rabbitFleeRange || r.hopT < 0.5) {
      r.x += Math.cos(r.dir) * speed * dt;
      r.y += Math.sin(r.dir) * speed * dt;
    }
    r.x = clamp(r.x, 30, WORLD.width - 30);
    r.y = clamp(r.y, 30, WORLD.height - 30);
  }

  for (let i = c.wolves.length - 1; i >= 0; i--) {
    const w = c.wolves[i];
    if (!w.alive) { c.wolves.splice(i, 1); continue; }
    if (w.hitFlash > 0) w.hitFlash -= dt;
    if (w.atkCooldown > 0) w.atkCooldown -= dt;
    const dx = player.x - w.x, dy = player.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < CREATURES_CFG.wolfLoseRange) {
      const sp = CREATURES_CFG.wolfSpeed;
      w.x += (dx / d) * sp * dt;
      w.y += (dy / d) * sp * dt;
    }
    if (d < 34 && w.atkCooldown <= 0 && !player.dead) {
      damagePlayer(player, CREATURES_CFG.wolfDamage);
      w.atkCooldown = CREATURES_CFG.wolfAttackCooldown;
      if (audio) audio.growl();
      player.x += (dx / d) * 20;
      player.y += (dy / d) * 20;
    }
  }
}

export function applyPlayerAttackHit(c, player, world, inv, audio) {
  const range = 58;
  for (let i = c.wolves.length - 1; i >= 0; i--) {
    const w = c.wolves[i];
    if (!w.alive) continue;
    const dx = w.x - player.x, dy = w.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < range) {
      const dot = dx * player.facing;
      if (dot < -10) continue;
      w.hp -= 28;
      w.hitFlash = 0.12;
      const nd = d || 1;
      w.x += (dx / nd) * 28;
      w.y += (dy / nd) * 28;
      if (audio) audio.hurt();
      if (w.hp <= 0) {
        w.alive = false;
        const hideAmt = Math.floor(c.rng() * 3);
        const foodAmt = Math.floor(c.rng() * 2);
        if (hideAmt > 0) { addItem(inv, 'hide', hideAmt); addYieldPop(world, `+${hideAmt} hide`, w.x, w.y - 20); }
        if (foodAmt > 0) { addItem(inv, 'berries', foodAmt); addYieldPop(world, `+${foodAmt} berry`, w.x, w.y - 36); }
      }
    }
  }
}