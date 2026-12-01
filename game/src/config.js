// Glowcap Hollow — config.js
// Every tunable number for the game lives here: world size, day/night timing,
// player stats, gather yields, crafting recipes and enemy stats.

export const WORLD = {
  width: 2400,
  height: 1800,
  viewWidth: 1280,
  viewHeight: 720,
};

export const TIME = {
  dayLength: 120, // seconds per full day (75 day + 45 night)
  daySeconds: 75, // daylight seconds
  nightSeconds: 45,
  winNight: 5, // survive night 5 to win
};

export const PLAYER = {
  radius: 16,
  speed: 215,
  maxHp: 100,
  maxHunger: 100,
  hungerDrain: 0.32, // hunger per second
  starveDps: 2, // hp lost per second at 0 hunger
  swingRange: 78,
  swingArc: 1.9, // radians of the axe arc
  swingCooldown: 0.34,
  baseDamage: 15,
  axeDamage: 25,
  gatherRadius: 64,
};

export const GATHER = {
  treeHits: 3, // chops to fell a tree
  rockHits: 3,
  glowcapHits: 1,
  berryHits: 1,
  treeYield: 2, // wood per tree
  rockYield: 2, // stone per rock
  glowcapYield: 1,
  berryYield: 2,
  chopTime: 0.55, // seconds per chop (halved with an axe)
  nodeRespawn: 45, // seconds before a spent node regrows
};

// Crafting recipes: [key, name, cost, description]
export const RECIPES = [
  { key: '1', id: 'axe', name: 'Axe', cost: { wood: 2, stone: 1 }, desc: 'Gather 2x faster, +damage' },
  { key: '2', id: 'campfire', name: 'Campfire', cost: { wood: 3, stone: 2 }, desc: 'Light + burns wisps nearby' },
  { key: '3', id: 'shelter', name: 'Shelter', cost: { wood: 5, stone: 1 }, desc: 'Slowly heals you nearby' },
  { key: '4', id: 'torch', name: 'Torch', cost: { wood: 1, glowcap: 1 }, desc: 'Portable light' },
];

export const ENEMIES = {
  wisp: { hp: 45, speed: 118, damage: 8, radius: 13, score: 10, color: '#b78cff' },
  thorn: { hp: 170, speed: 58, damage: 18, radius: 26, score: 30, color: '#7fae4a' },
};

// Night N spawns 4 + 2N wisps and (N - 1) thornbeasts, trickling in over the night.
export function nightComposition(night) {
  return { wisps: 4 + 2 * night, thorns: Math.max(0, night - 1) };
}

export const FOOD = {
  berry: { hunger: 18, hp: 0 },
  glowcap: { hunger: 25, hp: 6 },
};

export const LIGHT = {
  playerRadius: 120,
  torchRadius: 190,
  campfireRadius: 270,
  shelterRadius: 90,
};
