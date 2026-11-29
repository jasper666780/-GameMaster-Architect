# 3D Model Generation Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes a request for a 3D model. Ready-to-use prompts are in `references/specialists/prompts/tripo-prompts.md`. The honesty and integration rules in `orchestrator.md` §1 apply throughout.

## Contents
1. Tool and integration status
2. Choosing the input
3. How to specify a model
4. Generation settings
5. Export format by engine
6. Preparing the model for the engine
7. Reviewing the generated model
8. Handoff to the texture specialist

---

## 1. Tool and integration status

| Tool | Official site | Status | Notes |
|---|---|---|---|
| Tripo AI | https://www.tripo3d.ai | **Prompt workflow** | Text-to-3D and image-to-3D. The web app (Tripo Studio) and the API are separate products with separate access and billing. |

- Claude writes the prompt and recommended settings; the user runs Tripo and returns the file or a description of it.
- Using the Tripo API is a real integration. It needs the user's separate approval and their own credentials. Do not request keys, install SDKs or call the API as part of this workflow.
- Tripo's feature names, model versions, limits and options change. Describe settings by purpose ("lower the face count", "turn texturing off") and tell the user to check the current option in Tripo.
- Pricing, credits, licensing and commercial use: verify with Tripo.

## 2. Choosing the input

| Input | Use when | Tips |
|---|---|---|
| Text-to-3D | A new idea with no concept art | Use a prompt from `tripo-prompts.md`. |
| Image-to-3D | Concept art or a reference image exists | One object, centered, front or three-quarter view, plain background, even lighting, no cropping, no text. |
| Multiple views (if available in Tripo) | Front, side and back views exist | Views must match in scale, pose and lighting. |

## 3. How to specify a model

Write the prompt as a short design spec, not a story. Order: **subject → style → shape/silhouette → proportions → details and materials → pose/orientation → intended use**.

| Element | What to state | Example wording |
|---|---|---|
| Subject | One main object | "one-handed fantasy sword" |
| Style | The project's exact style words | "stylized, hand-painted look, chunky shapes" |
| Shape / silhouette | The overall form and what must read at a distance | "wide triangular silhouette, large shoulder pads" |
| Proportions | Ratios and real size with units | "head one-quarter of body height", "blade about 75 cm" |
| Details and materials | 3–5 key features and what they are made of | "brass crossguard, leather-wrapped grip" |
| Pose / orientation | Rig-ready pose for characters; how objects sit | "A-pose, arms away from body", "standing upright, flat base" |
| Intended use | How it will be used in the game | "game-ready, single object, seen from a top-down camera" |

Also:
- Add a **negative constraints** line: no base or pedestal, no ground plane, no background objects, no text or logos, no extra characters.
- Use generic style descriptions. Do not name existing games, films or characters.
- Keep each prompt short and concrete. Tripo limits prompt length; check the current limit (the prompt file keeps every prompt under 1024 characters).
- Generate one asset per prompt. Split sets (a sword and a shield) into separate prompts.

## 4. Generation settings

Recommend settings by purpose; the user picks the matching option in Tripo.

