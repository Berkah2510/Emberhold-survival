// Boot and the one loop. Input is read each frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one) and the renderer paints what is there. Screens are
// title -> play -> game over, with a pause overlay. ?seed=N fixes the world, the creatures and the
// screenshots; ?shot=start|day|night|build stages that scene, paints it twice and sets
// window.__shotReady, exactly as the kit's screenshot protocol expects.
import { STEP, PLAYER, BUILD, BEST_KEY, CREATURES } from './config.js';
import { createRandom } from './random.js';
import { createWorld, updateWorld, nearestResource, findCampfire } from './world.js';
import { createTimeCycle, updateTimeCycle, isNight, PHASE } from './timecycle.js';
import { createPlayer, updatePlayer, updateSurvival, damagePlayer, startSwing, isDead, feedPlayer } from './player.js';
import { createGatherState, tryGather, updateGather } from './gather.js';
import { createBuildState, updateBuild, confirmBuild, openMenu, startPlacing, cancelPlacing, lightSources } from './build.js';
import { createInventory, updateInventory, selectSlot, eatSelected, addItem } from './inventory.js';
import { createCreatureState, spawnRabbits, updateCreatures, resolvePlayerAttack, wolfBites } from './creatures.js';
import { createRenderer, updateEffects, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_GATHER, ACTION_ATTACK, ACTION_BUILD, ACTION_CRAFT, ACTION_EAT, ACTION_SLOT_1, ACTION_SLOT_2, ACTION_SLOT_3, ACTION_SLOT_4, ACTION_SLOT_5, ACTION_BUILD_1, ACTION_BUILD_2, ACTION_BUILD_3 } from './input.js';
import { stageShot } from './shots.js';

const MAX_FRAME_SECONDS = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // private windows: the best lasts this visit
  }
}

function createGame(randomSeed) {
  const random = createRandom(randomSeed);
  const world = createWorld(randomSeed, random);
  const state = {
    screen: SCREEN_TITLE,
    time: 0,
    best: 0,
    overReason: 'killed',
    hint: '',
    hintTimer: 0,
    showMarks: true,
    healthGhost: 1,
    hungerGhost: 1,
    lights: [],
    cycle: createTimeCycle(),
    player: createPlayer(),
    inventory: createInventory(),
    build: createBuildState(),
    gather: createGatherState(),
    creatures: createCreatureState(random),
    world,
    drawSurvivor: null,
    nightAnnounced: false,
  };
  return { world, state, random, seed: randomSeed };
}

function resetGame(game) {
  const { world, state } = game;
  state.screen = SCREEN_PLAY;
  state.time = 0;
  state.overReason = 'killed';
  state.hint = '';
  state.hintTimer = 0;
  state.healthGhost = 1;
  state.hungerGhost = 1;
  state.cycle = createTimeCycle();
  state.player = createPlayer();
  state.inventory = createInventory();
  state.build = createBuildState();
  state.gather = createGatherState();
  state.creatures = createCreatureState(game.random);
  state.world.particles.length = 0;
  state.world.loot.length = 0;
  state.world.built.length = 0;
  state.nightAnnounced = false;
  spawnRabbits(world, state.creatures);
  state.world.built.push({ type: 'campfire', x: world.campSite.x, y: world.campSite.y, age: 0, flicker: 0.4 });
  state.lights = lightSources(world, state.player, 0, false);
}

function setHint(state, text, seconds) {
  state.hint = text;
  state.hintTimer = seconds;
}

