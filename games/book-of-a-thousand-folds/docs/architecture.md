# Architecture

## Stack
A web game in plain WebGL2 and ES modules: no engine, no dependencies and no build step. It runs from any static file server (`node tools/serve.mjs`) in desktop and mobile browsers. The game logic is pure modules, so it is unit-tested in Node; the full game is tested end to end in headless Chromium with Playwright.

## Modules
| Folder | What it does |
|---|---|
| `src/core/` | Maths, seeded random numbers and noise, input (keyboard with rebinding, mouse, gamepad, touch) |
| `src/render/` | `renderer.js`: one paper shader (fibre grain, crease lines, cut-edge darkening, printed patterns, translucency, pop-up animation, wind flutter, fog). `mesh.js`: paper geometry builder (folded boxes, faceted prisms, cut-outs, sheets). `paper-types.js`: the only materials in the game |
| `src/world/` | `layouts.js`: 27 layout types. `builder.js`: turns a page entry into terrain, water, props, colliders and entities. `props.js`: the paper prop kit. `catalogue.js`: the validator. `colours.js`: paper colours |
| `src/book/` | The physical book: covers, rounded spine, 500 individually built page edges (gilded when unlocked), chapter tabs and the ribbon bookmark |
| `src/player/` | `forms.js`: Pip's forms, all built from the same 48 paper panels. `morph.js`: unfold to a sheet, then refold. `controller.js`: movement for every fold, driven by fold abilities |
| `src/actors/` | Paper animals (forms and behaviours). NPC humans use `forms.human` with per-character looks |
| `src/game/` | `game.js`: modes, camera, interaction, rendering. `progress.js`: unlocks, collectibles, folds. `quests.js`, `dialogue.js` and `pageturn.js` (the page-turn director) |
| `src/save/` | Versioned saves with migration, export and import |
| `src/audio/` | Procedural paper sounds and a music-box sequencer per page (Web Audio); every cue has a caption |
| `src/ui/` | The paper HTML interface: HUD, dialogue, book map of all 500 pages, fold collection, settings, touch controls |
| `data/` | `catalogue-source.txt` (the brief's 500 pages, verbatim), `pages/chNN.json` (generated entries), `pages-handauthored.json`, `folds.json`, `dialogue.json`, `story.json`, `chapters.json`, `tracker.json` |
| `tools/` | `build-catalogue.mjs` (source and hand-authored data become the 500 entries, then validated), `tracker.mjs`, `serve.mjs` |

## Data flow
`catalogue-source.txt` and `pages-handauthored.json` go through `tools/build-catalogue.mjs` (expand and validate) to produce `data/pages/chNN.json`. At runtime, `buildWorld(entry)` produces the meshes, colliders and entities, `QuestRunner` and `Dialogue` run on top, and `Progress` records results in the save.

## How to extend
- **A new page design:** add or replace its entry in `data/pages-handauthored.json` (all fields plus a `build` block with placements), then run `node tools/build-catalogue.mjs`. The validator refuses missing fields, non-paper materials, unreachable pages or duplicate looks.
- **A new fold:** add it to `data/folds.json` with its abilities. If its abilities are already supported (speed, run, jump, gravity, glide, float, waterSpeed, climb), no code is needed except a form builder in `src/player/forms.js` that returns exactly `SHEET_PANELS` panels. The morph then works automatically. New ability kinds (flight, roll, hover, bridge, hook, wall-climb and so on) need a few lines in `controller.js`.
- **A new layout or landmark kit:** add a preset to `src/world/layouts.js` and a case in `buildKit` in `builder.js`.
- **Dialogue:** add lines for the NPC's `id` in `data/dialogue.json`. NPCs without lines get generated dialogue from their catalogue story.

## Phases
| Phase | Scope | Status |
|---|---|---|
| 1 | Design, story bible, architecture, fold registry (25 folds) | Done |
| 2 | 500-page catalogue as validated data, plus the tracker | Done (5 hand-authored, 495 seed-expanded drafts) |
| 3 | Engine core: renderer, paper shader, input, camera | Done |
| 4 | The giant book, plus the book map for all 500 pages | Done |
| 5 | Pip and transformations: Human, Crane, Boat, Frog | Done |
| 6 | Pages 1–5 built and populated | Done |
| 7 | Unlocking and persistent saving | Done |
| 8 | Page-turn cutscenes (calm and challenge) | Done |
| 9 | Settings, accessibility, touch, vertical-slice polish | Done; awaiting review |
| 10a | Pages 6–15: hand-authored builds; forms for Pinwheel, Swan; Windmill Hills wind, Sunflower Maze, Floating Leaf Lake | Next |
| 10b | Pages 16–30: Fish, Ball, Lantern, Fan, Bridge folds; Rabbit Burrows tunnels; Three Bridges puzzle | Planned |
| 10c | Pages 31–50: Airplane, Kite, Lily; Paper Train Station; first major turn (49); keeper Marginalia (50) | Planned |
| 11–19 | Chapters 2–10, one chapter per phase, each adding its folds, layout kits, keeper and boss | Planned |

Each batch: hand-author the entries and builds, add the folds' form builders and abilities, then extend the unit and browser tests. The tracker moves a page to Built, Populated or Tested only with evidence.
