// Building. Picking a recipe opens placement mode: a ghost of the structure is snapped to a tidy
// grid a little in front of the player and follows them around, tinted green when it can go there
// and red when it cannot. A click (or E) pays the cost and puts it down. Built things then do their
// job: a campfire and a torch post give light, walls stop a wolf in its tracks.
import { BUILD, BUILD_ORDER, FIELD, TIME } from './config.js';
import { buildAt, findCampfire } from './world.js';
import { payCost, canAfford } from './inventory.js';

const GRID_SNAP = 24;

export function createBuildState() {
  return { placing: null, ghost: null, message: '', messageLife: 0, menuOpen: false, hoverRecipe: -1 };
}

export function openMenu(state) {
  state.menuOpen = true;
  state.placing = null;
  state.ghost = null;
}

export function closeMenu(state) {
  state.menuOpen = false;
}

export function startPlacing(state, key) {
  if (!BUILD[key]) return;
  state.placing = key;
  state.menuOpen = false;
  state.message = `Placing ${BUILD[key].name}: click to build, Esc to cancel`;
  state.messageLife = 2.2;
}

export function cancelPlacing(state) {
  state.placing = null;
  state.ghost = null;
}

/** Where the ghost goes: a grid point a step in front of the player, kept inside the meadow. */
export function ghostPosition(player) {
  const dist = 62;
  let gx = player.x + Math.cos(player.facing) * dist;
  let gy = player.y + Math.sin(player.facing) * dist;
  gx = Math.round(gx / GRID_SNAP) * GRID_SNAP;
  gy = Math.round(gy / GRID_SNAP) * GRID_SNAP;
  gx = Math.max(FIELD.bounds.minX + 12, Math.min(FIELD.bounds.maxX - 12, gx));
  gy = Math.max(FIELD.bounds.minY + 12, Math.min(FIELD.bounds.maxY - 8, gy));
  return { x: gx, y: gy };
}

function spotFree(world, x, y) {
  for (let i = 0; i < world.built.length; i += 1) {
    const b = world.built[i];
    if (Math.hypot(b.x - x, b.y - y) < 34) return false;
  }
  return true;
}

/** Keep the ghost and its affordability in step with the player each frame. */
export function updateBuild(state, world, player, inventory, dt) {
  if (state.messageLife > 0) state.messageLife = Math.max(0, state.messageLife - (dt ?? 0.016));
  if (state.placing === null) {
    state.ghost = null;
    return;
  }
  const pos = ghostPosition(player);
  const recipe = BUILD[state.placing];
  const free = spotFree(world, pos.x, pos.y);
  const afford = canAfford(inventory, recipe.cost);
  state.ghost = { x: pos.x, y: pos.y, type: state.placing, valid: free && afford, afford, free };
}

/** Put the ghost down. Returns the built thing, or null when it could not be placed. */
export function confirmBuild(state, world, inventory) {
  if (state.placing === null || state.ghost === null) return null;
  const ghost = state.ghost;
  if (!ghost.valid) {
    state.message = !ghost.afford ? 'Not enough materials' : 'Something is already there';
    state.messageLife = 1.8;
    return null;
  }
  const recipe = BUILD[state.placing];
  if (!payCost(inventory, recipe.cost)) return null;
  const built = buildAt(world, state.placing, ghost.x, ghost.y);
  state.message = `${recipe.name} built`;
  state.messageLife = 1.8;
  state.placing = null;
  state.ghost = null;
  return built;
}

/** The light sources the darkness overlay punches through, each with its radius and a flicker. */
export function lightSources(world, player, time, night) {
  const lights = [];
  for (let i = 0; i < world.built.length; i += 1) {
    const b = world.built[i];
    const recipe = BUILD[b.type];
    if (recipe.light > 0) {
      const flick = 0.9 + Math.sin(time * 9 + b.flicker) * 0.06 + Math.sin(time * 23 + b.flicker * 2) * 0.04;
      lights.push({ x: b.x, y: b.y - 6, radius: recipe.light * flick, warm: b.type === 'campfire' });
    }
  }
  if (night) {
    lights.push({ x: player.x, y: player.y - 8, radius: TIME.torchRadius + Math.sin(time * 11) * 8, warm: true });
  }
  return lights;
}

export function recipeList() {
  return BUILD_ORDER.map((key) => ({ key, ...BUILD[key] }));
}