| Setting | Recommendation |
|---|---|
| Texture / PBR | **Off** (or untextured) if the texture specialist will texture the model; **On** for quick prototypes or when Tripo's texture is good enough. |
| Face / polygon limit or low-poly mode | Set one if the tool offers it. Starting points (guidance only; adjust to the project's existing assets and platform): props 500–5,000 triangles; weapons 1,000–5,000; characters and enemies 5,000–30,000 for PC/console, roughly 2,000–10,000 for mobile or web. |
| Quad topology (if offered) | On if the user will edit or rig the model in a 3D editor; triangles are fine for direct engine use. |
| Pose | A-pose or T-pose for characters and creatures that will be rigged; no pose for static objects. |
| Export format | See Section 5. |

## 5. Export format by engine

| Engine | Preferred format | Notes |
|---|---|---|
| Godot 4 | glTF 2.0 (`.glb`) | Recommended by Godot's docs. FBX is also imported (built-in importer from Godot 4.3). OBJ has no skinning, animation or PBR materials. |
| Unity | FBX | Imported natively. glTF/GLB needs a package (e.g. glTFast), which is a new dependency and needs the user's approval. |
| Unreal Engine | FBX | Imported natively. glTF import support depends on the engine version; check the version's docs. |
| Web (three.js, Babylon.js) | glTF 2.0 (`.glb`) | Standard web format. |
| Other engines or frameworks | Check the engine's docs | OBJ is a simple fallback for static, untextured meshes. |

Use the format the project already uses for its other models when there is one.

## 6. Preparing the model for the engine

| Topic | What to check or set |
|---|---|
| Units and scale | Godot and Unity: 1 unit = 1 m. Unreal: 1 unit = 1 cm. glTF is in metres. Compare the model's height or length with its intended real size and fix the scale at import or in a 3D editor. |
| Up-axis | glTF, Godot and Unity are Y-up; Unreal and Blender are Z-up. Check the model stands upright after import; fix with the importer's axis option or in a 3D editor. |
| Pivot / origin | Characters and props: at the base, centered. Weapons: at the grip. Doors: on the hinge side. |
| Transforms | Rotation and scale applied (reset) before export, if the user edits the model. |
| Naming | Follow the project's naming convention (see existing assets). |
| Poly budget and LODs | Within the budget from Section 4; plan lower-detail versions (LODs) for many-instance or distant objects if the engine uses them. |
| Collision | Use a simple shape (box, capsule, convex hull) for collision, not the full generated mesh. |
| Rigging | Generated meshes are usually not rigged. Rigging and animation are a separate step and outside these two specialists. |

Optional cleanup (decimation, fixing holes, moving the pivot) is done by the user in a 3D editor such as Blender. Do not install editors or tools.

## 7. Reviewing the generated model

When the user returns the model or describes it:

1. **Compare with the prompt:** silhouette, proportions, requested details, style match with existing assets.
2. **Inspect what you can.** For a `.glb` or `.gltf` file, read the JSON with Python's standard library (counts of meshes, materials, textures and nodes; the POSITION accessor's `min`/`max` gives the bounding box and size). Do not install tools. If you cannot inspect the file, ask the user for the triangle count, size and a screenshot.
3. **Check the list below** and report each item as OK, problem, or **not checked**.
4. **Test in the engine** following `references/game-design.md` §7.

Checklist:
- [ ] One object, no base, ground plane or stray parts.
- [ ] Silhouette and proportions match the prompt and read at gameplay distance.
- [ ] No holes, floating pieces, fused limbs or melted details.
- [ ] Symmetry where expected.
- [ ] Triangle count within budget.
- [ ] UVs present (needed for texturing).
- [ ] If textured: no baked-in lighting or shadows, no blurry or smeared areas.
- [ ] Correct size and up-axis after import; pivot in a usable place.

| Problem | Likely fix |
|---|---|
| Wrong shape or proportions | Re-prompt with clearer ratios and real size; try image-to-3D with a reference. |
| Extra base, ground or objects | Add them to the negative constraints; re-prompt. |
| Fused limbs, arms against body | Ask for A-pose or T-pose with "arms away from body, legs apart". |
| Too many triangles | Use the face limit or low-poly option; or decimate in a 3D editor. |
| Lighting baked into texture | Turn texturing off and use the texture specialist. |
| Wrong size or orientation in engine | Fix import scale and axis settings (Section 6). |

## 8. Handoff to the texture specialist

When the model is accepted (or the user wants both planned together), fill in `templates/asset-handoff-template.md`, then continue with `references/specialists/textures-materials.md`. Record only checked facts; mark the rest **Unknown**.

Characters and creatures then go to `references/specialists/animation.md` (rig-ready pose, scale, poly count). Before engine import, run the checks in `references/specialists/engine-compatibility.md` §7.
