// The pack: four resources, their counts, and the four things they build.
// Crafting is the loop's middle: gathering answers a danger only through craft.

import { CONFIG } from './config.js';

/** An empty pack. */
export function createInventory() {
  return { wood: 0, stone: 0, berry: 0, fiber: 0 };
}

/** The hotbar order the HUD draws. */
export const INVENTORY_SLOTS = [
  { key: 'wood', label: 'Wood', color: '#b07a45' },
  { key: 'stone', label: 'Stone', color: '#9aa3ad' },
  { key: 'berry', label: 'Berries', color: '#d94f6a' },
  { key: 'fiber', label: 'Fibre', color: '#d8c25a' },
];

/** True when the pack holds every item a recipe asks for. */
export function canCraft(inventory, recipeId) {
  const recipe = CONFIG.recipes[recipeId];
  if (!recipe) return false;
  return Object.entries(recipe.cost).every(([item, amount]) => inventory[item] >= amount);
}

/** Spend a recipe's cost. Callers check canCraft first. */
export function spendForCraft(inventory, recipeId) {
  const recipe = CONFIG.recipes[recipeId];
  for (const [item, amount] of Object.entries(recipe.cost)) inventory[item] -= amount;
}

/** Add gathered loot to the pack. */
export function addLoot(inventory, loot) {
  for (const [item, amount] of Object.entries(loot)) {
    if (inventory[item] !== undefined) inventory[item] += amount;
  }
}

/** Total resources gathered so far, for the end-of-run tally. */
export function totalGathered(inventory) {
  return inventory.wood + inventory.stone + inventory.berry + inventory.fiber;
}
