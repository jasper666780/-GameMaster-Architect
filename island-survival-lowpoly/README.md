# 荒岛求生 · Island Survival — Low-Poly 3D Remake

A complete remake of the *荒岛求生* (Island Survival) prototype as a polished,
fully playable low-poly 3D survival game for **desktop browsers and iPad Safari**.

**Play:** open `dist/index.html` (or `dist/荒岛求生_低多边形重制版.html`, the same file).
It is one self-contained HTML file. It needs no network, CDN, server or install,
and it works offline from a file, on a web host, or on an iPad.

The original project is kept untouched in `../original_project/` (SHA-256 checksums in
`../original_project/SHA256SUMS.txt`). For what was wrong with it, see
[docs/ORIGINAL_ANALYSIS.md](docs/ORIGINAL_ANALYSIS.md).

![Title](docs/screenshots/01_title.png)

| | |
|---|---|
| ![Wake up](docs/screenshots/02_wake_up.png) | ![Spawn](docs/screenshots/03_spawn.png) |
| ![Chopping](docs/screenshots/04_chopping.png) | ![Inside the house at night](docs/screenshots/12_night_house.png) |
| ![Rabbit found a carrot](docs/screenshots/14_rabbit_found_carrot.png) | ![iPad](docs/screenshots/ipad_02_hud.png) |

## Controls

| Action | Desktop | iPad (touch) |
|---|---|---|
| Move | `W A S D` / arrow keys | Drag on the left part of the screen (floating joystick) |
| Run | hold `Shift` | Push the joystick all the way |
| Look around | Drag with the mouse | Drag on the right part of the screen |
| Zoom | Mouse wheel | Pinch |
| Jump | `Space` | ⬆ button (bottom right) |
| Main action (chop, dig, pick up, attack, tame…) | `E` | The big action button |
| Other actions | `F`, `G`, `R` | The smaller action buttons |
| Walk to something and use it | Left-click it | Tap it |
| Eat / equip | `1`–`0` or click a hotbar slot | Tap a hotbar slot |
| Item details / drop | Right-click a slot, or `B` | Long-press a slot |
| Craft · Backpack · Map · Menu | `C` · `B` · `M` · `Esc` | Buttons at the top right (tap the minimap for the map) |

## What's in the game

- **Opening:** the explorer wakes up lying on the beach, sits up, gets up and turns to face the island.
- **A hand-shaped procedural island:** beaches, palm groves, jungle, a volcanic mountain, a hill, three islets,
  a shipwreck, barrels, crates and a treasure chest, coral reefs and wind-swayed grass and flowers.
- **Ocean:** animated waves, shoreline foam, depth-based turquoise-to-deep-blue colour, fresnel sky
  reflection and sun glitter. **High** quality adds real-time planar reflections.
- **Day and night:** one in-game hour is 20 s, so a full day lasts 8 minutes. The sky has a sun, a moon,
  stars and clouds that turn sunset-coloured. Shadows are dynamic.
- **Survival:** hearts, hunger, a 10-slot backpack, gathering, crafting, campfires, a house you can upgrade
  five times, cooking, sleeping, death and respawn.
- **Animals:** wolves and boars hunt at night. Goats fight back if you hit them. Dogs can be tamed and
  defend you. Rabbits can be tamed and sniff out carrots for you.
- **Tutorial goals** guide a new player from chopping the first palm to taming a pet.
- **Interface:** HUD, minimap, island map, craft and backpack panels, pause, settings, help and a death
  screen. It is bilingual (中文 / English) and adapts to iPad safe areas.
- **Camera:** third-person orbit camera that never clips through terrain or the house. Trees and bushes
  between the camera and the explorer fade away, so the character is always visible.
- **Robustness:** if the browser drops the WebGL context (iPad Safari can under memory pressure), the game saves
  immediately and recovers, or offers a one-tap reload that continues from the save.
- **Synthesised audio:** footsteps for each surface, tool sounds, animal calls, surf, wind, birds,
  crickets, a crackling fire, and gentle generative music that changes at night. No audio files are used.
- **Save and load:** the game autosaves every 60 s, when you sleep and when you leave the page. You can
  also save manually from the menu. **Continue** appears on the title screen.
- **Settings:** language, master/music/effects/ambience volume, camera sensitivity, invert Y,
  graphics quality (low/medium/high), FPS counter and fullscreen.
  The game also adjusts its resolution automatically to keep the frame rate smooth on slower devices.

## Rules (from the original design document, 156 confirmed settings)

