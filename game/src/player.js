// The wanderer: movement, health, hunger and what the hands are doing.

import { CONFIG } from './config.js';
import { clamp } from './random.js';
import { inPond } from './world.js';

/** A fresh player standing in the spawn clearing. */
export function createPlayer() {
  return {
    x: CONFIG.worldWidth / 2,
    y: CONFIG.worldHeight / 2,
    facing: 0, // radians; -PI/2 is up
    moving: false,
    health: CONFIG.playerMaxHealth,
    hunger: CONFIG.playerMaxHunger,
    gatherCooldown: 0,
    attackCooldown: 0,
    swingTimer: 0, // counts down while the gather/attack animation plays
    swingKind: 'chop',
    hasTorch: false,
    hasSpear: false,
    hurtFlash: 0,
    alive: true,
  };
}

/** Move the player with a normalised input vector; blocked by pond water and the edge. */
export function movePlayer(player, world, dx, dy, dt) {
  if (!player.alive) return;
  const len = Math.hypot(dx, dy);
  player.moving = len > 0.01;
  if (!player.moving) return;
  const nx = dx / len;
  const ny = dy / len;
  player.facing = Math.atan2(ny, nx);
  const step = CONFIG.playerSpeed * dt;
  const tryX = player.x + nx * step;
  const tryY = player.y + ny * step;
  if (!inPond(world, tryX, player.y)) player.x = tryX;
  if (!inPond(world, player.x, tryY)) player.y = tryY;
  player.x = clamp(player.x, 30, CONFIG.worldWidth - 30);
  player.y = clamp(player.y, 30, CONFIG.worldHeight - 30);
}

/** Hunger drains; starving hurts; standing by a lit fire slowly mends. */
export function updatePlayerNeeds(player, nearFire, dt) {
  if (!player.alive) return;
  player.hunger = clamp(player.hunger - CONFIG.hungerDrainPerSecond * dt, 0, CONFIG.playerMaxHunger);
  if (player.hunger <= 0) {
    player.health -= CONFIG.starvingDamagePerSecond * dt;
  } else if (nearFire && player.health < CONFIG.playerMaxHealth) {
    player.health = clamp(player.health + CONFIG.healNearFirePerSecond * dt, 0, CONFIG.playerMaxHealth);
  }
  if (player.health <= 0) {
    player.health = 0;
    player.alive = false;
  }
  player.gatherCooldown = Math.max(0, player.gatherCooldown - dt);
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
}

/** Take a hit: returns true when the blow kills. */
export function hurtPlayer(player, damage) {
  if (!player.alive) return false;
  player.health = clamp(player.health - damage, 0, CONFIG.playerMaxHealth);
  player.hurtFlash = 0.35;
  if (player.health <= 0) player.alive = false;
  return !player.alive;
}

/** Eat one berry from the pack. Returns true when a berry was eaten. */
export function eatBerry(player, inventory) {
  if (!player.alive || inventory.berry < 1) return false;
  if (player.hunger >= CONFIG.playerMaxHunger && player.health >= CONFIG.playerMaxHealth) return false;
  inventory.berry -= 1;
  player.hunger = clamp(player.hunger + CONFIG.berryHunger, 0, CONFIG.playerMaxHunger);
  player.health = clamp(player.health + CONFIG.berryHeal, 0, CONFIG.playerMaxHealth);
  return true;
}
