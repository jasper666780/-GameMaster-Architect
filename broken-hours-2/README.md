# Broken Hours 2

The worlds got mixed up! A low-poly 3D adventure for one player, or two players sharing one screen. The story, the bosses and the ending are planned in [PLAN.md](PLAN.md).

**World 1, Frostfire Mountain, is built.** Worlds 2 to 6 come next, one at a time.

| | Mallow | Marsh | Alone |
|---|---|---|---|
| Move | WASD | Arrows | WASD |
| Jump (hold: Mallow glides) | Space | Enter | Space |
| Hit / Roll | F / G | K / L | F / G |
| Power (Glow / Dash) | E | P | E |
| Power 2 (Bubble / Fire Paws, after the whale) | C | I | C |
| TEAM | Q | O | Q |
| Swap / Wait | | | R / T |

Controllers and touch work too.

It runs on the first game's engine (copied from `../broken-hours/`, which is never changed from here), so Mallow, the moves, the camera and the village are the same.

- `js/core.js` maths, saving, sound; `js/models.js` characters; `js/world.js` the village and its woods; `js/actors.js` and `js/heroes.js` Mallow and Marsh; `js/crabs.js` Hermit's crabs
- `js/frostfire.js` the mountain; `js/firestory.js` its story; `js/volcano.js` the Volcano Whale
- `js/view.js` cameras and split screen; `js/ui.js` bars, buttons and talking; `js/story.js` the opening and the shops; `js/game.js` menus and the clock
- `split-test/` is the tiny two-player test that came first

Tests need Playwright: `node test/jumps.js`, `node test/touch.js`, `node test/play.js`, `node test/save.js`, `node test/pads.js`, and `node test/robots.js solo|side|face [skill] [seed] [boss]`, where robots play the whole world.
