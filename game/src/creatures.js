// The creatures of Emberhold. Wolves are the threat: dark silhouettes with glowing eyes that gather
// at nightfall and hunt the player, biting when close, staggering back from a good swing and leaving
// hide and berries behind. Rabbits are the harmless life of the meadow, hopping about and bolting
// when the player comes near. Their brains are simple and readable on purpose: pick a target, walk
// at it, bite when in range, and keep a healthy fear of a lit campfire.
import { CREATURES, COMBAT, FIELD, PALETTE } from './config.js';
import { addLoot, findCampfire } from './world.js';
import { addParticle } from './render.js';

const { bounds } = FIELD;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createCreatureState(random) {
  return {
    random,
    wolves: [],
    rabbits: [],
    spawnTimer: 0,
    nightSpawned: false,
    events: [],
  };
}

export function spawnRabbits(world, state) {
  state.rabbits.length = 0;
  const count = CREATURES.rabbit.count;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + state.random() * 0.6;
    const d = 160 + state.random() * 220;
    const x = Math.max(bounds.minX, Math.min(bounds.maxX, world.campSite.x + Math.cos(a) * d));
    const y = Math.max(bounds.minY, Math.min(bounds.maxY, world.campSite.y + Math.sin(a) * d * 0.7));
    state.rabbits.push({
      x,
      y,
      hop: state.random() * Math.PI * 2,
      facing: state.random() < 0.5 ? -1 : 1,
      timer: state.random() * 2,
      target: { x, y },
      alive: true,
      moving: false,
      scale: 0.9 + state.random() * 0.3,
    });
  }
}

/** Spawn a wolf just off a random edge, facing the player. */
export function spawnWolf(world, state, player) {
  if (state.wolves.length >= CREATURES.wolf.max) return null;
  const r = state.random;
  let x = 0;
  let y = 0;
  const side = Math.floor(r() * 4);
  if (side === 0) {
    x = bounds.minX + r() * 80;
    y = bounds.minY + r() * (bounds.maxY - bounds.minY);
  } else if (side === 1) {
    x = bounds.maxX - r() * 80;
    y = bounds.minY + r() * (bounds.maxY - bounds.minY);
  } else if (side === 2) {
    x = bounds.minX + r() * (bounds.maxX - bounds.minX);
    y = bounds.minY + r() * 50;
  } else {
    x = bounds.minX + r() * (bounds.maxX - bounds.minX);
    y = bounds.maxY - r() * 40;
  }
  const wolf = {
    x,
    y,
    vx: 0,
    vy: 0,
    hp: CREATURES.wolf.hp,
    maxHp: CREATURES.wolf.hp,
    facing: Math.atan2(player.y - y, player.x - x),
    attackTimer: 0,
    hurtFlash: 0,
    howl: r() * Math.PI * 2,
    gait: r() * Math.PI * 2,
    growlTimer: 1 + r() * 2,
    fade: 1,
  };
  state.wolves.push(wolf);
  state.events.push({ type: 'spawn', x, y, life: 1 });
  return wolf;
}

export function clearWolves(state) {
  state.wolves.length = 0;
  state.nightSpawned = false;
}

