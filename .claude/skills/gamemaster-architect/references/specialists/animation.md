# Animation Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes a request for rigging or character/creature animation. Prompts are in `references/specialists/prompts/animation-prompts.md`. Engine import rules are in `references/specialists/engine-compatibility.md`. The honesty and integration rules in `orchestrator.md` §1 apply throughout.

## Contents
1. Tools and integration status
2. Requirements
3. Rig readiness
4. Planning the clip list
5. Generating or applying animations
6. Engine import
7. Reviewing returned animations
8. Handoffs

---

## 1. Tools and integration status

All tools are **Prompt workflow**: Claude writes the plan, prompts and settings; the user runs the tool; Claude reviews the result. None is connected. Facts last checked 2026-11 through search results (official sites could not be opened from the test environment); features, plans and terms change, so verify in the tool and with the provider.

| Tool | Official site | What it does | Best for | Notes |
|---|---|---|---|---|
| Tripo AI (rigging & animation) | https://www.tripo3d.ai | Auto-rig (biped; newer versions also some non-biped), preset animations, export FBX/GLB | Models already made in Tripo | Choose the model type before rigging. |
| Meshy (Rigging & Animate) | https://www.meshy.ai | Auto-rig for humanoid and quadruped models; library of preset animations; FBX or GLB export | Uploaded or Meshy models in T-pose or A-pose | FBX for engines, GLB for web/Blender (per Meshy docs). |
| Adobe Mixamo | https://www.mixamo.com | Humanoid auto-rigger and a large motion library; FBX download | Humanoid characters | Poor results on quadrupeds and unusual body plans. Terms restrict redistributing its rigs/animations as standalone assets: verify. |
| Cascadeur | https://cascadeur.com | AI-assisted keyframe animation (AutoPosing, inbetweening, physics) | Custom hero motions, attacks, jumps | Desktop app; FBX/DAE/USD export reported on paid tiers only: verify. |

Text-to-motion features exist in some tools; treat their output as a draft that needs review.

## 2. Requirements

Collect (from the project first, then ask only what is missing):
- Engine and version; whether the project uses humanoid retargeting (Unity Humanoid, Godot BoneMap, Unreal IK Retargeter).
- Character type: humanoid biped, quadruped, other.
- Gameplay needs: which actions exist (from the design doc's mechanics and controls).
- Root motion or in-place (Section 4).
- Frame rate (30 is common for games; follow the project) and camera distance.

## 3. Rig readiness

A model is ready to rig when:
- It is one mesh (or clearly separated parts) in **A-pose or T-pose**, arms away from the body, legs apart, facing the front axis of the tool.
- Scale is real-world (a human about 1.7–1.8 m) and transforms are applied.
- Fingers are separated if hand animation is needed.
- The poly count is within budget (`3d-models.md` §4).

If not, send it back to the 3D specialist (re-prompt with the A-pose wording in `tripo-prompts.md`).

## 4. Planning the clip list

Build the list from the game's mechanics. Typical sets:

| Character role | Minimum clips |
|---|---|
| Player (action) | idle, walk, run, jump start, in air, land, attack (1–3), hit, death |
| Enemy | idle, walk/patrol, chase/run, attack, hit, death |
| NPC | idle, talk, walk |
| Creature | idle, walk, run, attack, death |

For each clip decide:
- **Loop or one-shot.** Locomotion and idle loop; attacks, hits and deaths do not.
- **In-place or root motion.** In-place is simplest when movement is code-driven (most games). Root motion suits precise melee or climbing; the code must then read it (see `coding.md`).
- **Name.** Use a consistent scheme, e.g. `Knight_Idle`, `Knight_Run`, `Knight_Attack01`. Follow the project's convention if it has one.
- **Events.** Frames where something happens (footstep, hit frame, weapon trail on/off) for audio, VFX and code.

## 5. Generating or applying animations

1. Rig the model in the chosen tool (or use an existing rig).
2. Apply preset clips that match the list, or describe custom motions with a prompt from `animation-prompts.md`.
3. Export **with the skeleton**. Prefer one file with all clips, or one clip per file with the same skeleton, as the engine expects (`engine-compatibility.md`).
4. Keep the original mesh and rig file for re-exports.

## 6. Engine import

Follow `engine-compatibility.md` §Animation for the target engine: loop flags, root motion settings, retargeting and frame rate. Record the result in the handoff.

## 7. Reviewing returned animations

Report each item as OK, problem, or **not checked**. You can read a `.gltf`/`.glb` JSON chunk with Python's standard library (list of `animations`, `skins`, joint count, channel targets); do not install tools.

- [ ] Every clip on the list exists, with the agreed name.
- [ ] Loops are seamless (first and last pose match; no pop).
- [ ] No foot sliding on in-place walk/run at the game's movement speed (tune the speed in code to match).
- [ ] No mesh tearing, collapsing shoulders/elbows or intersecting limbs.
- [ ] Root motion present only where planned; character stays at the origin otherwise.
- [ ] Event frames identified and recorded.
- [ ] Scale and facing direction correct after import.
- [ ] Tested in the engine with the real controller (`references/game-design.md` §7).

| Problem | Likely fix |
|---|---|
| Arms or shoulders deform badly | Re-rig from a cleaner A-pose model; check the model type setting. |
| Foot sliding | Match code movement speed to the clip, or use root motion. |
| Loop pops | Trim the clip or enable the tool's loop option; set loop in the engine import. |
| Character drifts away while animating | Root motion exported on an in-place clip: re-export in-place or disable root motion. |
| Retargeting distorts the pose | Check bone mapping and rest pose (T vs A) in the engine's retarget settings. |
| Rig rejected by tool | Non-humanoid or unusual proportions: use a tool that supports the body type, or rig manually in a 3D editor (user's choice). |

## 8. Handoffs

- **Receives from:** 3D models (rig-ready mesh, scale, pose, poly count) via `templates/asset-handoff-template.md`.
- **Hands to:** coding (clip names, loop/root motion, event frames, state list), audio (event frames for footsteps and hits), VFX (event frames for trails and impacts), testing (clip checklist). Fill the "Rig and animation" section of the handoff.
