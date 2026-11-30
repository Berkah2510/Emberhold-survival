// Gathering: chop trees, mine rocks, pick berries.
import { GATHER_CFG } from './config.js';
import { addItem } from './inventory.js';
import { addYieldPop } from './world.js';

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function randInt(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }

export function createGatherState() {
  return { swingAnim: 0 };
}

export function updateGatherAnim(gs, dt) {
  if (gs.swingAnim > 0) gs.swingAnim -= dt;
}

export function tryGather(world, player, inv, aimX, aimY, audio, rng) {
  const px = player.x, py = player.y;
  let best = null;
  let bestD = GATHER_CFG.gatherRange;

  for (const t of world.trees) {
    if (!t.alive) continue;
    const d = dist({ x: px, y: py }, t);
    if (d < bestD) { bestD = d; best = { type: 'tree', obj: t }; }
  }
  for (const r of world.rocks) {
    if (!r.alive) continue;
    const d = dist({ x: px, y: py }, r);
    if (d < bestD) { bestD = d; best = { type: 'rock', obj: r }; }
  }
  for (const b of world.bushes) {
    if (!b.alive) continue;
    const d = dist({ x: px, y: py }, b);
    if (d < bestD) { bestD = d; best = { type: 'bush', obj: b }; }
  }
  if (!best) return false;

  if (best.type === 'tree') {
    const t = best.obj;
    t.hp -= 1;
    if (audio) audio.chop();
    if (t.hp <= 0) {
      t.alive = false;
      t.respawn = GATHER_CFG.respawnTree;
      const amt = randInt(rng, GATHER_CFG.treeYieldWood[0], GATHER_CFG.treeYieldWood[1]);
      addItem(inv, 'wood', amt);
      addYieldPop(world, `+${amt} wood`, t.x, t.y - 30);
    }
    return true;
  }
  if (best.type === 'rock') {
    const r = best.obj;
    r.hp -= 1;
    if (audio) audio.mine();
    if (r.hp <= 0) {
      r.alive = false;
      r.respawn = GATHER_CFG.respawnRock;
      const amt = randInt(rng, GATHER_CFG.rockYieldStone[0], GATHER_CFG.rockYieldStone[1]);
      addItem(inv, 'stone', amt);
      addYieldPop(world, `+${amt} stone`, r.x, r.y - 30);
    }
    return true;
  }
  if (best.type === 'bush') {
    const b = best.obj;
    b.alive = false;
    b.respawn = GATHER_CFG.respawnBush;
    const amt = randInt(rng, GATHER_CFG.bushYieldBerries[0], GATHER_CFG.bushYieldBerries[1]);
    addItem(inv, 'berries', amt);
    if (audio) audio.pick();
    addYieldPop(world, `+${amt} berry`, b.x, b.y - 20);
    return true;
  }
  return false;
}