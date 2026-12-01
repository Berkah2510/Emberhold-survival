// Every tuning number and every colour Emberhold uses, in one place. The playfield is a fixed
// 1280x720 logical area that the renderer scales to the window; no rule below depends on pixels
// on a real screen. Nothing here runs: config.js is data only.

/** Logical playfield dimensions and the meadow bounds the player can walk within. */
export const FIELD = {
  width: 1280,
  height: 720,
  skyHeight: 158,
  bounds: { minX: 46, maxX: 1234, minY: 212, maxY: 690 },
};

/** The simulation's fixed step: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const PALETTE = {
  backdrop: '#080b10',

  skyDayTop: '#74c4e6',
  skyDayBottom: '#ffe4ab',
  skyDuskTop: '#4d3d78',
  skyDuskBottom: '#ff9a5c',
  skyNightTop: '#070d24',
  skyNightBottom: '#182850',
  skyDawnTop: '#5d4a80',
  skyDawnBottom: '#ffb086',

  sun: '#fff1b8',
  sunGlow: '#ffd166',
  moon: '#e9edff',
  moonGlow: '#aebcff',
  star: '#e6ecff',

  forestFar: '#3d5d48',
  forestNear: '#2c4736',
  meadow: '#6f9e4a',
  meadowLight: '#86b45a',
  meadowDark: '#5b863c',
  dirt: '#8a6a43',
  dirtDark: '#6f5436',

  grass: '#93c164',
  grassDark: '#5d8b3d',
  flowerA: '#f2e2a0',
  flowerB: '#e8a0b4',

  trunk: '#8a5a2b',
  trunkDark: '#68411f',
  canopy: '#3f7a3f',
  canopyLight: '#5c9c4f',
  canopyDark: '#2e5a32',

  rock: '#7d8794',
  rockDark: '#59636f',
  rockLight: '#9ba5b1',

  bush: '#4e7d3f',
  bushLight: '#6c9c50',
  berry: '#c93b5a',
  berryLight: '#e85d77',

  ember: '#ff8a3d',
  fire: '#ffb347',
  fireCore: '#ffe08a',
  glow: '#ffcf7a',

  wood: '#b07a3e',
  stone: '#8b95a3',
  hide: '#c9a06a',
  torch: '#d9a05b',

  health: '#e2543f',
  healthGhost: '#f6c3a6',
  hunger: '#f2b544',
  hungerGhost: '#f7e3b2',

  text: '#f4efe2',
  textDim: '#b9b2a3',
  good: '#8fd06a',
  bad: '#e2604f',

  panel: 'rgba(13, 18, 27, 0.82)',
  panelSoft: 'rgba(20, 27, 39, 0.9)',
  panelEdge: '#3a4558',
  panelEdgeHot: '#ff8a3d',

  playerSkin: '#e8b98a',
  playerSkinDark: '#c9976c',
  playerHair: '#3b2a22',
  playerCloak: '#3f6f6a',
  playerCloakDark: '#2e5652',
  playerScarf: '#e2693f',
  playerBoot: '#4a3326',

  wolf: '#262b36',
  wolfDark: '#181c24',
  wolfEye: '#ffd166',
  rabbit: '#d9cfc0',
  rabbitDark: '#b3a795',
};

export const TIME = {
  cycleSeconds: 300,
  startT: 0.3,
  dayStart: 0.05,
  duskStart: 0.56,
  nightStart: 0.66,
  dawnStart: 0.96,
  torchRadius: 152,
  campfireRadius: 196,
  torchPostRadius: 116,
  maxDarkness: 0.7,
};

export const PLAYER = {
  speed: 206,
  radius: 15,
  maxHealth: 100,
  maxHunger: 100,
  invulnSeconds: 0.7,
  swingSeconds: 0.34,
  swingHitAt: 0.14,
  swingCooldown: 0.1,
  eatSeconds: 0.5,
  startX: 640,
  startY: 486,
};

export const HUNGER = {
  drainPerSecond: 0.5,
  nightDrainPerSecond: 0.62,
  starveDamagePerSecond: 3.5,
  regenPerSecond: 1.1,
  regenThreshold: 65,
  berryRestore: 18,
};

export const GATHER = {
  range: 64,
  cooldown: 0.32,
  swingSeconds: 0.3,
  treeHp: 4,
  rockHp: 3,
  bushHp: 1,
  treeYield: 2,
  rockYield: 2,
  berryYield: 2,
  treeRespawn: 30,
  rockRespawn: 36,
  bushRespawn: 18,
  popLife: 0.95,
};

export const RESOURCE = {
  tree: { name: 'Tree', item: 'wood', label: 'Wood', color: PALETTE.wood },
  rock: { name: 'Rock', item: 'stone', label: 'Stone', color: PALETTE.stone },
  bush: { name: 'Berry Bush', item: 'berries', label: 'Berries', color: PALETTE.berry },
};

export const BUILD = {
  campfire: {
    name: 'Campfire',
    key: '1',
    cost: { wood: 5, stone: 3 },
    light: TIME.campfireRadius,
    desc: 'Warm light that keeps wolves back',
  },
  wall: {
    name: 'Wall',
    key: '2',
    cost: { wood: 4 },
    light: 0,
    desc: 'A palisade that blocks wolves',
  },
  torchpost: {
    name: 'Torch Post',
    key: '3',
    cost: { wood: 2, stone: 1 },
    light: TIME.torchPostRadius,
    desc: 'A small pool of light',
  },
};

export const BUILD_ORDER = ['campfire', 'wall', 'torchpost'];

export const CREATURES = {
  wolf: {
    hp: 60,
    speed: 108,
    damage: 12,
    attackRange: 46,
    attackCooldown: 1.15,
    aggro: 430,
    radius: 17,
    knockback: 240,
    spawnInterval: 7,
    max: 3,
  },
  rabbit: {
    speed: 58,
    radius: 9,
    count: 4,
  },
  loot: { hide: 1, berries: 2 },
};

export const COMBAT = {
  playerDamage: 34,
  playerRange: 74,
  playerArc: 0.9,
  knockback: 235,
  hitFlash: 0.16,
};

export const WORLD_GEN = {
  treeCount: 13,
  rockCount: 8,
  bushCount: 10,
  rabbitCount: 4,
  grassCount: 230,
  flowerCount: 46,
  patchCount: 18,
  starCount: 92,
  farTreeCount: 46,
  campX: 640,
  campY: 430,
};

export const INVENTORY = {
  start: { wood: 3, stone: 1, berries: 3, hide: 0, torch: 1 },
  slots: 5,
};

export const ITEMS = [
  { key: 'wood', name: 'Wood', icon: 'wood', color: PALETTE.wood },
  { key: 'stone', name: 'Stone', icon: 'stone', color: PALETTE.stone },
  { key: 'berries', name: 'Berries', icon: 'berry', color: PALETTE.berry },
  { key: 'hide', name: 'Hide', icon: 'hide', color: PALETTE.hide },
  { key: 'torch', name: 'Torch', icon: 'torch', color: PALETTE.torch },
];

export const HUD = {
  barWidth: 300,
  barHeight: 26,
  healthX: 88,
  healthY: 34,
  hungerY: 70,
  hotbarSlot: 64,
  hotbarGap: 9,
  hotbarY: 624,
  hintY: 582,
  clockX: 640,
  clockY: 50,
  clockRadius: 30,
};

export const EFFECTS = {
  popRise: 34,
  popLife: 0.95,
  leafLife: 0.9,
  sparkLife: 0.8,
  fireflyCount: 22,
  maxParticles: 320,
};

export const BEST_KEY = 'emberhold.best-days';
