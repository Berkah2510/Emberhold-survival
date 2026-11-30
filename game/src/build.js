// Building: place campfire, walls, torch posts with ghost preview.
import { BUILD_CFG } from './config.js';
import { canAfford, spend } from './inventory.js';

export const BUILD_TYPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: BUILD_CFG.campfire.wood, stone: BUILD_CFG.campfire.stone } },
  { id: 'wall', name: 'Wall', cost: { wood: BUILD_CFG.wall.wood, stone: BUILD_CFG.wall.stone } },
  { id: 'torch', name: 'Torch', cost: { wood: BUILD_CFG.torch.wood, stone: BUILD_CFG.torch.stone } },
];

export function createBuildState() {
  return { mode: false, typeIndex: 0, ghostX: 0, ghostY: 0, ghostOk: false, _px: 0, _py: 0 };
}

function snapToGrid(x, y) {
  const g = BUILD_CFG.gridSnap;
  return { x: Math.round(x / g) * g, y: Math.round(y / g) * g };
}

export function getBuildGhost(build, player, world, inv, aimX, aimY) {
  let tx = aimX, ty = aimY;
  const dx = tx - player.x, dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d > BUILD_CFG.placeRange) {
    const k = BUILD_CFG.placeRange / (d || 1);
    tx = player.x + dx * k;
    ty = player.y + dy * k;
  }
  const snapped = snapToGrid(tx, ty);
  build.ghostX = snapped.x;
  build.ghostY = snapped.y;
  build._px = player.x; build._py = player.y;
  const type = BUILD_TYPES[build.typeIndex];
  const afford = canAfford(inv, type.cost);
  let blocked = false;
  for (const b of world.built) {
    if (Math.hypot(b.x - build.ghostX, b.y - build.ghostY) < 40) { blocked = true; break; }
  }
  build.ghostOk = afford && !blocked && build.ghostX > 30 && build.ghostX < 1250 && build.ghostY > 30 && build.ghostY < 690;
  return build;
}

export function tryPlaceBuild(build, world, inv, audio) {
  if (!build.mode || !build.ghostOk) return false;
  const type = BUILD_TYPES[build.typeIndex];
  if (!canAfford(inv, type.cost)) return false;
  spend(inv, type.cost);
  world.built.push({ type: type.id, x: build.ghostX, y: build.ghostY });
  if (audio) audio.place();
  return true;
}