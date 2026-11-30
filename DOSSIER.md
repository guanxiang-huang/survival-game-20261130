# DOSSIER — FERNVALE

A complete, original single-player survival game that runs in a desktop
browser from static files, with no network request. Built for make.fun's
"Make the best survival game" bounty
(`best-survival-game-20261130-2200`).

## The game

FERNVALE is a top-down 2D survival game on a wild isle. Wren the castaway
wakes beside a pond on a procedurally grown island (seeded, so one seed
always grows the same isle): pines, rocks, berry bushes and flax tufts to
gather, Nightfang wolves that hunt after dark, and five nights to survive.
Each day lasts two real minutes — a long bright day, a short orange dusk,
then night — and dawn of day 6 is the victory.

## What makes it a survival game

- **A character on a world with day and night**: Wren in a rust-red cloak,
  axe in hand, on a 2600×1800 island with a pond, reeds, rain that comes
  and goes, and a day dial that slides a sun into a moon.
- **Health and hunger readouts**: both as bars with numbers, top left;
  hunger drains faster at night, an empty belly eats health, and standing
  in a campfire's warmth at night slowly mends scrapes.
- **A small inventory**: wood, stone, berries, fiber and cooked meals,
  with the keys that spend them printed on the slots.
- **Something gathered**: hold E beside a tree, rock, bush or flax tuft —
  a progress ring fills, the resource falls, and the pack gains its yield.
- **Something built**: a campfire (6 wood, 4 stone) whose light the
  Nightfangs will not enter, and a spike fence (5 wood, 2 fiber) that
  wolves chew through instead of walking through; berries cook into a
  hearty meal at the fire (3 berries, +45 hunger, +10 health).
- **A threat on screen**: Nightfang wolves spawn each night — one more
  each night — circle the firelight, lunge and bite; the axe drives them
  off, and dawn sends the pack back to the treeline.
- **Choices that spend one resource to save another**: wood and stone for
  a fire or a fence, berries eaten now or cooked into a meal later, and
  the risk of gathering far from camp as dusk falls.
- **Feel**: axe swings with knockback, floating pickup numbers, fire
  embers, screen-space firelight, rain, synthesized WebAudio sounds (no
  audio files), pause, rematch and mute.

## Controls

- WASD / arrows move; click somewhere to walk there.
- Hold E gather · Space or click attack (the axe follows the mouse) ·
  Q eat · 2 cook at a campfire · 3 build campfire · 4 build spike fence ·
  P pause · M mute · Enter or click to start and to play again.

## How it is built

- `game/index.html` + `game/src/`: plain ES modules, no library, no
  network. `config.js` holds every tuning number and colour;
  `random.js` is the seeded generator; `input.js` reads keys and mouse;
  `world.js` is the deterministic fixed-step simulation (gathering,
  crafting, hunger, day/night, wolf AI, firelight); `render.js` draws the
  island, the castaway, the wolves, the firelight and the HUD from the
  simulation state; `audio.js` synthesizes every sound with WebAudio;
  `shots.js` stages the screenshots with a deterministic autopilot;
  `main.js` runs the loop and the screens.
- The simulation is deterministic given a seed and an input script: the
  screenshots are real frames of real play, not composites.
- `main.ts` copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the kit's vendored `vendor/makefun-game.ts`.
- `serve.ts` serves `game/` locally for play-testing;
  `test/world.test.mjs` runs the simulation tests in Node, and
  `test/chrome.test.mjs` drives headless Chrome over CDP for the play
  test and the screenshots.

## Screenshots

Four real renders of the game's own code, under `screenshots/` (first by
name is the cover). Each is staged by opening the game with a query
(`shots.json` maps names to queries); the scene plays forward from a fresh
world with seed 1 and holds the frame:

- `1-night.jpg` — the first night: the campfire burning, a spike fence
  standing, two Nightfangs with glowing eyes circling the edge of the
  firelight, the castaway at the fire with the axe up (the cover).
- `2-day.jpg` — bright midday: Wren gathering a rock, the pack already
  holding wood, stone and fiber.
- `3-build.jpg` — dusk: fire lit, fence raised, a meal cooked, the light
  going orange over a camp ready for the night.
- `4-title.jpg` — the title screen with the controls.

## Verification

- `node test/world.test.mjs` — 38/38 simulation tests pass: determinism
  (same seed + same inputs = same world), gathering, building, cooking,
  eating, hunger and starvation, the day/night clock, wolf bites and axe
  kills, firelight keep-out, winning on the dawn of day 6, and all four
  screenshot scenes staged deterministically.
- `node test/chrome.test.mjs` — 18/18 headless Chrome checks pass:
  the game loads with zero console errors and zero page exceptions, Enter
  starts it, WASD walks, holding E by a tree gathers wood, pressing 3
  builds a campfire, pressing Q eats a berry, P pauses the clock, the
  canvas paints a varied frame, and zero network requests leave the local
  server (11 requests, all to 127.0.0.1).
- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes
  `out/dossier.json` with no refusal; two runs to two directories are byte
  for byte identical (sha256 of the file list
  `202354b2d0ce066921f22f2eb13e0e46e4a32d5f13cc97b89c2f30029a505dbe`).
- Screenshots are 1280×720 JPEG, each under 256 KiB (49,271–55,359 bytes);
  game/ holds 9 plain files, 73,730 bytes, no symlinks.

## Originality

Every name, character, creature, piece of art and sound in the game is
original work made for this entry. No commercial game's characters, art,
music or names are used.
