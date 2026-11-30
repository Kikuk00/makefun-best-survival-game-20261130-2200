[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Kikuk00/makefun-best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Kikuk00/makefun-best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberfall Vale — a survival game

A complete, original HTML5 survival game. You are **Wren, a lone wanderer** in Emberfall Vale — a seeded valley of pines, boulders, emberberry bushes and one cold pond. Gather by day, keep the fire lit, and survive the night, when the **gloomhounds** come hunting.

## How to play

- **Move:** `W` `A` `S` `D` or arrow keys.
- **Gather / fight:** click (or hold) the mouse near a tree, rock, bush or tuft — or press `Space` to swing in the direction you face. Three chops fell a pine, three strikes crack a boulder, one pick takes the berries.
- **Eat:** `E` eats an emberberry (+26 hunger, +6 health).
- **Craft:** `1` Torch (1 wood + 1 fibre) · `2` Campfire (5 wood + 3 stone) · `3` Palisade (4 wood) · `4` Spear (2 wood + 1 stone).
- **Feed the fire:** `F` near a lit campfire spends 1 wood for a fresh burn.
- **Pause** `P`, **restart** `R`, **mute** `M`, **start** Enter / click.

**Surviving takes planning.** Hunger drains all day and starving hurts; berries regrow, but slowly. A campfire's light is the only thing gloomhounds will not cross — but fires burn out, so wood is never a resource you can forget. A torch buys a small circle of light to gather in, a palisade blocks a wolf's path, and a spear hits harder, reaches further, and sends a wounded hound fleeing. Every choice spends one resource to save another: wood for light, berries for health, daylight for safety.

A full day is 150 seconds. At dusk a pack spawns — three hounds, plus one more each day you survive. At dawn they melt away. Rain sometimes drums down, cloud shadows drift over the grass, and fireflies come out after dark.

## How to run

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — every file the game loads lives under `game/`, all art is drawn in code and all sound is synthesised with WebAudio.

Screenshots are deterministic scenes of the real game (`?shot=start|day|night|build&seed=7`, see `game/src/shots.js`).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts` (placed by the coordinator).

## Files

- `game/index.html` — the page: one canvas, one module script.
- `game/src/config.js` — every tunable number (day length, hunger, recipes, wolves).
- `game/src/random.js` — seeded RNG, so the vale is the same valley every load.
- `game/src/world.js` — the vale: trees, rocks, bushes, fibre tufts, pond, flowers.
- `game/src/player.js` — movement, health, hunger, eating, being hurt.
- `game/src/inventory.js` — the pack and the four crafting recipes.
- `game/src/buildings.js` — campfires, palisades, safe circles, feeding the fire.
- `game/src/enemies.js` — gloomhound AI: hunt, circle the firelight, bite, flee.
- `game/src/particles.js` — leaves, sparks, hit puffs, floating loot text.
- `game/src/weather.js` — rain, drifting cloud shadows, night fireflies.
- `game/src/audio.js` — synthesised WebAudio sounds (chop, pickup, howl, dawn).
- `game/src/input.js` — keyboard and mouse, both steering the same wanderer.
- `game/src/render.js` — the vale, the wanderer, the wolves and the night-darkness mask with holes of firelight.
- `game/src/hud.js` — health/hunger bars, day dial, pack hotbar, crafting list, toasts, title/pause/game-over screens.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/game.js` — the clock, day-night turn, gathering, crafting, combat, state machine.
- `game/src/main.js` — boot: `?seed=` and `?shot=` from the URL, then the loop.
