// The threat: gloomhounds. They only hunt after dark, circle the firelight,
// and will not step into a lit campfire's safe circle — unless the fire dies.

import { CONFIG } from './config.js';
import { angleTo, clamp, distance } from './random.js';
import { insideSafeCircle, palisadeBlocks } from './buildings.js';

/** A fresh wolf, spawned at the edge of the world. */
export function createWolf(x, y) {
  return {
    x,
    y,
    health: CONFIG.wolfHealth,
    maxHealth: CONFIG.wolfHealth,
    speed: CONFIG.wolfSpeed * (0.9 + Math.random() * 0.25),
    biteCooldown: 0,
    howlTimer: 1 + Math.random() * 2,
    state: 'hunt', // hunt | circle | flee
    circleAngle: Math.random() * Math.PI * 2,
    dead: false,
    hitFlash: 0,
  };
}

/** Spawn the night's pack around the player, just off screen. */
export function spawnNightPack(count, playerX, playerY) {
  const pack = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.8;
    const range = 620 + Math.random() * 160;
    pack.push(createWolf(
      clamp(playerX + Math.cos(angle) * range, 60, CONFIG.worldWidth - 60),
      clamp(playerY + Math.sin(angle) * range, 60, CONFIG.worldHeight - 60),
    ));
  }
  return pack;
}

/** One wolf's brain: approach, circle the firelight, bite, or flee a spear. */
export function updateWolf(wolf, player, settlement, dt) {
  if (wolf.dead) return;
  wolf.biteCooldown = Math.max(0, wolf.biteCooldown - dt);
  wolf.hitFlash = Math.max(0, wolf.hitFlash - dt);
  wolf.howlTimer -= dt;

  const d = distance(wolf.x, wolf.y, player.x, player.y);
  const playerSafe = insideSafeCircle(settlement, player.x, player.y);
  const wolfSafe = insideSafeCircle(settlement, wolf.x, wolf.y);

  // A lit fire holds wolves at its edge: they pace the circle instead of charging in.
  if (wolfSafe && wolf.state !== 'flee') {
    wolf.state = 'circle';
  } else if (!wolfSafe && wolf.state === 'circle' && d > CONFIG.campfireSafeRadius + 40) {
    wolf.state = 'hunt';
  }

  let moveAngle;
  if (wolf.state === 'flee') {
    moveAngle = angleTo(player.x, player.y, wolf.x, wolf.y);
    wolf.x += Math.cos(moveAngle) * wolf.speed * 1.15 * dt;
    wolf.y += Math.sin(moveAngle) * wolf.speed * 1.15 * dt;
    if (d > 700) wolf.dead = true; // fled into the dark, gone for the night
    return;
  }
  if (wolf.state === 'circle') {
    wolf.circleAngle += dt * 0.7;
    const tx = player.x + Math.cos(wolf.circleAngle) * (CONFIG.campfireSafeRadius + 26);
    const ty = player.y + Math.sin(wolf.circleAngle) * (CONFIG.campfireSafeRadius + 26);
    moveAngle = angleTo(wolf.x, wolf.y, tx, ty);
  } else {
    moveAngle = angleTo(wolf.x, wolf.y, player.x, player.y);
  }

  const step = wolf.speed * dt;
  const nx = wolf.x + Math.cos(moveAngle) * step;
  const ny = wolf.y + Math.sin(moveAngle) * step;
  // Palisades stop wolves cold.
  let blocked = false;
  for (const wall of settlement.palisades) {
    if (palisadeBlocks(wall, nx, ny)) { blocked = true; break; }
  }
  if (!blocked) {
    wolf.x = clamp(nx, 30, CONFIG.worldWidth - 30);
    wolf.y = clamp(ny, 30, CONFIG.worldHeight - 30);
  }

  // Bite when close, and only when the player is not safe behind firelight.
  if (d < 44 && wolf.biteCooldown <= 0 && player.alive && !playerSafe) {
    wolf.biteCooldown = CONFIG.wolfBiteCooldownSeconds;
    wolf.lastBite = true;
  } else {
    wolf.lastBite = false;
  }
}

/** A wolf takes a hit; a hard hit with a spear sends it fleeing. */
export function hurtWolf(wolf, damage, fromSpear) {
  wolf.health -= damage;
  wolf.hitFlash = 0.25;
  if (wolf.health <= 0) {
    wolf.dead = true;
    return 'slain';
  }
  if (fromSpear && wolf.health < wolf.maxHealth * 0.5) wolf.state = 'flee';
  return 'hurt';
}
