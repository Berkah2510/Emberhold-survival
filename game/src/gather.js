// Gathering. Pressing E (or clicking a resource) swings at whatever living thing is nearest within
// reach: trees lose health and drop wood, rocks drop stone, berry bushes drop berries. Every hit
// pops a small number that rises off the resource; a resource that runs out goes dormant for a
// while and then grows back. This file owns the numbers that pop and the particles a hit throws,
// not the drawing of them.
import { GATHER, RESOURCE } from './config.js';
import { nearestResource } from './world.js';
import { addItem } from './inventory.js';
import { addParticle } from './render.js';

export function createGatherState() {
  return { pops: [], cooldown: 0, lastHit: null };
}

/** Queue a floating resource-gain label above the hit point. */
function addPop(state, text, x, y, color) {
  state.pops.push({ text, x, y, color, life: GATHER.popLife, maxLife: GATHER.popLife });
}

/** Strike the resource nearest the player within reach. Returns a small event or null. */
export function tryGather(world, player, inventory, state) {
  if (state.cooldown > 0) return null;
  const found = nearestResource(world, player.x, player.y - 6, GATHER.range);
  if (found === null) return null;
  state.cooldown = GATHER.cooldown;
  const node = found.node;
  const info = RESOURCE[found.kind];
  node.hp -= 1;
  node.shake = 1;

  const popX = node.x;
  const popY = node.y - (found.kind === 'tree' ? 128 : found.kind === 'rock' ? 40 : 34);

  if (found.kind === 'bush') {
    node.berries -= 1;
    if (node.berries <= 0) {
      node.alive = false;
      node.respawn = GATHER.bushRespawn;
    }
  } else if (node.hp <= 0) {
    node.alive = false;
    node.respawn = found.kind === 'tree' ? GATHER.treeRespawn : GATHER.rockRespawn;
  }

  const amount = found.kind === 'tree' ? GATHER.treeYield : found.kind === 'rock' ? GATHER.rockYield : GATHER.berryYield;
  const item = info.item;
  addItem(inventory, item, amount);
  addPop(state, `+${amount} ${info.label}`, popX, popY, info.color);
  state.lastHit = found.kind;

  const color = found.kind === 'tree' ? '#6f9c4d' : found.kind === 'rock' ? '#c3ccd6' : '#e85d77';
  for (let i = 0; i < 7; i += 1) {
    addParticle(world, {
      kind: 'chip',
      x: popX,
      y: popY + 8,
      vx: (world.random() - 0.5) * 130,
      vy: -world.random() * 120 - 30,
      life: 0.6,
      maxLife: 0.6,
      color,
      size: 2 + world.random() * 2.5,
      gravity: 320,
    });
  }
  return { kind: found.kind, item, amount, x: popX, y: popY };
}

export function updateGather(state, dt) {
  if (state.cooldown > 0) state.cooldown = Math.max(0, state.cooldown - dt);
  for (let i = state.pops.length - 1; i >= 0; i -= 1) {
    const pop = state.pops[i];
    pop.life -= dt;
    pop.y -= dt * 46;
    if (pop.life <= 0) state.pops.splice(i, 1);
  }
}