function nearestThreat(state) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < state.creatures.wolves.length; i += 1) {
    const w = state.creatures.wolves[i];
    const d = Math.hypot(w.x - state.player.x, w.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

function updateHint(state) {
  const p = state.player;
  if (state.build.placing !== null) {
    setHint(state, `${BUILD[state.build.placing].name}: click to place, Esc to cancel`, 0.2);
    return;
  }
  if (state.build.menuOpen) {
    setHint(state, 'Choose a build: 1 campfire, 2 wall, 3 torch post  (Q to close)', 0.2);
    return;
  }
  const threat = nearestThreat(state);
  if (threat !== null) {
    setHint(state, 'A wolf is close - click to swing!', 0.2);
    return;
  }
  const res = nearestResource(state.world, p.x, p.y - 6, 64);
  if (res !== null) {
    const verb = res.kind === 'tree' ? 'chop' : res.kind === 'rock' ? 'mine' : 'pick';
    setHint(state, `E to ${verb} ${res.kind === 'tree' ? 'the tree' : res.kind === 'rock' ? 'the rock' : 'berries'}`, 0.2);
    return;
  }
  if (isNight(state.cycle)) {
    setHint(state, 'Stay near the fire. Click to fight. Q to build.', 0.2);
    return;
  }
  setHint(state, 'E gather   Q craft   Click swing   R eat   P pause', 0.2);
}

function doAttack(game) {
  const { world, state } = game;
  const player = state.player;
  if (state.build.placing !== null) {
    const built = confirmBuild(state.build, world, state.inventory);
    if (built) {
      audio.place();
      if (built.type === 'campfire') setHint(state, 'Campfire lit. Its light keeps wolves at bay.', 2.5);
    }
    return;
  }
  if (startSwing(player)) {
    audio.swing();
    const hits = resolvePlayerAttack(world, state.creatures, player);
    if (hits > 0) audio.hurt();
    const res = nearestResource(world, player.x + Math.cos(player.facing) * 24, player.y + Math.sin(player.facing) * 24 - 6, 62);
    if (res !== null) {
      const gained = tryGather(world, player, state.inventory, state.gather);
      if (gained) {
        if (gained.kind === 'tree') audio.chop();
        else if (gained.kind === 'rock') audio.mine();
        else audio.pick();
      }
    }
  }
}

function handleActions(game, actions) {
  const { state, world } = game;
  const player = state.player;
  const inv = state.inventory;

  if (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER) {
    if (actions & ACTION_CONFIRM) {
      resetGame(game);
      setHint(state, 'Gather wood and stone. Build a fire before dark.', 3);
      audio.unlock();
    }
    return;
  }
  if (state.screen === SCREEN_PAUSED) {
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) state.screen = SCREEN_PLAY;
    return;
  }

  if (actions & ACTION_PAUSE) {
    state.screen = SCREEN_PAUSED;
    return;
  }

  if (state.build.menuOpen) {
    if (actions & ACTION_CRAFT) {
      state.build.menuOpen = false;
      return;
    }
    if (actions & ACTION_BUILD_1) startPlacing(state.build, 'campfire');
    else if (actions & ACTION_BUILD_2) startPlacing(state.build, 'wall');
    else if (actions & ACTION_BUILD_3) startPlacing(state.build, 'torchpost');
    if (state.build.placing !== null) return;
  }

  if (actions & ACTION_CRAFT) {
    if (state.build.placing !== null) cancelPlacing(state.build);
    else openMenu(state.build);
    return;
  }

  if (actions & ACTION_BUILD) {
    if (state.build.placing !== null) cancelPlacing(state.build);
    else openMenu(state.build);
    return;
  }

  if (state.build.placing !== null && (actions & ACTION_GATHER)) {
    doAttack(game);
    return;
  }

  if (actions & ACTION_GATHER) {
    const gained = tryGather(world, player, inv, state.gather);
    if (gained) {
      startSwing(player);
      if (gained.kind === 'tree') audio.chop();
      else if (gained.kind === 'rock') audio.mine();
      else audio.pick();
      setHint(state, `+${gained.amount} ${gained.item}`, 1.4);
    } else {
      const near = nearestResource(world, player.x, player.y - 6, 120);
      if (near !== null) setHint(state, 'Move closer to gather', 1.4);
    }
  }

  if (actions & ACTION_ATTACK) doAttack(game);

  if (actions & ACTION_EAT) {
    const restored = eatSelected(inv, player.hunger);
    if (restored > 0) {
      feedPlayer(player, restored);
      audio.eat();
      setHint(state, `Ate berries  +${restored} hunger`, 1.4);
    } else {
      const item = inv.items[inv.selected];
      if (item && item.key !== 'berries') setHint(state, 'Select berries (3) to eat', 1.4);
      else if (player.hunger >= 100) setHint(state, 'Not hungry yet', 1.2);
      else setHint(state, 'No berries left - pick a bush', 1.4);
    }
  }

  if (actions & ACTION_SLOT_1) selectSlot(inv, 0);
  if (actions & ACTION_SLOT_2) selectSlot(inv, 1);
  if (actions & ACTION_SLOT_3) selectSlot(inv, 2);
  if (actions & ACTION_SLOT_4) selectSlot(inv, 3);
  if (actions & ACTION_SLOT_5) selectSlot(inv, 4);
}

function handleCreatureEvents(state) {
  const events = state.creatures.events;
  for (let i = 0; i < events.length; i += 1) {
    const e = events[i];
    if (e.seen) continue;
    e.seen = true;
    if (e.type === 'bite') audio.hurt();
    else if (e.type === 'growl' || e.type === 'spawn') audio.growl();
  }
}

function stepGame(game, dt, input) {
  const { state, world } = game;
  state.time += dt;

  if (state.screen === SCREEN_TITLE) {
    updateTimeCycle(state.cycle, dt);
    updateEffects(world, state, dt, false, state.time);
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;

  const player = state.player;
  const inv = state.inventory;
  const move = input ? input.move() : { x: 0, y: 0 };
  const pointer = input ? input.pointer() : null;
  const night = isNight(state.cycle);

  updateTimeCycle(state.cycle, dt);
  updateWorld(world, dt);
  updateInventory(inv, dt);
  updateGather(state.gather, dt);
  updateBuild(state.build, world, player, inv, dt);

  const aim = pointer ? { x: pointer.x, y: pointer.y } : null;
  updatePlayer(player, dt, move, aim, night);
  updateSurvival(player, dt, night);

  updateCreatures(world, state.creatures, player, dt, night);
  handleCreatureEvents(state);
  const bite = wolfBites(state.creatures, player);
  if (bite !== null && damagePlayer(player, CREATURES.wolf.damage, bite, false)) audio.hurt();

  for (let i = world.loot.length - 1; i >= 0; i -= 1) {
    const drop = world.loot[i];
    if (Math.hypot(drop.x - player.x, drop.y - player.y) < 30) {
      addItem(inv, drop.item, drop.amount);
      setHint(state, `+${drop.amount} ${drop.item}`, 1.2);
      audio.pick();
      world.loot.splice(i, 1);
    }
  }

  if (state.cycle.phase === PHASE.DUSK && !state.nightAnnounced) {
    state.nightAnnounced = true;
    audio.nightSting();
    setHint(state, 'Night falls. Wolves are coming - keep the fire close.', 4);
  }
  if (state.cycle.phase === PHASE.DAY) state.nightAnnounced = false;

  const healthPct = player.health / PLAYER.maxHealth;
  const hungerPct = player.hunger / PLAYER.maxHunger;
  if (state.healthGhost < healthPct) state.healthGhost = healthPct;
  else state.healthGhost += (healthPct - state.healthGhost) * Math.min(1, dt * 2.2);
  if (state.hungerGhost < hungerPct) state.hungerGhost = hungerPct;
  else state.hungerGhost += (hungerPct - state.hungerGhost) * Math.min(1, dt * 2.2);

  if (state.hintTimer > 0) {
    state.hintTimer -= dt;
    if (state.hintTimer <= 0) state.hint = '';
  }
  updateHint(state);

  state.lights = lightSources(world, player, state.time, night);
  updateEffects(world, state, dt, night, state.time);

  const campfire = findCampfire(world);
  if (campfire) {
    const d = Math.hypot(campfire.x - player.x, campfire.y - player.y);
    audio.setFireLevel(Math.max(0, 1 - d / 380));
  } else {
    audio.setFireLevel(0);
  }

  if (isDead(player)) {
    state.screen = SCREEN_OVER;
    state.overReason = player.hunger <= 0 ? 'starved' : 'killed';
    if (state.cycle.day > state.best) {
      state.best = state.cycle.day;
      saveBest(state.best);
    }
    audio.setFireLevel(0);
  }
}

function runShot(name) {
  const game = createGame(seed);
  stageShot(name, game, stepGame);
  let painted = 0;
  function paint() {
    renderer.draw(game.state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const game = createGame(seed);
  game.state.best = readBest();
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME_SECONDS);
    last = now;

    const actions = input.takeActions();
    if (actions !== 0) audio.unlock();
    handleActions(game, actions);

    if (game.state.screen === SCREEN_TITLE || game.state.screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (game.state.screen === SCREEN_TITLE || game.state.screen === SCREEN_PLAY)) {
        stepGame(game, STEP, input);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    renderer.draw(game.state);
    if (game.state.screen === SCREEN_PLAY) {
      status.textContent = `Day ${game.state.cycle.day}. Health ${Math.ceil(game.state.player.health)}. Hunger ${Math.ceil(game.state.player.hunger)}.`;
    }
  }

  status.textContent = 'Emberhold. Press Space or click to begin.';
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
