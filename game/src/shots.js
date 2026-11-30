// Deterministic screenshot scenes, picked by ?shot=<name>&seed=<n>.
// Each one stages the game mid-play so a still frame reads as a complete
// survival game: vitals, pack, something gathered, something built, a threat.

import { CONFIG } from './config.js';
import { buildCampfire, buildPalisade } from './buildings.js';
import { createWolf } from './enemies.js';
import { toast } from './game.js';

/** Stage one scene on a fresh game and return it. */
export function applyShot(game, name) {
  const { player, inventory, settlement, world } = game;
  const cx = CONFIG.worldWidth / 2;
  const cy = CONFIG.worldHeight / 2;

  if (name === 'start') {
    game.mode = 'title';
    game.timeOfDay = 0.06;
    game.elapsed = 0.06 * CONFIG.dayLengthSeconds;
    game.camera.x = cx;
    game.camera.y = cy;
    return;
  }

  game.mode = 'playing';
  player.x = cx;
  player.y = cy;
  game.camera.x = cx;
  game.camera.y = cy;

  if (name === 'day') {
    // Mid-morning gathering: a half-chopped pine, a lit campfire, a wall,
    // and a pack already earning its keep.
    game.timeOfDay = 0.28;
    game.elapsed = 0.28 * CONFIG.dayLengthSeconds;
    inventory.wood = 8;
    inventory.stone = 5;
    inventory.berry = 6;
    inventory.fiber = 4;
    const tree = world.trees.find((t) => Math.hypot(t.x - cx, t.y - cy) < 320);
    if (tree) {
      tree.hitsLeft = 1;
      player.x = tree.x - 60;
      player.y = tree.y + 30;
      player.facing = Math.atan2(tree.y - player.y, tree.x - player.x);
    }
    buildCampfire(settlement, cx + 130, cy + 90);
    buildPalisade(settlement, cx + 60, cy - 140, 0.4);
    game.stats.gathered = 21;
    game.objective = 'Gather wood and stone before dark — click a tree or rock.';
    toast(game, 'Felled a pine — +3 wood.');
  } else if (name === 'night') {
    // Deep night: torch lit, campfire burning, three gloomhounds closing in.
    game.timeOfDay = 0.82;
    game.elapsed = (2 - 1) * CONFIG.dayLengthSeconds + 0.82 * CONFIG.dayLengthSeconds;
    game.day = 2;
    player.hasTorch = true;
    player.hasSpear = true;
    player.health = 72;
    player.hunger = 54;
    inventory.wood = 12;
    inventory.stone = 6;
    inventory.berry = 4;
    inventory.fiber = 3;
    buildCampfire(settlement, cx + 40, cy + 70);
    buildPalisade(settlement, cx - 190, cy - 40, 1.2);
    buildPalisade(settlement, cx + 200, cy - 60, 1.2);
    const spots = [
      [cx - 260, cy - 120],
      [cx + 280, cy + 40],
      [cx + 140, cy - 260],
    ];
    for (const [wx, wy] of spots) {
      const wolf = createWolf(wx, wy);
      wolf.state = 'hunt';
      game.wolves.push(wolf);
    }
    game.stats.gathered = 48;
    game.stats.wolvesSlain = 2;
    game.stats.firesBuilt = 2;
    game.stats.wallsBuilt = 2;
    game.objective = 'Night! Stay in the firelight — or fight with your spear.';
    toast(game, 'Night 2 falls — 4 gloomhounds come hunting.');
  } else if (name === 'build') {
    // Afternoon homestead: a ring of palisades around two campfires.
    game.timeOfDay = 0.45;
    game.elapsed = (3 - 1) * CONFIG.dayLengthSeconds + 0.45 * CONFIG.dayLengthSeconds;
    game.day = 3;
    player.hasTorch = true;
    player.hasSpear = true;
    inventory.wood = 18;
    inventory.stone = 11;
    inventory.berry = 9;
    inventory.fiber = 7;
    buildCampfire(settlement, cx - 60, cy + 40);
    buildCampfire(settlement, cx + 110, cy - 50);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      buildPalisade(settlement, cx + Math.cos(a) * 210, cy + Math.sin(a) * 210, a + Math.PI / 2);
    }
    game.stats.gathered = 86;
    game.stats.wolvesSlain = 5;
    game.stats.firesBuilt = 4;
    game.stats.wallsBuilt = 9;
    game.objective = 'Your camp holds. Gather more before the next night.';
    toast(game, 'Palisade raised — it blocks the wolves’ path.');
  } else {
    // Unknown shot name: plain daylight play.
    game.timeOfDay = 0.2;
    game.elapsed = 0.2 * CONFIG.dayLengthSeconds;
  }
}

/** The shot names the entry's screenshots use, in order. */
export const SHOT_NAMES = ['start', 'day', 'night', 'build'];
