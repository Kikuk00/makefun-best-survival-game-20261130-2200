// Boot: read ?seed= and ?shot= from the URL, build the game, start the loop.
// No network, no libraries — just this module and its siblings under src/.

import { createGame, startGame } from './game.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const shot = params.get('shot');

const game = createGame(seed);
if (shot) applyShot(game, shot);

const canvas = document.getElementById('game');
startGame(game, canvas);

// Expose the game for play-testing from the console; harmless in play.
window.__emberfall = game;