| Rule | Implementation |
|---|---|
| Start: small backpack + axe, 3 hearts, hunger 10, no thirst | ✔ |
| Backpack: 10 slots, one item type per slot, max 20 per slot | ✔ `src/game/inventory.js` |
| Hunger −1 per 120 steps; at 0 hunger −0.25 hearts every 2 s | Changed to **400 steps** (1 step = 0.75 m walked), see below. Starvation as designed |
| Coconut +0.5 hunger and some health · raw meat −0.5 hearts · cooked meat +1.5 hunger | ✔ |
| Palm: chopping drops wood + 1 coconut; drops must be clicked or tapped to pick up | ✔ 4 axe hits; palms regrow |
| Axe: 3 stone + 2 wood, durability 100 (−1 per tree hit or animal hit) | ✔ |
| Stones on the beach, and dug from stone piles with a shovel (2 stone + 1 wood, durability 100): 2 stones per dig, endless, can give iron | ✔ 18 % iron chance, guaranteed after 7 digs without iron |
| Sword: 2 iron + 1 wood, durability 200, 1 heart of damage to a wolf | ✔ |
| Campfire: 5 wood; +10 s per wood; max 20 wood (200 s); scares dangerous animals; cooks raw meat instantly | ✔ |
| House: 10 stone + 3 iron + 10 wood; stone walls and wooden roof; safe inside; levels 1–5; upgrade = 5 stone + 5 wood + 1 iron, +0.5 max hearts each (5 hearts at level 5) | ✔ each level also changes how the house looks |
| Wolf: at night, bites 0.5 hearts, afraid of fire near the player, 1 heart, axe does 0.5, drops raw meat | ✔ |
| Boar: like a wolf, with 2 hearts | ✔ |
| Death: respawn on the beach, items kept, health back to full | ✔ |
| Dog: by day; 3 cooked meat tame it; follows you (also into the house); 2 hearts; bites wolves for 0.25; wolves bite it for 0.1; no regeneration; cooked meat heals it 1; attacks wolves automatically | ✔ |
| Goat: day and night, fights back, 2 hearts, drops raw meat, axe or sword do 0.5 | ✔ |
| Rabbit: friendly, flees, only by day, not fast, random white/grey/brown, 10 at the start, respawns after 30 s | ✔ |
| 30 carrots that respawn 30 s after being picked; 3 carrots tame a rabbit; only one tame rabbit at a time | ✔ |
| Tame rabbit: follows behind you; "Find carrots" button within 5 m searches 50 m; it stops beside the carrot with a carrot icon (shown within 20 m, then kept until the carrot is picked); then keeps searching; follows you if none are left; "Stop searching" makes it run back; it does not search again by itself after a respawn | ✔ |
| Tame rabbit sleeps in the house at night, is never attacked by wolves, has 0.5 hearts, does not revive, cannot be fed carrots | ✔ |
| Abandoning the rabbit asks "确定要放弃这只兔子吗？" in a centred 确定/取消 dialog over a dimmed background | ✔ |
| Taming: a small animation and hearts for 3 s | ✔ |

### Deliberate additions and changes (all documented)

- **Hunger drains more slowly:** −1 every 400 steps (300 m) instead of 120. At 120 a full bar emptied in about
  2½ minutes of running. Now it lasts about 8 minutes of running (a full in-game day) or 15 minutes of walking.

- **Camera-relative movement** replaces the prototype's tank controls (W/S forward, A/D turn). This is
  the norm for third-person games and is much easier with a touch joystick.
- **Sleeping:** in the house at night you can sleep until 6:00. Sleep restores full health and saves the game.
- **Slow regeneration:** when hunger is 7 or more, you regain +0.25 hearts every 30 s. Without it, health
  could only come from coconuts.
- **Carrots are edible** (+0.5 hunger), but their main use is still taming.
- **Respawn:** hunger is raised to at least 5 and you are invulnerable for 5 s, so you never respawn
  into a starvation or death loop.
- **Dug stones go straight into the backpack.** A full backpack drops the overflow at your feet.
- **One house only** (the design describes a single upgradable house). You can build any number of campfires.
- **Night difficulty grows slowly:** 3 wolves and 1 boar on the first night, up to 6 wolves and 3 boars later.
- **Tutorial goals** were added for new players.

## Project layout

```
island-survival-lowpoly/
  dist/index.html            the built game (single self-contained file)
  src/
    main.js                  entry point (shows a message instead of a black screen if WebGL fails)
    game/game.js             game loop, rules, interactions, save/load, settings
    game/inventory.js        items, backpack, recipes
    game/animals.js          animal AI (wolf, boar, dog, goat, rabbit; taming; carrot search)
    game/buildings.js        campfire, house (levels 1–5), placement preview
    game/drops.js            items on the ground
    world/                   terrain, ocean shader, sky / day-night, resources, vegetation
    models/                  procedural low-poly models (character, animals, nature, props, items)
    player/                  controller, procedural animation, orbit camera
    input/input.js           keyboard, mouse, multi-touch joystick / look / pinch / tap
    ui/                      HUD, menus, icons rendered from the 3D models, CSS, 中文/English text
    audio/audio.js           WebAudio sound effects, ambience and music
    save/save.js             localStorage save (guarded), optional cloud mirror
  tests/                     Playwright end-to-end tests (desktop + iPad emulation)
  docs/                      original analysis, test report, screenshots
```

Every model is built in code from flat-shaded, vertex-coloured low-poly geometry. There are no
external assets, so nothing can fail to load.

## Build and test

```bash
npm install
npm run build          # → dist/index.html (minified)
node build.mjs --dev   # unminified build
npm test               # desktop + iPad end-to-end suites (needs Playwright + Chromium)
```

The test results are in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

Three.js is MIT-licensed. All game code, models, sound and music are original and procedural.
