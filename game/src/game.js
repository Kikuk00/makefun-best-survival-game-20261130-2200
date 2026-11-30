// The game itself: the clock, the day-night turn, gathering, crafting,
// combat, and the state machine (title → playing → paused → game over).

import { CONFIG } from './config.js';
import { clamp, distance, angleTo } from './random.js';
import { generateWorld, updateWorld, inPond } from './world.js';
import { createPlayer, movePlayer, updatePlayerNeeds, hurtPlayer, eatBerry } from './player.js';
import { createInventory, canCraft, spendForCraft, addLoot } from './inventory.js';
import {
  createSettlement, buildCampfire, buildPalisade, updateSettlement,
  nearestLitFire, nearLitFire, feedFire,
} from './buildings.js';
import { spawnNightPack, updateWolf, hurtWolf } from './enemies.js';
import { createParticles, burst, floatText, fireSparks, updateParticles } from './particles.js';
import { createWeather, updateWeather } from './weather.js';
import { createInput, bindInput, pressed, moveVector, endFrameInput } from './input.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { drawWorld, isNightTime } from './render.js';
import { drawHud, drawTitle, drawPause, drawGameOver } from './hud.js';

/** A brand-new run. */
export function createGame(seed = 7) {
  const world = generateWorld(seed);
  const game = {
    seed,
    mode: 'title', // title | playing | paused | over
    world,
    player: createPlayer(),
    inventory: createInventory(),
    settlement: createSettlement(),
    wolves: [],
    particles: createParticles(),
    weather: createWeather(seed),
    input: createInput(),
    camera: { x: CONFIG.worldWidth / 2, y: CONFIG.worldHeight / 2, w: 1280, h: 720 },
    elapsed: CONFIG.startTimeOfDay * CONFIG.dayLengthSeconds,
    day: 1,
    timeOfDay: CONFIG.startTimeOfDay,
    nightAnnounced: false,
    dayAnnounced: true,
    toasts: [],
    stats: { gathered: 0, wolvesSlain: 0, firesBuilt: 0, wallsBuilt: 0 },
    score: 0,
    objective: 'Gather wood and stone before dark — click a tree or rock.',
    timeSeconds: 0,
    muted: false,
  };
  return game;
}

/** A short-lived message in the toast stack. */
export function toast(game, text) {
  game.toasts.push({ text, life: 4 });
  if (game.toasts.length > 6) game.toasts.shift();
}

