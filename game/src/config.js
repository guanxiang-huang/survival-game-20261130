// FERNVALE tuning: every number that shapes the game lives here, so the
// simulation, the renderer and the screenshot staging all agree on one set.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1800;
export const STEP = 1 / 60;

// One full day lasts two real minutes: a long bright day, a short orange
// dusk, then a night when the Nightfangs come out.
export const DAY_LENGTH = 120;
export const DUSK_START = 70;
export const NIGHT_START = 85;
export const DAYS_TO_WIN = 5;

export const PLAYER = {
  radius: 16,
  speed: 175,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains slowly by day and faster at night; an empty belly eats health.
  hungerDrainDay: 0.55,
  hungerDrainNight: 0.85,
  starveDamage: 2.5,
  // Standing in a campfire's warmth at night slowly mends the castaway.
  fireHeal: 1.2,
  gatherRange: 78,
  gatherRate: 1.15,
  attackRange: 62,
  attackArc: 1.15,
  attackDamage: 12,
  attackCooldown: 0.42,
  swingTime: 0.22,
};

export const RESOURCE = {
  tree: { yield: 3, item: 'wood', hits: 3, radius: 26, count: 34 },
  rock: { yield: 3, item: 'stone', hits: 3, radius: 24, count: 18 },
  bush: { yield: 3, item: 'berry', hits: 2, radius: 22, count: 20 },
  flax: { yield: 2, item: 'fiber', hits: 1, radius: 18, count: 24 },
};

// What each thing costs, and what it does once it stands.
export const RECIPE = {
  campfire: { wood: 6, stone: 4, radius: 34, light: 265, hp: 120 },
  fence: { wood: 5, fiber: 2, radius: 30, hp: 45 },
  meal: { berry: 3, hunger: 45, health: 10 },
};
export const BERRY_FOOD = 16;

export const WOLF = {
  radius: 17,
  hp: 30,
  speed: 148,
  lungeSpeed: 265,
  biteDamage: 8,
  biteCooldown: 1.25,
  // A wolf will not step inside a campfire's glow unless the castaway is
  // already cornered there; dawn sends the pack back to the treeline.
  fireKeepOut: 205,
  chaseRange: 420,
  attackRange: 46,
  // One more wolf each night, up to this many hunting at once.
  packBase: 2,
  packMax: 6,
};

// Rain is decided when a day is born; it only changes the light and the mood.
export const RAIN_CHANCE = 0.3;

// Canvas palette: moss greens, bark browns, ember orange, night indigo.
export const COLOR = {
  grassDay: '#5d8a48',
  grassDusk: '#7a6a3e',
  grassNight: '#1d2b33',
  grassLight: '#6f9c55',
  grassDark: '#4c7539',
  dirt: '#8a6b45',
  water: '#3f7d8c',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#4c8a35',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#c94f6d',
  flax: '#c9b458',
  playerCoat: '#b8452e',
  playerSkin: '#e8b98a',
  playerHair: '#4a3220',
  wolfFur: '#5d5d6e',
  wolfFurDark: '#43434f',
  wolfEye: '#ffcf4d',
  fireCore: '#ffd23f',
  fireMid: '#ff8c2e',
  fireEdge: '#e2481f',
  fenceWood: '#7a5a34',
  hudPanel: 'rgba(12, 20, 14, 0.72)',
  hudText: '#f2ead8',
  hudWarn: '#ff6b57',
  hudGold: '#ffd23f',
};
