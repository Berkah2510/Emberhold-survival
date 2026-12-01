// Seeded world generation and the world's own upkeep. The map is an open meadow ringed by a far
// treeline, with trees, rocks and berry bushes scattered so the campfire site at its heart stays
// clear. Resources carry health, deplete when struck and grow back after a while. Built things
// (campfires, walls, torch posts) and loose loot live here too, because they belong to the world
// rather than to any one system that touches them.
import { FIELD, WORLD_GEN, GATHER, PALETTE } from './config.js';
import { range, intRange } from './random.js';

const { bounds } = FIELD;

function distanceSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function clearOf(x, y, list, minDist) {
  for (let i = 0; i < list.length; i += 1) {
    const o = list[i];
    if (distanceSq(x, y, o.x, o.y) < minDist * minDist) return false;
  }
  return true;
}

export function createWorld(seed, random) {
  const world = {
    seed,
    random,
    trees: [],
    rocks: [],
    bushes: [],
    grass: [],
    flowers: [],
    patches: [],
    farTrees: [],
    stars: [],
    built: [],
    loot: [],
    particles: [],
    campSite: { x: WORLD_GEN.campX, y: WORLD_GEN.campY },
  };
  generate(world);
  return world;
}

function generate(world) {
  const r = world.random;
  const site = world.campSite;

  for (let i = 0; i < WORLD_GEN.farTreeCount; i += 1) {
    world.farTrees.push({
      x: range(r, -20, FIELD.width + 20),
      y: range(r, FIELD.skyHeight - 30, FIELD.skyHeight + 58),
      scale: range(r, 0.55, 1.15),
      shade: r(),
    });
  }

  for (let i = 0; i < WORLD_GEN.starCount; i += 1) {
    world.stars.push({
      x: range(r, 20, FIELD.width - 20),
      y: range(r, 10, FIELD.skyHeight - 18),
      size: range(r, 0.7, 2.1),
      twinkle: range(r, 0, Math.PI * 2),
    });
  }

  const scatter = (count, minFromSite, minApart, extraGap) => {
    const list = [];
    let tries = 0;
    while (list.length < count && tries < 3000) {
      tries += 1;
      const x = range(r, bounds.minX + 24, bounds.maxX - 24);
      const y = range(r, bounds.minY + 10, bounds.maxY - 30);
      if (distanceSq(x, y, site.x, site.y) < minFromSite * minFromSite) continue;
      if (!clearOf(x, y, list, minApart)) continue;
      if (!clearOf(x, y, world.trees, extraGap)) continue;
      if (!clearOf(x, y, world.rocks, extraGap)) continue;
      if (!clearOf(x, y, world.bushes, extraGap)) continue;
      list.push({ x, y });
    }
    return list;
  };

  const trees = scatter(WORLD_GEN.treeCount, 130, 92, 60);
  for (let i = 0; i < trees.length; i += 1) {
    const p = trees[i];
    world.trees.push({
      x: p.x,
      y: p.y,
      hp: GATHER.treeHp,
      maxHp: GATHER.treeHp,
      alive: true,
      respawn: 0,
      sway: r() * Math.PI * 2,
      scale: range(r, 0.9, 1.18),
      tint: r(),
      shake: 0,
    });
  }

  const rocks = scatter(WORLD_GEN.rockCount, 110, 74, 50);
  for (let i = 0; i < rocks.length; i += 1) {
    const p = rocks[i];
    world.rocks.push({
      x: p.x,
      y: p.y,
      hp: GATHER.rockHp,
      maxHp: GATHER.rockHp,
      alive: true,
      respawn: 0,
      scale: range(r, 0.85, 1.2),
      tilt: range(r, -0.4, 0.4),
      shake: 0,
    });
  }

  const bushes = scatter(WORLD_GEN.bushCount, 96, 64, 44);
  for (let i = 0; i < bushes.length; i += 1) {
    const p = bushes[i];
    world.bushes.push({
      x: p.x,
      y: p.y,
      hp: GATHER.bushHp,
      maxHp: GATHER.bushHp,
      alive: true,
      respawn: 0,
      scale: range(r, 0.9, 1.15),
      berries: intRange(r, 4, 7),
      shake: 0,
    });
  }

  for (let i = 0; i < WORLD_GEN.patchCount; i += 1) {
    world.patches.push({
      x: range(r, 0, FIELD.width),
      y: range(r, FIELD.skyHeight + 30, bounds.maxY + 20),
      rx: range(r, 60, 180),
      ry: range(r, 18, 46),
      shade: r(),
    });
  }

  for (let i = 0; i < WORLD_GEN.grassCount; i += 1) {
    world.grass.push({
      x: range(r, 8, FIELD.width - 8),
      y: range(r, FIELD.skyHeight + 10, FIELD.height - 4),
      h: range(r, 6, 16),
      lean: range(r, -0.5, 0.5),
      shade: r(),
    });
  }

  for (let i = 0; i < WORLD_GEN.flowerCount; i += 1) {
    world.flowers.push({
      x: range(r, 20, FIELD.width - 20),
      y: range(r, FIELD.skyHeight + 40, bounds.maxY + 10),
      color: r() < 0.5 ? PALETTE.flowerA : PALETTE.flowerB,
      size: range(r, 2.4, 4),
    });
  }
}

