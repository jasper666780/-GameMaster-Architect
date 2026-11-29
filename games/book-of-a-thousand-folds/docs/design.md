# The Book of a Thousand Folds: Design Document

## Pitch
A 3D exploration adventure inside an enormous physical storybook. Each of its 500 pages is a separate paper world. You are Pip, a living origami person who can unfold and refold into other shapes, and you travel page to page by running across pages as they turn.

## Basics
| | |
|---|---|
| Genre | 3D exploration, platforming and light puzzle adventure |
| Platform | Web browser (desktop, iPad and phones); WebGL2 |
| Engine | None: a small custom WebGL2 renderer, plain ES modules, no dependencies or build step |
| Controls | Keyboard and mouse, gamepad, touch (virtual stick and buttons) |
| Art | Everything is paper (see Art rules) |
| Save | Automatic and manual, in the browser (localStorage), versioned |

## Core loop
Arrive on a page, then explore it, meet its people and animals, help them (quests) and find collectibles and secrets. Then reach the page exit, ride or run the page turn, and unlock the next page. Unlocked pages can be revisited from the book map at any time. New folds open new routes on earlier pages.

## Mechanics
- **Movement (Human):** walk, run, jump, climb short ledges, interact.
- **Folds (transformations):** each is data in `data/folds.json` with abilities (speed, gravity, jump, glide, float, fit-small, wind, bridge, hook), unlock conditions and an animation recipe. A change of form is shown by unfolding the current form into a flat sheet and folding the new one; the same sheet panels are reused, so there is never a model swap. The slice implements Human, Crane (glide), Boat (water) and Frog (big jump).
- **Pages:** `data/pages/chNN.json` holds one design entry per page. The world builder turns an entry into terrain, landmarks, actors, collectibles, a secret and an exit.
- **Page turns:** at an exit, the camera rises to show the book, the page curls and Pip must cross the turning page (challenge) or ride it (calm). The next world then pops up out of the flat page.
- **Quests:** talk, collect, deliver, reach, use-a-fold objectives with rewards (folds, notes, unlocks).
- **Collectibles:** fold-notes (common, per page), golden creases (one secret per page) and fold patterns (they unlock folds).
- **Book map:** all 500 pages, grouped by chapter. Locked pages are sealed with a paper wax seal (shape and colour), unlocked pages open, and the current page is marked with a ribbon.

## Win / Lose / End
There is no death: falling off a page edge or failing a turn refolds Pip at the last safe spot. The story ends at Page 500, and a post-game continues through hidden pages and fold collection.

## Progression
Page n's exit unlocks page n+1. Secrets unlock secret and side pages. Folds gate routes (for example, the Page 3 river needs Boat).

## Art rules (non-negotiable)
- One material in the game: **paper**. The single paper shader adds fibre grain, crease lines on every fold edge, darkened cut edges, layered sheets and hand-made wobble.
- Water is layered blue paper strips with folded ripples. Fire is animated folded flames. Sky and clouds are paper cut-outs. The interface is paper (torn edges, folded buttons, ink text).
- A test checks that every material named in the data is a paper type from `src/render/paper-types.js`.

## Accessibility and settings
Key remapping, invert camera X/Y, camera sensitivity, text size, subtitles and captions for sound cues, reduced motion (gentler page turns, no camera shake), the option to skip challenge turns (ride them instead), high-contrast locked seals, and audio volumes (music, effects).

## Scope and phases
See `docs/architecture.md` and `production/tracker.md`. A vertical slice first (book, pages 1–5, four folds, page turn, saving), then expansion in tested batches. The full 500-page plan is kept in data.

## Open questions
None blocking. Real-device iPad and GPU performance must be checked on hardware; only emulation is possible here.
