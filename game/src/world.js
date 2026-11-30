// The vale itself: seeded placement of trees, rocks, berry bushes, fiber tufts,
// a pond and flower meadows. Nodes are plain objects; gathering mutates them.

import { CONFIG } from './config.js';
import { makeRng, randInt, randPick } from './random.js';

/** Build a fresh world for a seed. Every node carries its kind, position and state. */
export function generateWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    tufts: [],
    flowers: [],
    pond: { x: 0, y: 0, rx: 0, ry: 0 },
    grassBlades: [],
  };

  const margin = 120;
  const place = () => ({
    x: margin + rng() * (CONFIG.worldWidth - margin * 2),
    y: margin + rng() * (CONFIG.worldHeight - margin * 2),
  });

  // The pond sits off-centre, ringed by open ground so it reads clearly.
  world.pond = {
    x: CONFIG.worldWidth * 0.72,
    y: CONFIG.worldHeight * 0.3,
    rx: 210,
    ry: 130,
  };

  const farFromPond = (p, gap) => {
    const dx = (p.x - world.pond.x) / (world.pond.rx + gap);
    const dy = (p.y - world.pond.y) / (world.pond.ry + gap);
    return dx * dx + dy * dy > 1;
  };
  const farFromSpawn = (p) => {
    const dx = p.x - CONFIG.worldWidth / 2;
    const dy = p.y - CONFIG.worldHeight / 2;
    return dx * dx + dy * dy > 130 * 130;
  };

  const scatter = (count, make) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard++;
      const p = place();
      if (!farFromPond(p, 40) || !farFromSpawn(p)) continue;
      make(p);
      placed++;
    }
  };

  scatter(64, (p) => {
    world.trees.push({
      kind: randPick(rng, ['pine', 'pine', 'oak']),
      x: p.x,
      y: p.y,
      hitsLeft: CONFIG.treeHits,
      sway: rng() * Math.PI * 2,
      size: 0.85 + rng() * 0.4,
    });
  });
  scatter(34, (p) => {
    world.rocks.push({
      kind: 'rock',
      x: p.x,
      y: p.y,
      hitsLeft: CONFIG.rockHits,
      size: 0.8 + rng() * 0.5,
    });
  });
  scatter(26, (p) => {
    world.bushes.push({
      kind: 'bush',
      x: p.x,
      y: p.y,
      berriesLeft: 1,
      regrowIn: 0,
      size: 0.9 + rng() * 0.3,
    });
  });
  scatter(40, (p) => {
    world.tufts.push({ kind: 'tuft', x: p.x, y: p.y, taken: false });
  });
  scatter(90, (p) => {
    world.flowers.push({
      x: p.x,
      y: p.y,
      color: randPick(rng, ['#e8a2c0', '#f2d06b', '#c9a7f5', '#f5f5f5']),
      phase: rng() * Math.PI * 2,
    });
  });
  for (let i = 0; i < 900; i++) {
    const p = place();
    world.grassBlades.push({ x: p.x, y: p.y, lean: rng() * 0.6 - 0.3 });
  }

  // A few starter nodes near the spawn clearing so day one is never a long walk.
  const cx = CONFIG.worldWidth / 2;
  const cy = CONFIG.worldHeight / 2;
  world.trees.push({ kind: 'pine', x: cx - 190, y: cy - 120, hitsLeft: CONFIG.treeHits, sway: 1.2, size: 1 });
  world.trees.push({ kind: 'oak', x: cx + 210, y: cy - 90, hitsLeft: CONFIG.treeHits, sway: 2.4, size: 1.05 });
  world.rocks.push({ kind: 'rock', x: cx + 170, y: cy + 150, hitsLeft: CONFIG.rockHits, size: 1 });
  world.bushes.push({ kind: 'bush', x: cx - 150, y: cy + 170, berriesLeft: 1, regrowIn: 0, size: 1 });
  world.tufts.push({ kind: 'tuft', x: cx + 90, y: cy - 190, taken: false });
  world.tufts.push({ kind: 'tuft', x: cx - 90, y: cy + 210, taken: false });

  return world;
}

/** All gatherable nodes in one list, for range checks and drawing order. */
export function allNodes(world) {
  return [...world.trees, ...world.rocks, ...world.bushes, ...world.tufts];
}

/** True when (x, y) is inside the pond (impassable water). */
export function inPond(world, x, y) {
  const dx = (x - world.pond.x) / world.pond.rx;
  const dy = (y - world.pond.y) / world.pond.ry;
  return dx * dx + dy * dy < 1;
}

/** Berry bushes slowly regrow their fruit. */
export function updateWorld(world, dt) {
  for (const bush of world.bushes) {
    if (bush.berriesLeft === 0) {
      bush.regrowIn -= dt;
      if (bush.regrowIn <= 0) bush.berriesLeft = 1;
    }
  }
}
