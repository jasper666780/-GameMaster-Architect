# Texture & Material Generation Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes a request for textures or materials, or after a model handoff from `references/specialists/3d-models.md`. Ready-to-use prompts are in `references/specialists/prompts/texture-prompts.md`. The honesty and integration rules in `orchestrator.md` §1 apply throughout.

## Contents
1. Tools and integration status
2. Choosing the approach and tool
3. PBR maps in brief
4. Resolution and texel density
5. Consistency across assets
6. Engine compatibility
7. Reviewing returned textures

---

## 1. Tools and integration status

All tools are **Prompt workflow**: Claude writes the prompt and settings, the user runs the tool, and Claude reviews the result. None is connected. Feature names, models, limits, pricing and licensing change: check them in the tool and verify terms with the provider. Facts below come from each provider's own pages and docs (last checked 2026-11; official sites could not be opened from the test environment, so links were confirmed through search results).

| Tool | Official site | What it can generate | Best for | Notes |
|---|---|---|---|---|
| Tripo AI (texture tools) | https://www.tripo3d.ai | AI textures on a model from text or an image; PBR texture generation; region repaint; upscaling | Texturing models made in Tripo | Same pipeline as the 3D specialist. |
| Meshy (AI Texturing) | https://www.meshy.ai | PBR maps (base color, roughness, metallic, normal; emission on newer models) painted onto a model from text or an image; uploaded OBJ, FBX or GLB meshes accepted; option to remove baked lighting from base color | Texturing an existing model, including Tripo output | Meshy's docs say props, buildings and weapons give better results than humans, characters and animals. Free-tier license terms differ from paid tiers: verify. |
| Polycam (AI Texture Generator) | https://poly.cam/material-generator | Tileable textures from a text prompt, in the web app | Seamless surfaces: ground, walls, floors, fabric | Sources disagree on which PBR maps it exports: check the export options before relying on it for full PBR sets. |
| Adobe Substance 3D Sampler | https://www.adobe.com/products/substance3d/apps/sampler.html | Image to Material: turns a photo or image into albedo, roughness, normal and displacement maps; tiling and editing tools | Turning any base-color image (including AI images) into a full PBR set; fixing seams | Paid desktop app; Image to Material needs a Substance 3D subscription. Text-to-texture features have changed between versions: check the current version. |