/** The nearest gatherable node within reach of the player's hands. */
function nearestNodeInReach(game) {
  const { player, world } = game;
  let best = null;
  let bestD = CONFIG.gatherRange;
  const check = (node) => {
    if (node.taken || node.berriesLeft === 0) return;
    const d = distance(player.x, player.y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  };
  for (const t of world.trees) check(t);
  for (const r of world.rocks) check(r);
  for (const b of world.bushes) check(b);
  for (const t of world.tufts) check(t);
  return best;
}

/** The nearest wolf within weapon reach. */
function nearestWolfInReach(game) {
  const { player, wolves } = game;
  const reach = player.hasSpear ? CONFIG.spearRange : CONFIG.attackRange;
  let best = null;
  let bestD = reach;
  for (const wolf of wolves) {
    if (wolf.dead) continue;
    const d = distance(player.x, player.y, wolf.x, wolf.y);
    if (d < bestD) {
      bestD = d;
      best = wolf;
    }
  }
  return best;
}

/** One swing: hit a wolf first, otherwise work the nearest node. */
function swing(game) {
  const { player } = game;
  if (player.attackCooldown > 0 || player.gatherCooldown > 0) return;
  const wolf = nearestWolfInReach(game);
  if (wolf) {
    player.attackCooldown = CONFIG.attackCooldownSeconds;
    player.swingTimer = 0.3;
    player.swingKind = 'attack';
    const result = hurtWolf(wolf, player.hasSpear ? CONFIG.spearDamage : CONFIG.unarmedDamage, player.hasSpear);
    burst(game.particles, wolf.x, wolf.y, '#e8e4d8', 8, 120);
    if (result === 'slain') {
      game.stats.wolvesSlain += 1;
      addLoot(game.inventory, { fiber: CONFIG.wolfFiberDrop });
      game.stats.gathered += CONFIG.wolfFiberDrop;
      floatText(game.particles, wolf.x, wolf.y - 20, `+${CONFIG.wolfFiberDrop} Fibre`, '#d8c25a');
      toast(game, 'Gloomhound driven off — its hide strips are yours.');
      sfx.wolfDie();
    } else {
      sfx.wolfHit();
    }
    return;
  }
  const node = nearestNodeInReach(game);
  if (!node) return;
  player.gatherCooldown = CONFIG.gatherCooldownSeconds;
  player.swingTimer = 0.3;
  player.swingKind = node.kind === 'rock' ? 'mine' : node.kind === 'bush' || node.kind === 'tuft' ? 'pick' : 'chop';
  player.facing = angleTo(player.x, player.y, node.x, node.y);
  gatherHit(game, node);
}

/** One hit on a node: chips fly, the node weakens, and a depleted node pays out. */
function gatherHit(game, node) {
  const { player, world } = game;
  if (node.kind === 'tree') {
    sfx.chop();
    burst(game.particles, node.x, node.y - 10, '#b07a45', 6);
    node.hitsLeft -= 1;
    if (node.hitsLeft <= 0) {
      world.trees = world.trees.filter((t) => t !== node);
      addLoot(game.inventory, { wood: CONFIG.treeWoodYield });
      game.stats.gathered += CONFIG.treeWoodYield;
      floatText(game.particles, node.x, node.y - 30, `+${CONFIG.treeWoodYield} Wood`, '#e8b07a');
      toast(game, `Felled a pine — +${CONFIG.treeWoodYield} wood.`);
      sfx.pickup();
    }
  } else if (node.kind === 'rock') {
    sfx.mine();
    burst(game.particles, node.x, node.y - 6, '#c9ced6', 6);
    node.hitsLeft -= 1;
    if (node.hitsLeft <= 0) {
      world.rocks = world.rocks.filter((r) => r !== node);
      addLoot(game.inventory, { stone: CONFIG.rockStoneYield });
      game.stats.gathered += CONFIG.rockStoneYield;
      floatText(game.particles, node.x, node.y - 30, `+${CONFIG.rockStoneYield} Stone`, '#dfe5ea');
      toast(game, `Cracked a boulder — +${CONFIG.rockStoneYield} stone.`);
      sfx.pickup();
    }
  } else if (node.kind === 'bush') {
    sfx.pickup();
    burst(game.particles, node.x, node.y - 8, '#d94f6a', 8);
    node.berriesLeft = 0;
    node.regrowIn = CONFIG.bushRegrowSeconds;
    addLoot(game.inventory, { berry: CONFIG.bushBerryYield });
    game.stats.gathered += CONFIG.bushBerryYield;
    floatText(game.particles, node.x, node.y - 30, `+${CONFIG.bushBerryYield} Berries`, '#f2a0b0');
    toast(game, `Picked ${CONFIG.bushBerryYield} emberberries — they regrow.`);
  } else if (node.kind === 'tuft') {
    sfx.pickup();
    burst(game.particles, node.x, node.y - 8, '#d8c25a', 8);
    node.taken = true;
    world.tufts = world.tufts.filter((t) => t !== node);
    addLoot(game.inventory, { fiber: CONFIG.tuftFiberYield });
    game.stats.gathered += CONFIG.tuftFiberYield;
    floatText(game.particles, node.x, node.y - 30, `+${CONFIG.tuftFiberYield} Fibre`, '#e8d98a');
  }
}

/** Try to craft recipe `id`; reports what happened in a toast. */
function tryCraft(game, id) {
  const { player, inventory, settlement } = game;
  const recipe = CONFIG.recipes[id];
  if (!recipe) return;
  if (id === 'torch' && player.hasTorch) {
    toast(game, 'Your torch is already lit.');
    sfx.error();
    return;
  }
  if (id === 'spear' && player.hasSpear) {
    toast(game, 'You already carry a spear.');
    sfx.error();
    return;
  }
  if (!canCraft(inventory, id)) {
    const cost = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    toast(game, `Need ${cost} to craft a ${recipe.name}.`);
    sfx.error();
    return;
  }
  spendForCraft(inventory, id);
  if (id === 'torch') {
    player.hasTorch = true;
    toast(game, 'Torch lit — its small light pushes the dark back a little.');
  } else if (id === 'campfire') {
    const fx = player.x + Math.cos(player.facing) * 56;
    const fy = player.y + Math.sin(player.facing) * 56;
    buildCampfire(settlement, clamp(fx, 60, CONFIG.worldWidth - 60), clamp(fy, 60, CONFIG.worldHeight - 60));
    game.stats.firesBuilt += 1;
    toast(game, 'Campfire built — wolves will not cross its light. Feed it with F.');
  } else if (id === 'palisade') {
    const wx = player.x + Math.cos(player.facing) * 52;
    const wy = player.y + Math.sin(player.facing) * 52;
    buildPalisade(settlement, clamp(wx, 60, CONFIG.worldWidth - 60), clamp(wy, 60, CONFIG.worldHeight - 60), player.facing + Math.PI / 2);
    game.stats.wallsBuilt += 1;
    toast(game, 'Palisade raised — it blocks the wolves’ path.');
  } else if (id === 'spear') {
    player.hasSpear = true;
    toast(game, 'Spear crafted — longer reach, harder hits, and wolves flee it.');
  }
  sfx.craft();
  burst(game.particles, player.x, player.y - 10, '#ffd23e', 10, 80);
  if (id === 'campfire' || id === 'palisade') sfx.build();
}

/** Advance the clock; dusk spawns the pack, dawn sends it home. */
function updateClock(game, dt) {
  const before = game.timeOfDay;
  game.elapsed += dt;
  game.day = Math.floor(game.elapsed / CONFIG.dayLengthSeconds) + 1;
  game.timeOfDay = (game.elapsed % CONFIG.dayLengthSeconds) / CONFIG.dayLengthSeconds;
  const night = isNightTime(game.timeOfDay);
  const wasNight = isNightTime(before);
  if (night && !wasNight) {
    const count = CONFIG.wolfSpawnPerNight + (game.day - 1);
    game.wolves.push(...spawnNightPack(count, game.player.x, game.player.y));
    toast(game, `Night ${game.day} falls — ${count} gloomhounds come hunting.`);
    sfx.howl();
    sfx.dusk();
    game.objective = 'Night! Stay in the firelight — or fight with your spear.';
  }
  if (!night && wasNight) {
    for (const wolf of game.wolves) if (!wolf.dead) wolf.state = 'flee';
    toast(game, `Dawn breaks on day ${game.day}. The hounds melt away.`);
    sfx.dawn();
    game.objective = 'Gather wood and stone before dark — click a tree or rock.';
  }
}

/** Handle one frame of input while playing. */
function handlePlayingInput(game) {
  const { input, player } = game;
  const mv = moveVector(input);
  movePlayer(player, game.world, mv.x, mv.y, game.lastDt);
  if (input.actionPressed || input.actionHeld) {
    // Face the mouse before swinging, so clicks steer the axe.
    const rect = game.canvas.getBoundingClientRect();
    const mx = input.mouseX - rect.left;
    const my = input.mouseY - rect.top;
    const wx = game.camera.x - game.camera.w / 2 + mx;
    const wy = game.camera.y - game.camera.h / 2 + my;
    if (distance(player.x, player.y, wx, wy) > 24) {
      player.facing = angleTo(player.x, player.y, wx, wy);
    }
    swing(game);
  }
  if (pressed(input, 'Space')) swing(game);
  if (pressed(input, 'KeyE')) {
    if (eatBerry(player, game.inventory)) {
      sfx.eat();
      floatText(game.particles, player.x, player.y - 30, 'Ate a berry', '#f2a0b0');
    } else {
      toast(game, 'No berries — or already full.');
      sfx.error();
    }
  }
  if (pressed(input, 'KeyF')) {
    const fed = feedFire(game.settlement, game.inventory, player.x, player.y);
    if (fed) {
      toast(game, 'Fed the fire — it burns bright again.');
      sfx.build();
    } else {
      toast(game, 'Stand by a lit fire with wood in your pack to feed it.');
      sfx.error();
    }
  }
  for (const [id, recipe] of Object.entries(CONFIG.recipes)) {
    if (pressed(input, `Digit${recipe.key}`)) tryCraft(game, id);
  }
  if (pressed(input, 'KeyM')) {
    game.muted = toggleMute();
    toast(game, game.muted ? 'Sound muted.' : 'Sound on.');
  }
  if (pressed(input, 'KeyP')) game.mode = 'paused';
}

/** One update step while the game is being played. */
export function updateGame(game, dt) {
  game.lastDt = dt;
  game.timeSeconds += dt;
  updateClock(game, dt);
  updateWorld(game.world, dt);
  updateSettlement(game.settlement, dt);
  updateWeather(game.weather, isNightTime(game.timeOfDay), game.camera, dt);
  updateParticles(game.particles, dt);
  for (const toastItem of game.toasts) toastItem.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  handlePlayingInput(game);
  updatePlayerNeeds(game.player, nearLitFire(game.settlement, game.player.x, game.player.y), dt);

  for (const fire of game.settlement.campfires) {
    if (fire.lit) fireSparks(game.particles, fire.x, fire.y, dt);
  }

  for (const wolf of game.wolves) {
    updateWolf(wolf, game.player, game.settlement, dt);
    if (wolf.lastBite && game.player.alive) {
      const died = hurtPlayer(game.player, CONFIG.wolfDamage);
      burst(game.particles, game.player.x, game.player.y, '#c94f4f', 10, 130);
      sfx.hurt();
      toast(game, 'A gloomhound bit you!');
      if (died) endRun(game);
    }
  }
  game.wolves = game.wolves.filter((w) => !w.dead || w.state === 'flee');

  if (!game.player.alive) endRun(game);

  // Camera follows the wanderer, clamped to the vale.
  const cam = game.camera;
  const tx = clamp(game.player.x, cam.w / 2, CONFIG.worldWidth - cam.w / 2);
  const ty = clamp(game.player.y, cam.h / 2, CONFIG.worldHeight - cam.h / 2);
  cam.x += (tx - cam.x) * Math.min(1, CONFIG.cameraLerp * dt);
  cam.y += (ty - cam.y) * Math.min(1, CONFIG.cameraLerp * dt);
}

/** The run is over: tally the score. */
function endRun(game) {
  game.mode = 'over';
  game.score = (game.day - 1) * 100 + game.stats.wolvesSlain * 25 + game.stats.gathered;
  sfx.gameOver();
}

/** One frame: update, then draw everything for the current mode. */
export function frame(game, ctx, dt) {
  const input = game.input;
  if (game.mode === 'title') {
    if (pressed(input, 'Enter') || input.actionPressed) {
      game.mode = 'playing';
      ensureAudio();
      toast(game, 'Day 1 — gather before dark. The hounds come at night.');
    }
  } else if (game.mode === 'playing') {
    updateGame(game, dt);
  } else if (game.mode === 'paused') {
    if (pressed(input, 'KeyP') || pressed(input, 'Enter')) game.mode = 'playing';
  }
  if (pressed(input, 'KeyR') && game.mode !== 'title') {
    const fresh = createGame(game.seed);
    Object.assign(game, fresh);
    game.input = input;
    game.canvas = fresh.canvas;
    game.mode = 'playing';
    toast(game, 'A new wanderer enters the vale.');
  }

  const w = game.camera.w;
  const h = game.camera.h;
  ctx.clearRect(0, 0, w, h);
  if (game.mode === 'title') {
    // The title shows the vale at dawn behind the text.
    drawWorld(ctx, game, game.camera, game.timeSeconds);
    drawTitle(ctx, w, h);
  } else {
    drawWorld(ctx, game, game.camera, game.timeSeconds);
    if (game.mode !== 'over') drawHud(ctx, game, w, h);
    if (game.mode === 'paused') drawPause(ctx, w, h);
    if (game.mode === 'over') drawGameOver(ctx, game, w, h);
  }
  endFrameInput(input);
}

/** Wire a canvas into a game and return the loop handle. */
export function startGame(game, canvas) {
  game.canvas = canvas;
  bindInput(game.input, canvas);
  const ctx = canvas.getContext('2d');
  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    game.camera.w = window.innerWidth;
    game.camera.h = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);
  let last = performance.now();
  let frames = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame(game, ctx, dt);
    frames += 1;
    if (frames === 3) window.__emberfallReady = true;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return { resize };
}
