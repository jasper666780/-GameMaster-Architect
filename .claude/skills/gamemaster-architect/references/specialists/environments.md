# Environments and World Design Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes a request for levels, world layout, modular kits, terrain, skyboxes or level dressing. Prompts are in `references/specialists/prompts/environment-prompts.md`. Engine rules are in `references/specialists/engine-compatibility.md`. The honesty and integration rules in `orchestrator.md` §1 apply throughout.

This specialist plans the world and coordinates other specialists. It does not duplicate them: individual props and kit pieces go to `3d-models.md`, surfaces to `textures-materials.md`, ambience to `audio.md`, atmosphere effects to `vfx.md`, and building the level in the engine to `coding.md`.

## Contents
1. Tools and integration status
2. Requirements
3. Level layout
4. Modular kits and grid
5. Skyboxes, lighting and atmosphere
6. Asset list and performance
7. Reviewing returned assets and layouts
8. Handoffs

---

## 1. Tools and integration status

All tools are **Prompt workflow**: none is connected. Facts last checked 2026-11 through search results (official sites could not be opened from the test environment); verify features, plans and terms with the provider.

| Tool | Official site | What it generates | Best for | Notes |
|---|---|---|---|---|
| Blockade Labs Skybox AI | https://www.blockadelabs.com | 360° equirectangular skyboxes from text; HDR/EXR and cube-map export options reported; optional depth map | Skies, distant backgrounds, image-based lighting | Resolution and export options depend on the plan: verify. |
| Tripo AI / Meshy | https://www.tripo3d.ai, https://www.meshy.ai | Individual props and kit pieces | Environment objects | Use the 3D specialist (`3d-models.md`). |
| Texture tools | see `textures-materials.md` | Tileable ground, wall and floor materials | Surfaces | Use the texture specialist. |
| Any image generator the user has | — | Concept art, mood boards, 2D backgrounds and parallax layers | Visual targets and 2D games | Concept art is a reference, not a game asset. |

Terrain sculpting and level building are done in the engine's own tools (Godot, Unity and Unreal all have terrain or grid-map options; some need add-ons, which are dependencies needing approval).

## 2. Requirements

Collect: engine, 2D or 3D, camera (top-down, side, third/first person), player movement metrics (walk/run speed, jump height, character height), art style, target platform, and the level's gameplay purpose from the design doc (combat arena, exploration, puzzle, hub).

## 3. Level layout

Plan before generating any asset:
1. **Purpose and flow:** start, goal, critical path, optional areas, one-way points.
2. **Pacing:** alternate tension and rest; place checkpoints and save points.
3. **Landmarks:** one or two large, distinctive shapes the player can navigate by.
4. **Metrics:** corridor width, door size, jump gaps and ledge heights derived from the player's movement (e.g. a jump gap below the max jump distance). Write these down; they become test cases.
5. **Blockout:** build the layout with simple boxes in the engine first, playtest, then replace with art.

Output a short level brief: purpose, flow description (or ASCII map), metrics table, list of zones with mood, and the asset list (Section 6).

## 4. Modular kits and grid

- Choose a grid unit that matches player metrics (e.g. 1 m, 2 m or 4 m for 3D; tile size in pixels for 2D, e.g. 16, 32 or 64 px).
- Every kit piece's size is a multiple of the grid; pivots at a corner or the base center, consistently.
- Typical 3D kit: floor, wall, wall with door, wall with window, corner (inner/outer), pillar, stairs, ramp, ceiling.
- Typical 2D tileset: ground, ground edges and corners, platforms, walls, background tiles, decorations.
- All pieces use the same style words, texel density and material palette (`textures-materials.md` §5).

## 5. Skyboxes, lighting and atmosphere

- Skybox prompts describe the **distant** world only (sky, horizon, mountains); nothing close to the camera.
- Match the sun direction and color in the engine to the skybox; use HDR/EXR exports for image-based lighting where supported.
- Atmosphere (fog, dust, rain) goes to `vfx.md`; ambience to `audio.md`.

## 6. Asset list and performance

List every unique asset with: ID, type (kit piece, prop, skybox, material), specialist, size, poly/texture budget and instance count. Prefer many instances of few assets. Plan LODs, occlusion, and simple collision shapes for repeated objects. Use `templates/development-plan-template.md` if the level is a milestone.

## 7. Reviewing returned assets and layouts

Report each item as OK, problem, or **not checked**.
- [ ] Kit pieces snap to the grid without gaps or z-fighting.
- [ ] Scale matches player metrics (doors, steps, ledges).
- [ ] Style, palette and texel density consistent across pieces.
- [ ] Skybox has no visible seam, pole pinching or near objects; horizon level.
- [ ] Lighting direction matches the skybox.
- [ ] Critical path readable; landmarks visible.
- [ ] Performance within budget on the target platform (frame time measured, not assumed).
- [ ] Playtested: the blockout metrics work in play (`references/game-design.md` §7).

| Problem | Likely fix |
|---|---|
| Gaps between kit pieces | Fix piece size to grid multiples; check pivots. |
| Player gets stuck or can't make a jump | Adjust metrics; recheck collision shapes. |
| Seam in skybox | Regenerate or use the tool's seam fix; check the import mapping (equirectangular vs cube). |
| Level looks repetitive | Add variation pieces, decals, props and lighting changes. |
| Low frame rate | Reduce unique materials, use instancing, LODs and occlusion. |

## 8. Handoffs

- **Receives from:** design doc (purpose, mood), coding (player metrics).
- **Hands to:** 3D models (kit pieces and props with exact grid dimensions), textures (surface list and texel density), audio (ambience zones), VFX (atmosphere effects), coding (level brief, metrics, collision needs), testing (metrics as test cases). Fill the "Environment" section of `templates/asset-handoff-template.md`.
