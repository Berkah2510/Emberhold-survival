// Seeded world generation: trees, rocks, berry bushes, campfire site; resource respawn.
import { WORLD, WORLD_GEN, GATHER_CFG } from './config.js';

function randRange(rng, a, b) { return a + rng() * (b - a); }

export function createWorld(rng) {
  const trees = [];
  const rocks = [];
  const bushes = [];
  const built = [];
  const yieldPops = [];

  function far(x, y, minDist, arr) {
    for (const o of arr) {
      const dx = o.x - x, dy = o.y - y;
      if (dx * dx + dy * dy < minDist * minDist) return false;
    }
    return true;
  }

  let tries = 0;
  while (trees.length < WORLD_GEN.treeCount && tries < 3000) {
    tries++;
    const x = randRange(rng, 80, WORLD.width - 80);
    const y = randRange(rng, 80, WORLD.height - 80);
    if (Math.hypot(x - WORLD.campX, y - WORLD.campY) < 140) continue;
    if (!far(x, y, 70, trees)) continue;
    trees.push({ x, y, hp: GATHER_CFG.treeHp, maxHp: GATHER_CFG.treeHp, alive: true, respawn: 0 });
  }
  tries = 0;
  while (rocks.length < WORLD_GEN.rockCount && tries < 3000) {
    tries++;
    const x = randRange(rng, 60, WORLD.width - 60);
    const y = randRange(rng, 60, WORLD.height - 60);
    if (Math.hypot(x - WORLD.campX, y - WORLD.campY) < 120) continue;
    if (!far(x, y, 60, trees) || !far(x, y, 55, rocks)) continue;
    rocks.push({ x, y, hp: GATHER_CFG.rockHp, maxHp: GATHER_CFG.rockHp, alive: true, respawn: 0 });
  }
  tries = 0;
  while (bushes.length < WORLD_GEN.bushCount && tries < 3000) {
    tries++;
    const x = randRange(rng, 70, WORLD.width - 70);
    const y = randRange(rng, 70, WORLD.height - 70);
    if (Math.hypot(x - WORLD.campX, y - WORLD.campY) < 100) continue;
    if (!far(x, y, 50, trees) || !far(x, y, 50, rocks) || !far(x, y, 45, bushes)) continue;
    bushes.push({ x, y, alive: true, respawn: 0 });
  }

  return { trees, rocks, bushes, built, yieldPops };
}

export function addYieldPop(world, text, x, y) {
  world.yieldPops.push({ text, x, y, life: 0.9, vy: -30 });
}

export function updateWorldRespawns(world, dt) {
  for (const t of world.trees) {
    if (!t.alive) { t.respawn -= dt; if (t.respawn <= 0) { t.alive = true; t.hp = t.maxHp; } }
  }
  for (const r of world.rocks) {
    if (!r.alive) { r.respawn -= dt; if (r.respawn <= 0) { r.alive = true; r.hp = r.maxHp; } }
  }
  for (const b of world.bushes) {
    if (!b.alive) { b.respawn -= dt; if (b.respawn <= 0) b.alive = true; }
  }
  for (let i = world.yieldPops.length - 1; i >= 0; i--) {
    const p = world.yieldPops[i];
    p.life -= dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.yieldPops.splice(i, 1);
  }
}