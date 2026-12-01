# Glowcap Hollow

[![best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/busetdah6464/glowcap-hollow/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/busetdah6464/glowcap-hollow/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

**Glowcap Hollow** — survive 5 nights in a bioluminescent mushroom forest.
A complete 2D top-down survival game that runs offline in a desktop browser
from static files. No libraries, no network requests, all art drawn on canvas
and all sound synthesized with WebAudio.

## How to play

- **WASD / arrows** — move
- **Mouse + click (hold)** — aim and swing your axe
- **E** — gather (chop trees for wood, mine rocks for stone, pick glowcaps and berries)
- **1–4** — craft: Axe (2 wood + 1 stone), Campfire (3 wood + 2 stone),
  Shelter (5 wood + 1 stone), Torch (1 wood + 1 glowcap)
- **Q** — eat a berry, **F** — eat a glowcap (hunger drains over time; at 0
  hunger your health drains)
- **M** — mute, **R** — restart

Each day lasts 120 seconds (75 s of daylight, 45 s of night). At night,
spore wisps swarm in from the dark and thornbeasts join them from night 2 —
the waves grow every night. A campfire's light burns wisps that come close;
a shelter slowly heals you while you stand near it. Survive night 5 and the
dawn is yours.

## Run it locally

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open http://localhost:8080 and click to start. Staged screenshots are
rendered by the game itself: `?shot=day`, `?shot=craft`, `?shot=night`,
`?shot=dawn`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`.

## Files

- `game/index.html` — the page (1280×720 canvas)
- `game/src/config.js` — all tunable numbers
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — simulation: forest, day/night, gathering, crafting,
  enemies, combat, hunger
- `game/src/input.js` — keyboard + mouse
- `game/src/render.js` — all drawing, night lighting, HUD
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — staged screenshot scenes (autopilot + pinned state)
- `game/src/main.js` — game loop, screens, `?shot=` mode
- `main.ts` — the hand-in program
- `serve.ts` — local static server
