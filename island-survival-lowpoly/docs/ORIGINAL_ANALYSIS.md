# Analysis of the original project (荒岛求生_项目文件夹)

The uploaded ZIP was extracted unchanged to `../../original_project/荒岛求生_项目文件夹/`.
SHA-256 checksums of every file are in `../../original_project/SHA256SUMS.txt`. Nothing in that folder
was modified. The remake lives only in `island-survival-lowpoly/`.

## Contents

| Path | What it is |
|---|---|
| `00_项目说明/README_项目总览.txt` | Project overview, design summary, and a "never overwrite the original" versioning rule |
| `01_游戏设计/已确认设定/荒岛求生_游戏设计方案_截至第156个设定.pdf` | The design document: 156 confirmed rules (start, backpack, hunger, trees, tools, campfire, house, wolf, boar, dog, goat, rabbit, carrots, death, taming) |
| `02_游戏原型/HTML版本/荒岛求生_原始版本.html` (2.5 MB) | The prototype. About 14 KB of code plus about 2.5 MB of Base64 models and animations |
| `02_游戏原型/HTML版本/荒岛求生_仅保留站立动画测试版.html` (1.7 MB) | The same prototype with the Run animation removed, to test the "animation too big" theory |
| `03_游戏资源/*/README.txt` | Empty asset folders (character, animations, environment, animals) with placeholder notes |
| `04_开发记录/黑屏排查/README_测试状态.txt` | Black-screen investigation notes: root cause **unconfirmed** |

## What the prototype actually contained

- Three.js **r128** loaded from public CDNs, plus `GLTFLoader`, `inflate.min.js` and `FBXLoader` (r128 examples).
- A flat 300×300 blue plane for the ocean and two flat `ShapeGeometry` discs for the beach and the grass.
  There was no terrain height, no water shader and no sky.
- A palm GLB plus Kenney *Pirate Kit* props (barrel, chest, crates, rocks, grass patch, shipwreck), all embedded as Base64.
- A Kenney *Animated Characters* FBX with a skin PNG and FBX Idle and Run clips, all embedded as Base64.
- The opening from the design (lying → standing up → turning inland) as a hard-coded lerp sequence.
- **Tank controls:** W/S move forward and back, A/D turn. A touch joystick in the bottom-left, a right-side
  look area, and a follow camera.
- The timing was frame-rate dependent (a fixed `0.016` s per frame).
- **No gameplay systems.** There was no backpack, hunger, health, gathering, crafting, building,
  animals, day/night, UI, audio or saving. The 156 design rules existed only in the PDF.

## Why it showed a black screen (root cause, verified in a real browser)

I ran the prototype in headless Chromium. Its CDN requests were routed to a local copy of `three@0.128.0`,
so the network was not a factor. The page threw:

```
GET .../three@0.128.0/examples/js/libs/inflate.min.js   → 404 (this file does not exist in r128)
Uncaught ReferenceError: fflate is not defined           (FBXLoader.parse)
```

- Since about r125, the r128 `FBXLoader` decompresses FBX data with the global **`fflate`** library
  (`examples/js/libs/fflate.min.js`). The prototype still loaded the **old** `inflate.min.js`, which r128
  no longer ships, so `fflate` was never defined.
- `fbxLoader.parse(...)` for the character runs at the **top level** of the main script. The exception
  aborts the rest of the script, so `animate()` is never called and nothing is ever rendered:
  **black screen**.
- The "idle only" test version throws the same error. The theory that the animation file was too big
  is wrong: file size had nothing to do with it.

Evidence: `original-diagnosis/original_black_screen.png` and the script `original-diagnosis/test_original.cjs`.

### With that bug patched, the prototype still had serious problems

I also loaded `fflate` to see what came next (`original-diagnosis/original_with_fflate_patch.png`):

- The character rendered about **100× too large**. The FBX is in centimetres and no scale was applied, so
  the camera sat inside the model.
- The Pirate Kit GLBs reference an **external texture** (`Textures/colormap.png`) that is not embedded, so
  they load untextured or fail to load.
- Flat discs on a flat plane, a single ambient light plus one directional light with no tone mapping:
  the scene looked washed out and nowhere near "low-poly game" quality.
- Very heavy file: every reload decodes about 2.5 MB of Base64. CDN dependencies also mean the game cannot
  run offline, and it breaks if a CDN changes.

## What was kept, and how

| Original element | In the remake |
|---|---|
| The 156-rule design document | Implemented rule by rule (see the table in the main README) and checked by the end-to-end tests |
| Opening: lying on the beach → stand up → face inland | Kept as an animated wake-up sequence with a cinematic camera |
| Touch joystick on the left + look area on the right | Kept, rebuilt with Pointer Events: floating joystick, multi-touch look, pinch zoom, tap to interact |
| Keyboard controls and arrow keys | Kept. WASD is now camera-relative instead of tank controls (see README) |
| Palms, barrels, chest, crates, rocks, grass and shipwreck scenery | Kept as scenery, rebuilt as procedural low-poly models so nothing can fail to load |
| Explorer character (backpack, hat) | Rebuilt as a procedural low-poly explorer with procedural animation (idle, walk, run, jump, chop, dig, attack, eat, pick up, feed, hurt, sleep, wake, faint) |
| Chinese UI text | Kept as the default language, with English added |
| "Never overwrite the original" rule | Followed: the original is untouched and the remake is in a separate directory |

The Kenney assets are CC0, but they were **not** reused. The art direction asked for one consistent,
flat-shaded low-poly look across terrain, water, animals and the character, and the Pirate Kit files
were missing their texture. Every model in the remake is generated in code from the same palette
and material, so the style is uniform and the build has no external assets.