**Fallbacks (no specific tool):**
- Any image generator the user already has can make a seamless **base color**; then derive the other maps with Sampler or a material tool.
- Material Maker (open source, procedural, not AI; https://rodzilla.itch.io/material-maker) can build or adjust PBR maps. Mention it only as an option; do not install it.

**Honest limits:**
- General image generators do not reliably produce physically correct normal, roughness or metallic data. Derive those maps with a material tool instead of asking an image model to paint them.
- "Seamless" AI output often has no visible edge but still repeats visibly. Always check tiling.

## 2. Choosing the approach and tool

| Need | Approach | Tool order |
|---|---|---|
| A unique asset (character, weapon, prop) with UVs | **Model-mapped**: texture painted onto the model | Tripo (if the model came from Tripo) → Meshy |
| A surface repeated across the level (floor, wall, terrain) | **Tileable material** | Polycam → Sampler → image generator + Sampler |
| A model built from simple tiling surfaces (crates, walls, buildings) | **Tileable materials** assigned per part | As above |
| An existing photo or concept image to turn into PBR | **Image to material** | Sampler |

For model-mapped work, read the handoff record (`templates/asset-handoff-template.md`) and write one material description per part.

## 3. PBR maps in brief

| Map | Stores | Color space | Notes |
|---|---|---|---|
| Base color / albedo | Surface color only | sRGB | No baked lighting, shadows or highlights. |
| Normal | Small surface bumps | Linear (non-color) | OpenGL (Y+) or DirectX (Y−) green channel: see Section 6. |
| Roughness | Matte (white) to glossy (black) | Linear | Some engines use smoothness = 1 − roughness. |
| Metallic | Metal (white) or non-metal (black) | Linear | Mostly pure black or white; avoid mid-grey except on transitions. |
| Ambient occlusion (AO) | Contact shadows in crevices | Linear | Optional; often packed with roughness and metallic. |
| Height / displacement | Surface depth | Linear | Optional; used for parallax or tessellation. |
| Emission | Light-emitting areas | sRGB | Optional. |

## 4. Resolution and texel density

- Use **power-of-two** sizes (512, 1024, 2048, 4096). Square is safest.
- Pick resolution from on-screen size, not habit. Starting points (guidance only; follow the project's existing assets):

| Asset | Mobile / web | PC / console |
|---|---|---|
| Small prop, weapon | 512–1024 | 1024–2048 |
| Character, large prop | 1024–2048 | 2048–4096 |
| Tileable surface (per tile) | 512–1024 | 1024–2048 |

- **Texel density** (pixels per metre) should be similar across assets seen at the same distance, so detail looks even. Example: 512 px/m for a top-down game, 1024 px/m for first-person close-ups. Record the target in the handoff.
- Generate at the needed size or larger; downscale rather than upscale. Use AI upscaling only when necessary, and review the result.

## 5. Consistency across assets

- Use the project's exact style words in every prompt (from the design doc's art direction).
- Keep a short **material palette**: the agreed colors, roughness levels and wear amount for each material (steel, wood, leather, stone). Reuse it in every prompt.
- Keep the same lighting rule everywhere: "flat even lighting, no baked shadows or highlights".
- Match texel density (Section 4).
- Compare each new texture side by side with approved assets in the engine before accepting it.

## 6. Engine compatibility

| Engine | Normal map convention | Roughness / metallic | Notes |
|---|---|---|---|
| Godot 4 | OpenGL (Y+) | Separate maps, or an ORM texture (R = AO, G = roughness, B = metallic) | glTF materials import directly. |
| Unity URP / Built-in | OpenGL (Y+) | Metallic map with **smoothness in alpha** (smoothness = 1 − roughness) | Mark normal maps as Normal Map; turn off sRGB for data maps. |
| Unity HDRP | OpenGL (Y+) | **Mask map**: R = metallic, G = AO, B = detail mask, A = smoothness | Check the layout in your HDRP version's docs. |
| Unreal Engine | **DirectX (Y−)** | Often packed as ORM (R = AO, G = roughness, B = metallic) | OpenGL normal maps need the green channel flipped (texture setting). Turn off sRGB for packed data maps. |
| glTF / web | OpenGL (Y+) | Metallic-roughness texture: G = roughness, B = metallic (AO in R if shared) | Standard for GLB exports. |

General rules:
- Base color and emission: sRGB on. All other maps: sRGB off (linear).
- Ask which normal convention the tool exported; if unknown, test in the engine (bumps that look inverted mean the green channel needs flipping).
- Channel packing depends on the shader. Check the project's existing materials and the engine version's docs before packing.

## 7. Reviewing returned textures

When the user returns textures or describes them, report each item as OK, problem, or **not checked**. You may read image sizes with Python's standard library (PNG headers); do not install tools.

- [ ] Power-of-two resolution, matching the target.
- [ ] Base color has no baked lighting, shadows or highlights.
- [ ] Normal map convention matches the engine.
- [ ] Roughness and metallic values make physical sense (metals white in metallic; leather and wood not metallic).
- [ ] Maps line up with each other and with the model's UVs; no visible UV seams.
- [ ] Tileable textures: no visible edge, and no obvious repetition at 3×3 tiling.
- [ ] Style, palette and texel density match approved assets.
- [ ] Correct color space and channel packing after import.
- [ ] Tested in the engine under the game's lighting (`references/game-design.md` §7).

| Problem | Likely fix |
|---|---|
| Shadows or highlights in base color | Add "flat even lighting, no baked shadows or highlights"; use the tool's remove-lighting option if available. |
| Bumps look inverted | Flip the normal map's green channel (engine import setting or image editor). |
| Everything looks plastic or too shiny | Raise roughness; check smoothness/roughness inversion for Unity. |
| Visible tiling pattern | Ask for "even distribution, no unique features"; vary with decals or blend two materials in the engine. |
| Blurry at gameplay distance | Raise resolution or texel density; check compression settings. |
| Style mismatch | Reuse the exact style words and palette from approved assets. |

**Handoffs:** receives from 3D models or environments (handoff record); hands to animation (characters), coding (import settings) and testing. Before engine import, run the checks in `references/specialists/engine-compatibility.md` §7.
