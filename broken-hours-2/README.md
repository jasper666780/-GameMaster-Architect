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

- `js/kit.js` maths, saving, sound; `js/models.js` characters; `js/world.js` the mountain; `js/heroes.js` Mallow and Marsh; `js/foes.js` crabs; `js/boss.js` the Volcano Whale
- `js/view.js` cameras, split screen and bars; `js/input.js` controls; `js/story.js` talking, films and goals; `js/game.js` menus and the clock
- `split-test/` is the tiny two-player test that came first

Tests need Playwright: `node test/touch.js`, `node test/play.js`, `node test/pads.js`, and `node test/robots.js solo|side|face [skill] [seed] [boss]`, where robots play the whole world.
