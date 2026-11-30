// Staged screenshot scenes for ?shot=start|day|night|build.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, addYieldPop, updateWorldRespawns } from './world.js';
import { createPlayer, updatePlayer } from './player.js';
import { createInventory } from './inventory.js';
import { createBuildState } from './build.js';
import { createCreatures, updateCreatures } from './creatures.js';
import { createGatherState, updateGatherAnim } from './gather.js';
import { createHud, updateHud } from './hud.js';
import { createTimeCycle, getTimeInfo, updateTimeCycle } from './timecycle.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function baseState(seed) {
  return {
    world: createWorld(createRandom(seed ^ 0x9e3779b9)),
    player: createPlayer(),
    inv: createInventory(),
    build: createBuildState(),
    creatures: createCreatures(createRandom(seed ^ 0x85ebca6b)),
    gather: createGatherState(),
    hud: createHud(),
    time: createTimeCycle(),
  };
}

function sim(s, seconds, script) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const t = i * STEP;
    if (script) script(s, i, t);
    const ti = getTimeInfo(s.time);
    updateTimeCycle(s.time, STEP);
    updateWorldRespawns(s.world, STEP);
    updatePlayer(s.player, s._mx || 0, s._my || 0, STEP, ti.isNight);
    updateGatherAnim(s.gather, STEP);
    updateCreatures(s.creatures, STEP, s.world, s.player, s.inv, getTimeInfo(s.time), null);
    updateHud(s.hud, s.player, STEP);
  }
}

export function stageShot(name, seed) {
  const s = baseState(seed);

  if (name === 'start') {
    s.time.t = 0.35;
    s.player.x = 640; s.player.y = 420;
    sim(s, 0.5);
    return { ...s, screen: SCREEN_TITLE, t: 0.5 };
  }

  if (name === 'day') {
    s.time.t = 0.40;
    s.inv.wood = 4; s.inv.stone = 2; s.inv.berries = 3; s.inv.hide = 1; s.inv.selected = 0;
    s.world.built.push({ type: 'campfire', x: 760, y: 430 });
    let tree = s.world.trees.find(t => t.alive && t.x > 350 && t.x < 600 && t.y > 220 && t.y < 420);
    if (!tree) tree = s.world.trees.find(t => t.alive);
    if (tree) { s.player.x = tree.x - 52; s.player.y = tree.y + 12; s.player.facing = 1; }
    if (s.creatures.rabbits[0]) {
      s.creatures.rabbits[0].x = (tree ? tree.x + 120 : 560);
      s.creatures.rabbits[0].y = (tree ? tree.y + 40 : 360);
    }
    sim(s, 0.4);
    s.player.swingT = 0.16;
    s.player.swingCooldown = 0.3;
    if (tree) addYieldPop(s.world, '+3 wood', tree.x, tree.y - 30);
    s.inv.wood = 7;
    sim(s, 0.08);
    s.hud.hpGhost = s.player.hp;
    s.hud.hungerGhost = s.player.hunger;
    return { ...s, screen: SCREEN_PLAY, t: 1.0 };
  }

  if (name === 'night') {
    s.time.t = 0.82;
    s.player.x = 640; s.player.y = 390; s.player.facing = -1;
    s.inv.wood = 5; s.inv.stone = 3; s.inv.berries = 1; s.inv.hide = 0; s.inv.selected = 3;
    s.player.hunger = 35; s.player.hp = 72;
    s.hud.hpGhost = 84; s.hud.hungerGhost = 52;
    s.world.built.push({ type: 'campfire', x: 640, y: 360 });
    s.world.built.push({ type: 'torch', x: 585, y: 420 });
    const wolf = { x: 830, y: 330, hp: 60, maxHp: 60, atkCooldown: 0.6, alive: true, hitFlash: 0 };
    s.creatures.wolves.push(wolf);
    s.creatures.wolfSpawnedTonight = true;
    sim(s, 0.4);
    wolf.x = 790; wolf.y = 340;
    return { ...s, screen: SCREEN_PLAY, t: 1.0 };
  }

  if (name === 'build') {
    s.time.t = 0.45;
    s.player.x = 560; s.player.y = 360; s.player.facing = 1;
    s.inv.wood = 12; s.inv.stone = 8; s.inv.berries = 4; s.inv.hide = 2; s.inv.selected = 4;
    s.build.mode = true; s.build.typeIndex = 1;
    s.build.ghostX = 660; s.build.ghostY = 360; s.build.ghostOk = true;
    s.build._px = s.player.x; s.build._py = s.player.y;
    s.world.built.push({ type: 'campfire', x: 500, y: 440 });
    sim(s, 0.3);
    s.hud.hpGhost = s.player.hp; s.hud.hungerGhost = s.player.hunger;
    return { ...s, screen: SCREEN_PLAY, t: 1.0 };
  }

  s.time.t = 0.35;
  return { ...s, screen: SCREEN_TITLE, t: 0.5 };
}