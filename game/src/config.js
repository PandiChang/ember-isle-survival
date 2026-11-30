// Ember Isle — shared tuning numbers. Every magic number the game balances on lives here,
// so a balance pass touches this file and nothing else.
export const TILE = 32;
export const WORLD_W = 64;
export const WORLD_H = 48;
export const WORLD_PX_W = WORLD_W * TILE;
export const WORLD_PX_H = WORLD_H * TILE;

export const VIEW_W = 1280;
export const VIEW_H = 720;

// One full day (dawn to dawn) in seconds of real play.
export const DAY_LENGTH = 180;
// timeOfDay runs 0..1: 0.00 dawn, 0.25 noon, 0.50 dusk, 0.75 midnight.
export const NIGHT_START = 0.58;
export const NIGHT_END = 0.96;

export const PLAYER = {
  radius: 14,
  walkSpeed: 165,
  runSpeed: 245,
  maxHp: 100,
  maxHunger: 100,
  maxStamina: 100,
  // Hunger drains from full to empty in about four minutes of play.
  hungerDrain: 100 / 240,
  staminaDrainRun: 26,
  staminaDrainSwing: 9,
  staminaRegen: 13,
  starveDps: 2.5,
  shelterHeal: 1.6,
  axeDamage: 12,
  axeRange: 62,
  axeArc: 1.15,
  gatherRange: 96,
  interactRange: 64,
};

export const WOLF = {
  radius: 15,
  hp: 30,
  speed: 118,
  damage: 8,
  attackCooldown: 1.1,
  // Wolves will not step inside a lit campfire's glow.
  fireKeepOut: 132,
};

export const BOAR = {
  radius: 15,
  hp: 20,
  speed: 62,
  damage: 4,
  attackCooldown: 1.4,
  meatDrop: 2,
};

// What a node yields, how many hits it takes, and how long one hit lasts.
export const GATHER = {
  tree: { hits: 3, hitTime: 0.45, yield: { wood: 3 }, label: 'Wood' },
  rock: { hits: 4, hitTime: 0.5, yield: { stone: 2 }, label: 'Stone' },
  bush: { hits: 2, hitTime: 0.4, yield: { berries: 4 }, label: 'Berries' },
};

export const FOOD = {
  berries: { hunger: 15, hp: 0 },
  meat: { hunger: 8, hp: -4 },
  cooked: { hunger: 42, hp: 6 },
};

// Build recipes: id, display name, cost, and what it does once placed.
export const RECIPES = [
  {
    id: 'campfire',
    key: '1',
    name: 'Campfire',
    cost: { wood: 2, stone: 1 },
    blurb: 'Light + warmth. Wolves fear the glow.',
    radius: 150,
  },
  {
    id: 'shelter',
    key: '2',
    name: 'Shelter',
    cost: { wood: 6, stone: 4 },
    blurb: 'Rest at night (R): dawn, +20 HP, -25 Hunger.',
    radius: 0,
  },
  {
    id: 'wall',
    key: '3',
    name: 'Wood Wall',
    cost: { wood: 1, stone: 0 },
    blurb: 'Blocks wolves. Chain them into a fence.',
    radius: 0,
  },
];

export const OBJECTIVES = [
  { id: 'fire', text: 'Build a Campfire' },
  { id: 'shelter', text: 'Build a Shelter' },
  { id: 'nights', text: 'Survive 3 nights' },
];

export const SCORE = { perDay: 100, perGather: 2, perKill: 15, perBuild: 25 };

export const COLORS = {
  grassA: '#5d9b4a',
  grassB: '#548f43',
  grassC: '#67a854',
  forest: '#3e7a37',
  sand: '#cdbb7d',
  water: '#3f7fb5',
  waterDeep: '#2f6394',
  rock: '#8d8d94',
  trunk: '#6b4a2b',
  leaf: '#2f6b2a',
  leafLight: '#4c8a3a',
  berry: '#d84a4a',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  hudPanel: 'rgba(12, 20, 14, 0.72)',
  hudEdge: '#e8d9a0',
  text: '#f4ead0',
  textDim: '#c9bd93',
  hp: '#e5484d',
  hunger: '#f5a623',
  stamina: '#58c472',
};
