// Emberhold tuning + palette (all numbers/colors live here; no game logic).

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const WORLD = {
  width: 1280,
  height: 720,
  campX: 640,
  campY: 360,
};

export const TIME = {
  dayLengthSec: 90,
  nightStart: 0.72,
  dayStart: 0.22,
};

export const PLAYER_CFG = {
  radius: 18,
  speed: 190,
  maxHp: 100,
  maxHunger: 100,
  hungerDecayDay: 1.2,
  hungerDecayNight: 2.2,
  starvationDps: 6,
  regenPerSec: 2.5,
  regenHungerGate: 60,
  attackRange: 58,
  attackCooldown: 0.45,
  attackDamage: 28,
  attackKnockback: 220,
  invulnAfterHit: 0.6,
};

export const GATHER_CFG = {
  treeHp: 3,
  rockHp: 3,
  treeYieldWood: [2, 3],
  rockYieldStone: [2, 3],
  bushYieldBerries: [2, 4],
  respawnTree: 35,
  respawnRock: 40,
  respawnBush: 25,
  gatherRange: 70,
  swingTime: 0.35,
  yieldPopTime: 0.9,
};

export const BUILD_CFG = {
  placeRange: 120,
  gridSnap: 32,
  campfire: { wood: 6, stone: 4, radius: 26, lightRadius: 220 },
  wall: { wood: 4, stone: 2, w: 44, h: 44, lightRadius: 0 },
  torch: { wood: 2, stone: 1, radius: 10, lightRadius: 160 },
};

export const CREATURES_CFG = {
  rabbitCount: 4,
  wolfBaseCount: 2,
  wolfNightExtra: 3,
  rabbitSpeed: 55,
  wolfSpeed: 95,
  wolfHp: 60,
  wolfDamage: 14,
  wolfAttackCooldown: 1.1,
  wolfDetectRange: 420,
  wolfLoseRange: 560,
  wolfSpawnPadding: 80,
  rabbitFleeRange: 140,
};

export const INVENTORY_CFG = {
  slots: 5,
  eatBerriesAmount: 22,
  eatBerriesCount: 1,
};

export const WORLD_GEN = {
  treeCount: 26,
  rockCount: 18,
  bushCount: 14,
};

export const PALETTE = {
  bg: '#111a12',
  meadowA: '#5f8f4a',
  meadowB: '#4f7d3f',
  meadowTuft: '#3e6b33',
  pathDirt: '#8a7a52',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b35',
  treeLeafDark: '#245a2b',
  rock: '#6e7680',
  rockDark: '#505862',
  bush: '#3f7a3a',
  berry: '#b84a5a',
  campfireBase: '#5c4630',
  fireOuter: '#e86a2a',
  fireInner: '#f2b84b',
  fireCore: '#fff1b8',
  wallStone: '#7b7f86',
  wallWood: '#7a5a34',
  torchPost: '#6b4a2f',
  torchFlame: '#ff9a3c',
  playerBody: '#2d5f8a',
  playerSkin: '#d9b38c',
  playerHair: '#3b2a1f',
  playerPants: '#2f3a44',
  nightSkyTop: '#0b1020',
  nightSkyBot: '#141c36',
  daySkyTop: '#7ec8f2',
  daySkyBot: '#cde9ff',
  duskSkyTop: '#d07a4b',
  duskSkyBot: '#f0c28a',
  moon: '#e8e6d8',
  sun: '#ffd36b',
  star: '#e9eef7',
  wolfFur: '#2a2d33',
  wolfEye: '#9ef0d2',
  rabbitFur: '#bda98f',
  rabbitEar: '#d8c8b3',
  uiBg: 'rgba(18, 24, 18, 0.78)',
  uiBorder: '#a89a6a',
  uiText: '#f3eddc',
  uiMuted: '#c9bfa2',
  health: '#c94b4b',
  healthGhost: '#7a2f2f',
  hunger: '#d4a24a',
  hungerGhost: '#7a5f2a',
  barBg: '#1f241c',
  hotbarBg: 'rgba(20,26,18,0.85)',
  hotbarSel: '#f2b84b',
  hintText: '#efe6cf',
  shadow: 'rgba(0,0,0,0.35)',
  yieldText: '#fff7d6',
  ghostOk: 'rgba(120, 220, 140, 0.55)',
  ghostBad: 'rgba(220, 90, 90, 0.55)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';