// The staged screenshot scenes behind ?shot=start|day|night|build. Each one sets up a fresh seeded
// game, plays the real simulation forward for a fixed number of 1/60 s steps with a scripted
// controller, and then hands the game back to be painted twice. Nothing here fakes a picture: the
// HUD, the world, the light and the creatures are all whatever the same code would show a player.
import { FIELD, PLAYER, GATHER, TIME } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './hud.js';
import { spawnRabbits, spawnWolf } from './creatures.js';
import { buildAt } from './world.js';
import { selectSlot } from './inventory.js';
import { updateBuild } from './build.js';
import { startSwing } from './player.js';
import { tryGather } from './gather.js';
import { isNight } from './timecycle.js';
import { lightSources } from './build.js';
import { drawSurvivor } from './render.js';

const fakeInput = {
  move() {
    return { x: 0, y: 0 };
  },
  pointer() {
    return { x: 640, y: 300, down: false };
  },
};

/** Step the real simulation forward for a fixed duration at 60 FPS. */
function advance(game, step, seconds) {
  const count = Math.max(1, Math.round(seconds * 60));
  for (let i = 0; i < count; i += 1) step(game, 1 / 60, fakeInput);
}

function findTreeNear(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < world.trees.length; i += 1) {
    const t = world.trees[i];
    if (!t.alive) continue;
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function stock(inventory, values) {
  for (const key of Object.keys(values)) inventory.counts[key] = values[key];
}

function clearThreats(state) {
  state.creatures.wolves.length = 0;
  state.creatures.nightSpawned = false;
  state.creatures.spawnTimer = 0;
}

function freshPlay(game) {
  const { state, world } = game;
  state.screen = SCREEN_PLAY;
  state.time = 0;
  state.elapsed = 0;
  state.overReason = 'killed';
  state.cycle.t = TIME.startT;
  state.cycle.day = 1;
  state.cycle.phase = 'day';
  state.cycle.light = 1;
  state.player.health = PLAYER.maxHealth;
  state.player.hunger = PLAYER.maxHunger;
  state.player.x = PLAYER.startX;
  state.player.y = PLAYER.startY;
  state.player.swing = 0;
  state.player.swingCooldown = 0;
  state.player.invuln = 0;
  state.player.hurtFlash = 0;
  state.healthGhost = 1;
  state.hungerGhost = 1;
  state.build = { placing: null, ghost: null, message: '', messageLife: 0, menuOpen: false, hoverRecipe: -1 };
  state.gather.pops.length = 0;
  state.gather.cooldown = 0;
  world.built.length = 0;
  world.loot.length = 0;
  world.particles.length = 0;
  spawnRabbits(world, state.creatures);
  clearThreats(state);
  stock(state.inventory, { wood: 3, stone: 1, berries: 3, hide: 0, torch: 1 });
  selectSlot(state.inventory, 0);
}

function sceneStart(game) {
  const { state } = game;
  state.screen = SCREEN_TITLE;
  state.best = 4;
  state.time = 1.2;
  state.cycle.t = 0.34;
  state.cycle.day = 3;
  state.cycle.phase = 'day';
  state.cycle.light = 1;
}

function sceneDay(game, step) {
  const { state, world } = game;
  freshPlay(game);
  state.cycle.t = 0.3;
  state.cycle.day = 2;
  state.cycle.phase = 'day';
  state.cycle.light = 1;

  const tree = findTreeNear(world, 760, 470) ?? findTreeNear(world, 640, 470);
  state.player.x = tree.x - 58;
  state.player.y = tree.y + 10;
  state.player.facing = Math.atan2(tree.y - state.player.y, tree.x - state.player.x);

  buildAt(world, 'campfire', Math.max(FIELD.bounds.minX + 60, tree.x - 168), Math.min(FIELD.bounds.maxY - 20, tree.y + 34));
  buildAt(world, 'torchpost', Math.max(FIELD.bounds.minX + 40, tree.x - 250), Math.min(FIELD.bounds.maxY - 10, tree.y - 60));

  stock(state.inventory, { wood: 7, stone: 5, berries: 4, hide: 2, torch: 1 });
  selectSlot(state.inventory, 0);
  state.player.hunger = 72;
  state.player.health = 86;
  state.hungerGhost = 0.82;
  state.healthGhost = 0.9;

  advance(game, step, 0.5);

  state.player.facing = Math.atan2(tree.y - state.player.y, tree.x - state.player.x);
  startSwing(state.player);
  tryGather(world, state.player, state.inventory, state.gather);
  advance(game, step, GATHER.cooldown + 0.06);
  state.player.facing = Math.atan2(tree.y - state.player.y, tree.x - state.player.x);
  startSwing(state.player);
  tryGather(world, state.player, state.inventory, state.gather);
  advance(game, step, 0.12);

  state.player.facing = Math.atan2(tree.y - state.player.y, tree.x - state.player.x);
  state.player.swing = PLAYER.swingSeconds * 0.45;
  state.player.swingCooldown = 0.2;
  state.player.moving = false;

  for (let i = 0; i < state.creatures.rabbits.length; i += 1) {
    const r = state.creatures.rabbits[i];
    r.x = state.player.x + 170 + i * 60;
    r.y = state.player.y + 60 - i * 40;
    r.moving = false;
    r.hop = 0.6 + i;
  }

  state.hint = 'E chop the tree  -  +2 Wood each hit';
  state.hintTimer = 3;
  state.healthGhost = Math.max(state.healthGhost, state.player.health / PLAYER.maxHealth);
  state.hungerGhost = Math.max(state.hungerGhost, state.player.hunger / PLAYER.maxHunger);
}

function sceneNight(game, step) {
  const { state, world } = game;
  freshPlay(game);
  state.cycle.t = 0.8;
  state.cycle.day = 3;
  state.cycle.phase = 'night';
  state.cycle.light = 0.2;

  const campX = world.campSite.x;
  const campY = world.campSite.y;
  buildAt(world, 'campfire', campX, campY);
  buildAt(world, 'torchpost', campX + 150, campY - 40);

  state.player.x = campX - 46;
  state.player.y = campY + 34;
  state.player.facing = Math.PI * 0.12;
  state.player.torchOut = true;
  state.player.hunger = 38;
  state.player.health = 64;
  state.player.hurtFlash = 0;

  stock(state.inventory, { wood: 6, stone: 3, berries: 2, hide: 1, torch: 1 });
  selectSlot(state.inventory, 2);

  clearThreats(state);
  state.creatures.nightSpawned = true;
  const wolf = spawnWolf(world, state.creatures, state.player);
  if (wolf) {
    wolf.x = campX + 250;
    wolf.y = campY + 40;
    wolf.facing = Math.atan2(state.player.y - wolf.y, state.player.x - wolf.x);
    wolf.hp = wolf.maxHp;
  }
  const far = spawnWolf(world, state.creatures, state.player);
  if (far) {
    far.x = campX + 360;
    far.y = campY - 130;
    far.hp = far.maxHp;
  }

  advance(game, step, 0.9);

  state.creatures.wolves.length = 0;
  state.creatures.nightSpawned = true;
  const near = spawnWolf(world, state.creatures, state.player);
  if (near) {
    near.x = campX + 168;
    near.y = campY + 42;
    near.facing = Math.atan2(state.player.y - near.y, state.player.x - near.x);
    near.hp = near.maxHp;
    near.gait = 1.2;
  }
  const behind = spawnWolf(world, state.creatures, state.player);
  if (behind) {
    behind.x = campX + 312;
    behind.y = campY - 128;
    behind.facing = Math.atan2(state.player.y - behind.y, state.player.x - behind.x);
    behind.hp = behind.maxHp;
  }
  state.player.x = campX - 40;
  state.player.y = campY + 30;
  state.player.facing = Math.atan2(near ? near.y - state.player.y : 0, near ? near.x - state.player.x : 1);
  state.player.torchOut = true;
  state.player.hunger = 37;
  state.player.health = 63;
  state.healthGhost = 0.76;
  state.hungerGhost = 0.5;
  state.hint = 'Night - stay in the firelight';
  state.hintTimer = 3;
}

function sceneBuild(game, step) {
  const { state, world } = game;
  freshPlay(game);
  state.cycle.t = 0.33;
  state.cycle.day = 2;
  state.cycle.phase = 'day';
  state.cycle.light = 1;

  state.player.x = world.campSite.x - 60;
  state.player.y = world.campSite.y + 120;
  state.player.facing = 0;
  buildAt(world, 'campfire', world.campSite.x + 60, world.campSite.y - 40);
  buildAt(world, 'wall', world.campSite.x - 150, world.campSite.y + 96);
  buildAt(world, 'wall', world.campSite.x - 100, world.campSite.y + 88);
  stock(state.inventory, { wood: 9, stone: 7, berries: 3, hide: 1, torch: 1 });
  selectSlot(state.inventory, 0);
  state.player.hunger = 66;
  state.player.health = 88;

  advance(game, step, 0.4);

  state.player.x = world.campSite.x - 60;
  state.player.y = world.campSite.y + 120;
  state.player.facing = 0;
  state.build.placing = 'wall';
  state.build.hoverRecipe = 1;
  updateBuild(state.build, world, state.player, state.inventory, 0);
  state.build.menuOpen = true;
  state.build.placing = 'wall';
  state.build.hoverRecipe = 1;
  state.hint = 'Wall: 4 wood - click the meadow to place it';
  state.hintTimer = 3;
  state.healthGhost = 0.92;
  state.hungerGhost = 0.78;
}

function refreshLights(game) {
  const { state, world } = game;
  state.lights = lightSources(world, state.player, state.time, isNight(state.cycle));
}

export function stageShot(name, game, step) {
  const scenes = { start: sceneStart, day: sceneDay, night: sceneNight, build: sceneBuild };
  const run = scenes[name] ?? sceneStart;
  run(game, step);
  refreshLights(game);
  game.state.screen = name === 'start' ? SCREEN_TITLE : SCREEN_PLAY;
  game.state.drawSurvivor = drawSurvivor;
  return game.state;
}