/** Re-grow resources whose timers have run out and tick their little shake animations. */
export function updateWorld(world, dt) {
  const lists = [
    [world.trees, GATHER.treeRespawn, true],
    [world.rocks, GATHER.rockRespawn, true],
    [world.bushes, GATHER.bushRespawn, false],
  ];
  for (const [list, respawnTime, hasHp] of lists) {
    for (let i = 0; i < list.length; i += 1) {
      const node = list[i];
      if (node.shake > 0) node.shake = Math.max(0, node.shake - dt * 4);
      if (!node.alive) {
        node.respawn -= dt;
        if (node.respawn <= 0) {
          node.alive = true;
          if (hasHp) node.hp = node.maxHp;
          else node.berries = intRange(world.random, 4, 7);
        }
      }
    }
  }
  for (let i = world.loot.length - 1; i >= 0; i -= 1) {
    const drop = world.loot[i];
    drop.life -= dt;
    drop.bob += dt * 4;
    if (drop.life <= 0) world.loot.splice(i, 1);
  }
}

/** The resource nearest to (x, y) within `range`, or null. Only living resources count. */
export function nearestResource(world, x, y, range) {
  let best = null;
  let bestDist = range * range;
  const consider = (list, kind) => {
    for (let i = 0; i < list.length; i += 1) {
      const node = list[i];
      if (!node.alive) continue;
      const d = distanceSq(x, y, node.x, node.y);
      if (d < bestDist) {
        bestDist = d;
        best = { node, kind };
      }
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  return best;
}

/** The nearest built structure to (x, y) within `range`, or null. */
export function nearestBuilt(world, x, y, range) {
  let best = null;
  let bestDistSq = range * range;
  for (let i = 0; i < world.built.length; i += 1) {
    const b = world.built[i];
    const d = distanceSq(x, y, b.x, b.y);
    if (d < bestDistSq) {
      bestDistSq = d;
      best = b;
    }
  }
  return best;
}

export function addLoot(world, item, x, y, amount) {
  world.loot.push({ item, x, y, amount, life: 12, bob: world.random() * Math.PI * 2 });
}

export function findCampfire(world) {
  for (let i = 0; i < world.built.length; i += 1) {
    if (world.built[i].type === 'campfire') return world.built[i];
  }
  return null;
}

export function buildAt(world, type, x, y) {
  const built = { type, x, y, age: 0, flicker: world.random() * Math.PI * 2 };
  world.built.push(built);
  return built;
}
