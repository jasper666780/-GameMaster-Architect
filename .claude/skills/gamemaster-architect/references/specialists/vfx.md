# Visual Effects (VFX) Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes a request for particles, spell/impact effects, trails, explosions, weather or screen effects. Prompts are in `references/specialists/prompts/vfx-prompts.md`. Engine particle systems are in `references/specialists/engine-compatibility.md`. The honesty and integration rules in `orchestrator.md` §1 apply throughout.

Effects are built in the engine (particle systems and shaders); Claude designs them and writes the setup or code. AI tools are used only for **effect textures** (sprites, flipbooks, noise). Code changes follow the core rules in `SKILL.md`.

## Contents
1. Tools and integration status
2. Requirements
3. Breaking down an effect
4. Effect textures
5. Building in the engine
6. Performance
7. Review checklist
8. Handoffs

---

## 1. Tools and integration status

| Tool | What it provides | Status |
|---|---|---|
| The engine's particle system and shaders | The effect itself | **Claude-native**: Claude writes the setup/code in the project, under the core rules. |
| Any image generator the user has | Single effect sprites (smoke puff, spark, glow, magic rune) and rough flipbook frames | **Prompt workflow** (not connected). |
| Procedural/noise textures | Noise, gradients, masks | Claude can write a small script using the engine's own tools or Python's standard library (e.g. a gradient PNG); no installs. |

Limits: AI image generators do not reliably produce consistent multi-frame flipbooks (frames drift). Prefer single sprites animated by the particle system (scale, rotation, color over lifetime), and treat AI flipbooks as drafts. Licensing: verify with the provider.

## 2. Requirements

Collect: engine and render pipeline (e.g. Unity URP/HDRP/Built-in, Godot Forward+/Mobile/Compatibility), 2D or 3D, art style, camera distance, platform, and the **trigger** (animation event frame, collision, UI action) and **duration** of each effect.

## 3. Breaking down an effect

Describe each effect as layers, then build one layer at a time:

| Layer | Example (fire spell impact) |
|---|---|
| Core flash | bright short glow, 0.1 s |
| Main body | fire burst particles, 0.5 s |
| Secondary | sparks flying outward, 0.6 s |
| Lingering | smoke rising, 1.5 s |
| Extras | light flash, decal scorch mark, camera shake (optional, with accessibility toggle), sound (to audio) |

Define timing (start, peak, end), colors (from the palette), size relative to the character, and whether it loops (aura, fire) or plays once (hit, explosion).

## 4. Effect textures

- Plain black or transparent background; for additive blending black works, for alpha blending use transparency.
- Soft edges; nothing touching the image border (no hard cut-off).
- Sizes: 64–256 px per sprite is usually enough; flipbooks in a grid (e.g. 4×4 frames) with power-of-two total size.
- Grayscale textures can be tinted by the particle color; this keeps one texture reusable for many effects.

## 5. Building in the engine

Follow `engine-compatibility.md` §VFX. General steps:
1. Create the particle system per layer with the correct blend mode (additive for glow/fire, alpha for smoke).
2. Set lifetime, emission (burst or rate), speed, gravity, size/color over lifetime.
3. Assign the texture (and flipbook rows/columns if used).
4. Trigger it from code at the event (see `coding.md`); return it to a pool instead of creating new objects for frequent effects.
5. Test in the actual scene lighting and at gameplay camera distance.

## 6. Performance

- Keep particle counts and overdraw low: fewer, larger particles beat many tiny ones; avoid large transparent particles covering the screen.
- Use GPU particles where the engine supports them; CPU particles on low-end/web targets if required.
- Pool frequently spawned effects; limit simultaneous instances.
- Measure frame time with the engine profiler; do not assume.

## 7. Review checklist

Report each item as OK, problem, or **not checked**.
- [ ] Effect reads clearly at gameplay distance and matches the art style and palette.
- [ ] Timing matches the trigger (event frame) and does not hide gameplay information.
- [ ] Textures have no hard edges or visible background squares.
- [ ] Correct blend mode; looks right in bright and dark areas.
- [ ] Loops are seamless; one-shots clean up after finishing.
- [ ] Performance within budget (profiled).
- [ ] Optional intensity/flash/shake reduction available where relevant.
- [ ] Tested in the engine (`references/game-design.md` §7).

| Problem | Likely fix |
|---|---|
| Square edges visible | Softer texture edges; correct alpha/blend mode; check texture import (alpha). |
| Effect invisible in bright scenes | Use alpha blending or darker core; adjust emission/HDR intensity. |
| Frame rate drops | Reduce particle count and size; pool; use GPU particles. |
| Flipbook jitters | Frames inconsistent: use a single sprite with over-lifetime animation instead. |
| Effect plays late | Trigger from the animation event frame, not the clip start. |

## 8. Handoffs

- **Receives from:** animation (event frames), environments (atmosphere needs), design doc (style, palette).
- **Hands to:** coding (effect list, triggers, pooling), audio (matching sounds), testing (performance and visual checks). Fill the "VFX" section of `templates/asset-handoff-template.md`.
