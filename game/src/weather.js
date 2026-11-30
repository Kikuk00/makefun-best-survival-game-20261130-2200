// Weather and the night sky's small life: rain that drums on the vale,
// cloud shadows drifting over the grass, and fireflies once it is dark.

import { CONFIG } from './config.js';
import { makeRng } from './random.js';

/** A fresh sky. */
export function createWeather(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  return {
    raining: false,
    rainTimer: 0,
    rainDrops: [],
    clouds: Array.from({ length: 7 }, () => ({
      x: rng() * CONFIG.worldWidth,
      y: rng() * CONFIG.worldHeight,
      rx: 180 + rng() * 160,
      ry: 70 + rng() * 60,
      speed: 8 + rng() * 10,
    })),
    fireflies: Array.from({ length: 40 }, () => ({
      x: rng() * CONFIG.worldWidth,
      y: rng() * CONFIG.worldHeight,
      phase: rng() * Math.PI * 2,
      speed: 0.4 + rng() * 0.8,
    })),
    nextRainIn: 20 + rng() * 40,
    willRainToday: rng() < CONFIG.rainChancePerDay,
  };
}

/** Rain comes and goes on its own schedule; drops fall where the camera looks. */
export function updateWeather(weather, isNight, camera, dt) {
  if (!weather.raining) {
    weather.nextRainIn -= dt;
    if (weather.nextRainIn <= 0 && weather.willRainToday) {
      weather.raining = true;
      weather.rainTimer = CONFIG.rainLengthSeconds;
    }
  } else {
    weather.rainTimer -= dt;
    if (weather.rainTimer <= 0) {
      weather.raining = false;
      weather.nextRainIn = 45 + Math.random() * 60;
      weather.willRainToday = Math.random() < CONFIG.rainChancePerDay;
    }
  }
  for (const cloud of weather.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x - cloud.rx > CONFIG.worldWidth) cloud.x = -cloud.rx;
  }
  if (weather.raining) {
    for (let i = 0; i < 6; i++) {
      weather.rainDrops.push({
        x: camera.x - camera.w / 2 + Math.random() * camera.w,
        y: camera.y - camera.h / 2 - 20,
        speed: 520 + Math.random() * 160,
      });
    }
  }
  for (const drop of weather.rainDrops) {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.18 * dt;
  }
  weather.rainDrops = weather.rainDrops.filter(
    (d) => d.y < camera.y + camera.h / 2 + 30,
  );
  if (isNight) {
    for (const fly of weather.fireflies) {
      fly.phase += dt * fly.speed;
      fly.x += Math.cos(fly.phase) * 12 * dt;
      fly.y += Math.sin(fly.phase * 1.3) * 10 * dt;
    }
  }
}
