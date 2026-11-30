// What the player builds: campfires that hold the dark back, palisades that
// hold the wolves back, and the torch carried in hand. Fires burn down and
// must be fed, so wood is never a resource you can forget about.

import { CONFIG } from './config.js';
import { distance } from './random.js';

/** A fresh, empty settlement. */
export function createSettlement() {
  return { campfires: [], palisades: [] };
}

/** Light a campfire at (x, y). Returns the fire. */
export function buildCampfire(settlement, x, y) {
  const fire = { x, y, fuel: CONFIG.campfireFuelSeconds, lit: true, flicker: 0 };
  settlement.campfires.push(fire);
  return fire;
}

/** Raise a palisade wall at (x, y), facing the player's direction. */
export function buildPalisade(settlement, x, y, angle) {
  const wall = { x, y, angle, health: CONFIG.palisadeHealth, maxHealth: CONFIG.palisadeHealth };
  settlement.palisades.push(wall);
  return wall;
}

/** Fires burn down; a spent fire goes dark and cold. */
export function updateSettlement(settlement, dt) {
  for (const fire of settlement.campfires) {
    if (!fire.lit) continue;
    fire.fuel -= dt;
    fire.flicker = Math.random() * 0.12;
    if (fire.fuel <= 0) fire.lit = false;
  }
}

/** The nearest lit fire to (x, y), or null. */
export function nearestLitFire(settlement, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const fire of settlement.campfires) {
    if (!fire.lit) continue;
    const d = distance(x, y, fire.x, fire.y);
    if (d < bestD) {
      bestD = d;
      best = fire;
    }
  }
  return best;
}

/** True when (x, y) sits inside any lit fire's safe circle. */
export function insideSafeCircle(settlement, x, y) {
  for (const fire of settlement.campfires) {
    if (!fire.lit) continue;
    if (distance(x, y, fire.x, fire.y) < CONFIG.campfireSafeRadius) return true;
  }
  return false;
}

/** True when (x, y) is close enough to a lit fire to feel its warmth. */
export function nearLitFire(settlement, x, y) {
  const fire = nearestLitFire(settlement, x, y);
  return fire !== null && distance(x, y, fire.x, fire.y) < CONFIG.campfireLightRadius * 0.8;
}

/** Feed the nearest lit fire 1 wood for a fresh burn. Returns the fire fed, or null. */
export function feedFire(settlement, inventory, x, y) {
  const fire = nearestLitFire(settlement, x, y);
  if (!fire || distance(x, y, fire.x, fire.y) > 90 || inventory.wood < 1) return null;
  inventory.wood -= 1;
  fire.fuel = CONFIG.campfireFuelSeconds;
  return fire;
}

/** A palisade is a short wall segment; wolves bump into it instead of through it. */
export function palisadeBlocks(palisade, x, y) {
  const dx = x - palisade.x;
  const dy = y - palisade.y;
  const along = dx * Math.cos(palisade.angle) + dy * Math.sin(palisade.angle);
  const across = -dx * Math.sin(palisade.angle) + dy * Math.cos(palisade.angle);
  return Math.abs(along) < 42 && Math.abs(across) < 14;
}
