# FERNVALE — Survive Five Nights

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/guanxiang-huang/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/guanxiang-huang/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

FERNVALE is a complete, original 2D survival game for make.fun's "Make the best survival game" bounty (`best-survival-game-20261130-2200`). Wren the castaway wakes on a wild isle: gather wood, stone, berries and fiber by day, build a campfire and spike fences before nightfall, cook hearty meals — and when the Nightfangs hunt after dark, hold the firelight. Survive five nights and the isle is yours.

## Run it

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests: the game is plain static files, and its sounds are synthesized live with WebAudio.

## How to play

- **Move:** WASD or arrow keys; or click somewhere to walk there.
- **Gather:** hold **E** beside a tree, rock, berry bush or flax tuft.
- **Attack:** **Space** or click — the axe swings toward where you face (or click).
- **Eat:** **Q** (or **1**) — a cooked meal first, then a berry.
- **Cook:** **2** (or **C**) beside a campfire — 3 berries become a meal (+45 hunger, +10 health).
- **Build campfire:** **3** (or **F**) — 6 wood, 4 stone. Its light keeps Nightfangs back and slowly mends you at night.
- **Build spike fence:** **4** (or **B**) — 5 wood, 2 fiber. Wolves chew through it instead of walking through.
- **Pause:** P · **Mute:** M · **Restart:** Enter on the end screens.

One day lasts two real minutes: a long bright day, a short orange dusk, then night, when one more Nightfang joins the hunt each night. Hunger drains faster at night; an empty belly eats your health. Survive to the dawn of day 6 to win.

## How it is built

- `game/index.html` + `game/src/`: plain ES modules, no library, no network. `config.js` holds every tuning number and colour; `random.js` is the seeded generator; `input.js` reads keys and mouse; `world.js` is the deterministic fixed-step simulation (gathering, crafting, hunger, day/night, wolf AI, firelight); `render.js` draws the island, the castaway, the wolves and the HUD from the simulation state; `audio.js` synthesizes every sound with WebAudio; `shots.js` stages the screenshots with a deterministic autopilot; `main.js` runs the loop and the screens.
- The simulation is deterministic given a seed and an input script: the screenshots are real frames of real play, not composites.
- `main.ts` copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's vendored `vendor/makefun-game.ts`.
- `serve.ts` serves `game/` locally for play-testing; `test/world.test.mjs` runs the simulation tests in Node.

## Screenshots

Four real renders of the game's own code, under `screenshots/` (first by name is the cover). Each is staged by opening the game with a query (`shots.json` maps names to queries); the scene plays forward from a fresh world with seed 1 and holds the frame:

- `1-night.jpg` — the first night: the campfire burning, a spike fence standing, two Nightfangs circling the edge of the firelight (the cover).
- `2-day.jpg` — bright midday: Wren chopping a pine, the pack already holding wood.
- `3-build.jpg` — dusk: fire lit, fence raised, a meal cooked, the light going orange over a camp ready for the night.
- `4-title.jpg` — the title screen with the controls.

## Originality

Every name, character, creature, piece of art and sound in the game is original work made for this entry. No commercial game's characters, art, music or names are used.
