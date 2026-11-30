// Emberfall Vale — every tunable number in one place.
// A top-down 2D survival game: gather by day, keep the fire lit by night.

export const CONFIG = {
  // World
  worldWidth: 2600,
  worldHeight: 1900,
  tileSize: 64,

  // Time: one full day is 150 seconds of play.
  dayLengthSeconds: 150,
  dayFraction: 0.62, // share of the day that is daylight
  startTimeOfDay: 0.08, // just after dawn on day 1

  // Player
  playerSpeed: 210,
  playerRadius: 16,
  playerMaxHealth: 100,
  playerMaxHunger: 100,
  hungerDrainPerSecond: 0.55, // ~3 minutes from full to empty
  starvingDamagePerSecond: 2.5,
  healNearFirePerSecond: 1.5,
  berryHunger: 26,
  berryHeal: 6,

  // Gathering: hits needed, and what each node yields.
  treeHits: 3,
  treeWoodYield: 3,
  rockHits: 3,
  rockStoneYield: 3,
  bushBerryYield: 4,
  bushRegrowSeconds: 45,
  tuftFiberYield: 2,
  gatherRange: 78,
  gatherCooldownSeconds: 0.34,

  // Crafting recipes: [resource, amount] pairs.
  recipes: {
    torch: { name: 'Torch', cost: { wood: 1, fiber: 1 }, key: '1' },
    campfire: { name: 'Campfire', cost: { wood: 5, stone: 3 }, key: '2' },
    palisade: { name: 'Palisade', cost: { wood: 4 }, key: '3' },
    spear: { name: 'Spear', cost: { wood: 2, stone: 1 }, key: '4' },
  },
  torchLightRadius: 150,
  campfireLightRadius: 260,
  campfireSafeRadius: 200, // wolves will not enter this circle
  campfireFuelSeconds: 240, // a fire burns out unless fed 1 wood (press F near it)
  palisadeHealth: 60,

  // Combat
  unarmedDamage: 9,
  spearDamage: 22,
  attackRange: 64,
  spearRange: 92,
  attackCooldownSeconds: 0.42,
  wolfHealth: 34,
  wolfSpeed: 132,
  wolfDamage: 11,
  wolfBiteCooldownSeconds: 1.1,
  wolfSpawnPerNight: 3, // plus one per day survived
  wolfFiberDrop: 2,

  // Weather
  rainChancePerDay: 0.35,
  rainLengthSeconds: 25,

  // Camera
  cameraLerp: 6,
};
