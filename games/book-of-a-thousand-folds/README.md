# The Book of a Thousand Folds

A 3D origami adventure inside an enormous physical storybook. Each of its 500 pages is a separate paper world. You are Pip, a living origami person who unfolds and refolds into other shapes, and you travel between pages by running across them as they turn.

**Status: vertical slice.** The giant book, pages 1–5 (built, populated and tested), four folds (Human, Crane, Boat, Frog), calm and challenge page turns, saving, the book map of all 500 pages, settings and touch controls. All 500 pages have a validated design entry and a generic, playable blockout world. See `production/tracker.md` for the per-page status.

## Play
```bash
node tools/serve.mjs          # then open http://localhost:8123/
```
This needs a browser with WebGL2 (recent Chrome, Edge, Firefox or Safari, including on iPad and iPhone). It has no dependencies and no build step.

| Action | Keyboard / mouse | Gamepad | Touch |
|---|---|---|---|
| Move / run | WASD or arrows / Shift | Left stick / triggers | Left stick / Run |
| Camera | Drag with the mouse, or J and L | Right stick | Drag on the right of the screen |
| Jump (hold to glide as Crane) | Space | A | Jump |
| Talk / turn the page | E | X | Talk |
| Fold (next) / choose a fold | Q / 1–4 | B | Fold |
| Book map / pause | M / Esc | Back / Start | ☰ |

## Test
```bash
node --test tests/unit/*.test.mjs        # 32 unit tests: catalogue, worlds, player, folds, saves, quests, dialogue, page turns, book
node tests/browser/run.cjs <screenshotDir>  # 46 end-to-end checks in headless Chromium (Playwright), writes production/evidence.json
node tools/tracker.mjs                   # regenerate production/tracker.md from the data and the evidence
node tools/build-catalogue.mjs           # rebuild and validate the 500 page entries
```

## Documents
- `docs/design.md`: design document
- `docs/story-bible.md`: the story across all ten chapters and the answers to its seven mysteries
- `docs/architecture.md`: modules, data flow, how to add pages and folds, and the phase plan
- `production/tracker.md`: Designed / Blocked out / Built / Populated / Tested / Complete for every page

## Known limits (honest status)
- Pages 6–500 are **blockouts** built by the generic world builder from each page's entry: playable (spawn, NPCs, a fold-note quest, exit) but not yet hand-built. Their design entries are seed-expanded drafts to be rewritten by hand in their batch.
- 21 of the 25 folds are designed (data, unlocks, discovery text) but not yet implemented as forms.
- Only software WebGL (SwiftShader) is available where this was tested: it measured about 6 fps, which says nothing about real hardware. Game logic takes well under 1 ms per frame. Real-device iPad and GPU performance has **not** been measured; touch, layout and controls were tested in iPad Pro 11 and iPhone 13 emulation.
- All art and sound are procedural (code-generated paper geometry, shader and Web Audio). No external AI tools or assets were used.