export function updateCreatures(world, state, player, dt, night) {
  const r = state.random;

  for (let i = state.events.length - 1; i >= 0; i -= 1) {
    state.events[i].life -= dt;
    if (state.events[i].life <= 0) state.events.splice(i, 1);
  }

  if (night) {
    if (!state.nightSpawned) {
      state.nightSpawned = true;
      state.spawnTimer = 1.5;
    }
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnWolf(world, state, player);
      state.spawnTimer = CREATURES.wolf.spawnInterval;
    }
  } else {
    state.nightSpawned = false;
    state.spawnTimer = 0;
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const wolf = state.wolves[i];
      if (dist2(wolf.x, wolf.y, player.x, player.y) > 520 * 520) {
        wolf.fade -= dt;
        if (wolf.fade <= 0) state.wolves.splice(i, 1);
      }
    }
  }

  const campfire = findCampfire(world);
  const fireX = campfire ? campfire.x : world.campSite.x;
  const fireY = campfire ? campfire.y : world.campSite.y;

  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = state.wolves[i];
    if (wolf.hurtFlash > 0) wolf.hurtFlash = Math.max(0, wolf.hurtFlash - dt);
    if (wolf.attackTimer > 0) wolf.attackTimer -= dt;
    wolf.growlTimer -= dt;
    const toPlayer = Math.hypot(player.x - wolf.x, player.y - wolf.y);
    const toFire = Math.hypot(fireX - wolf.x, fireY - wolf.y);
    const nearFire = campfire !== null && toFire < 118;

    let targetX = player.x;
    let targetY = player.y;
    let speed = CREATURES.wolf.speed;

    if (nearFire && toPlayer > 70) {
      const away = Math.atan2(wolf.y - fireY, wolf.x - fireX);
      targetX = fireX + Math.cos(away) * 150;
      targetY = fireY + Math.sin(away) * 150;
      speed *= 0.7;
    } else if (toPlayer > CREATURES.wolf.aggro) {
      targetX = player.x + Math.cos(wolf.howl) * 60;
      targetY = player.y + Math.sin(wolf.howl) * 60;
      speed *= 0.55;
    }

    const dx = targetX - wolf.x;
    const dy = targetY - wolf.y;
    const len = Math.hypot(dx, dy) || 1;
    wolf.vx = (dx / len) * speed;
    wolf.vy = (dy / len) * speed;
    wolf.x += wolf.vx * dt;
    wolf.y += wolf.vy * dt;
    wolf.x = Math.max(bounds.minX, Math.min(bounds.maxX, wolf.x));
    wolf.y = Math.max(bounds.minY, Math.min(bounds.maxY, wolf.y));
    wolf.facing = Math.atan2(dy, dx);
    wolf.gait += dt * 9;

    for (let w = 0; w < world.built.length; w += 1) {
      const b = world.built[w];
      if (b.type !== 'wall') continue;
      const wd = Math.hypot(wolf.x - b.x, wolf.y - b.y);
      if (wd < 30) {
        const nx = (wolf.x - b.x) / (wd || 1);
        const ny = (wolf.y - b.y) / (wd || 1);
        wolf.x = b.x + nx * 30;
        wolf.y = b.y + ny * 30;
      }
    }

    if (toPlayer < CREATURES.wolf.attackRange && wolf.attackTimer <= 0 && !nearFire) {
      wolf.attackTimer = CREATURES.wolf.attackCooldown;
      state.events.push({ type: 'bite', x: player.x, y: player.y, life: 0.3 });
    }
    if (wolf.growlTimer <= 0 && toPlayer < 260) {
      wolf.growlTimer = 2.5 + r() * 2;
      state.events.push({ type: 'growl', x: wolf.x, y: wolf.y, life: 0.4 });
    }
  }

  for (let i = 0; i < state.rabbits.length; i += 1) {
    const rabbit = state.rabbits[i];
    if (!rabbit.alive) continue;
    rabbit.timer -= dt;
    rabbit.hop += dt * (rabbit.moving ? 12 : 3);
    const flee = dist2(rabbit.x, rabbit.y, player.x, player.y) < 90 * 90;
    if (flee) {
      const a = Math.atan2(rabbit.y - player.y, rabbit.x - player.x);
      rabbit.target = { x: rabbit.x + Math.cos(a) * 120, y: rabbit.y + Math.sin(a) * 120 };
      rabbit.moving = true;
    } else if (rabbit.timer <= 0) {
      rabbit.timer = 1.5 + r() * 2.5;
      const a = r() * Math.PI * 2;
      const d = 60 + r() * 120;
      rabbit.target = {
        x: Math.max(bounds.minX, Math.min(bounds.maxX, rabbit.x + Math.cos(a) * d)),
        y: Math.max(bounds.minY, Math.min(bounds.maxY, rabbit.y + Math.sin(a) * d)),
      };
      rabbit.moving = r() < 0.7;
    }
    if (rabbit.moving) {
      const dx = rabbit.target.x - rabbit.x;
      const dy = rabbit.target.y - rabbit.y;
      const len = Math.hypot(dx, dy) || 1;
      if (len > 6) {
        const sp = CREATURES.rabbit.speed * (flee ? 2.1 : 1);
        rabbit.x += (dx / len) * sp * dt;
        rabbit.y += (dy / len) * sp * dt;
        rabbit.facing = dx < 0 ? -1 : 1;
      } else {
        rabbit.moving = false;
      }
    }
    rabbit.x = Math.max(bounds.minX, Math.min(bounds.maxX, rabbit.x));
    rabbit.y = Math.max(bounds.minY, Math.min(bounds.maxY, rabbit.y));
  }
}

/**
 * The player's swing lands on every wolf in the arc in front of them: damage, knockback, and on a
 * kill the loot drop. Returns the number of wolves struck.
 */
export function resolvePlayerAttack(world, state, player) {
  let hits = 0;
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = state.wolves[i];
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > COMBAT.playerRange) continue;
    const angle = Math.atan2(dy, dx);
    let diff = angle - player.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > COMBAT.playerArc) continue;
    wolf.hp -= COMBAT.playerDamage;
    wolf.hurtFlash = COMBAT.hitFlash;
    const push = COMBAT.knockback / (d || 1);
    wolf.x += dx * push * 0.1;
    wolf.y += dy * push * 0.1;
    hits += 1;
    for (let p = 0; p < 5; p += 1) {
      addParticle(world, {
        kind: 'chip',
        x: wolf.x,
        y: wolf.y - 16,
        vx: (world.random() - 0.5) * 160,
        vy: -world.random() * 140,
        life: 0.45,
        maxLife: 0.45,
        color: PALETTE.wolfEye,
        size: 2,
        gravity: 260,
      });
    }
    if (wolf.hp <= 0) {
      state.wolves.splice(i, 1);
      addLoot(world, 'hide', wolf.x, wolf.y, CREATURES.loot.hide);
      addLoot(world, 'berries', wolf.x + 10, wolf.y + 6, CREATURES.loot.berries);
      state.events.push({ type: 'kill', x: wolf.x, y: wolf.y, life: 0.5 });
    }
  }
  return hits;
}

/** The nearest wolf close enough to bite this step, or null. */
export function wolfBites(state, player) {
  for (let i = 0; i < state.wolves.length; i += 1) {
    const wolf = state.wolves[i];
    if (Math.hypot(player.x - wolf.x, player.y - wolf.y) < CREATURES.wolf.attackRange) return wolf;
  }
  return null;
}
