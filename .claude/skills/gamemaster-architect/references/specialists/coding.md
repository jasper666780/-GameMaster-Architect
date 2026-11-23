# Coding and Debugging Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes gameplay programming, system design, debugging, or integrating assets from other specialists into the game. Engine details are in `references/specialists/engine-compatibility.md`.

**Status: Claude-native.** Claude writes and changes code directly in the user's project. No external AI tool is involved, so there is nothing to connect. The core rules in `SKILL.md` apply in full: inspect first, small changes, approval for risky changes, verify and report honestly.

This guide adds only what is not already covered elsewhere:
- Safe implementation steps: `references/game-design.md` §5.
- Debugging procedure, common root causes, balancing and polish: `references/game-design.md` §6.
- Bug write-ups: `templates/bug-report-template.md`.
- Tests: `references/specialists/game-testing.md`.

## Contents
1. Gameplay system patterns
2. Integrating specialist assets
3. Debugging asset and integration problems
4. Dependencies and approval
5. Handoffs

---

## 1. Gameplay system patterns

Pick the pattern that fits the engine and the project's existing style; never rewrite a working system to match a pattern.

| System | Recommended approach |
|---|---|
| Player movement | Read input in one place; move in the physics step (`_physics_process` in Godot, `FixedUpdate` for Rigidbody in Unity, Character Movement Component in Unreal); scale by delta time; keep speeds/accelerations as named, tunable values. |
| Jumping | Trigger on press, not hold; add coyote time and jump buffering for feel; variable height by cutting upward velocity on release. |
| Physics | Use either physics-driven or kinematic movement per object, not both; set collision layers/masks deliberately; use simple collision shapes. |
| Game and character states | A small finite state machine (enum + switch, or state objects) for player/enemy states and game states (menu, playing, paused, game over). |
| Enemy AI | Start with a state machine (idle → patrol → chase → attack → return); add pathfinding with the engine's navigation system. |
| Input | Use the engine's input action mapping (Godot Input Map, Unity Input System or Input Manager, Unreal Enhanced Input), not hard-coded keys. |
| Events | Signals / C# events / delegates to decouple systems (e.g. health changed → HUD). Connect once; disconnect on destroy. |
| Save/load | Serialize a small data object (JSON or the engine's resource format) with a version number; never break old save formats without approval. |
| Object reuse | Pool frequently spawned objects (bullets, effects, sounds). |
| Config | Keep balance values in one place (constants, resources, ScriptableObjects, data tables). |

## 2. Integrating specialist assets

Use the handoff record (`templates/asset-handoff-template.md`) as the source of truth.

| From | Integration tasks |
|---|---|
| 3D models / textures | Import with the right scale, axis and material settings; add simple collision; set up LODs if used. |
| Animation | Build the animation state machine (Godot AnimationTree, Unity Animator Controller, Unreal Animation Blueprint) from the clip list; drive parameters from gameplay state; handle root motion only if planned; hook event frames (footsteps, hit frames) to code. |
| Audio | Map sound IDs to events; one audio manager or bus setup; 2D vs 3D playback; random variation and pitch; music transitions. |
| Environments | Place kit pieces on the grid; collision and navigation mesh; spawn points and checkpoints from the level brief. |
| UI/UX | Build screens from the flow; bind HUD to game state through events; set up focus/navigation for gamepad; scaling mode. |
| VFX | Instantiate or pool effects at event frames or collisions; clean up one-shot effects. |

Integrate one asset type at a time and verify in the engine after each (`references/game-design.md` §7).

## 3. Debugging asset and integration problems

Add these to the common causes in `game-design.md` §6:
- Model too big/small or lying down: import scale/axis (`engine-compatibility.md`).
- Animation not playing: state machine transition conditions, wrong clip name, loop flag, or the animation player not on the right node.
- Character slides or drifts: root motion mismatch.
- No sound: wrong bus/volume, 3D sound too far from the listener, format not imported, sound object destroyed before playback ends.
- Effects invisible: blend mode, render layer/sorting, or spawned at the wrong position/scale.
- UI not responding: an invisible control blocking input, or focus/navigation not set.

## 4. Dependencies and approval

Engine add-ons, packages and libraries (e.g. Unity packages, Godot add-ons, npm/pip packages) are new dependencies: explain why they are needed and wait for the user's approval before adding them. Prefer built-in engine features.

## 5. Handoffs

- **Receives from:** every asset specialist (handoff record sections), environments (metrics), UI/UX (flow).
- **Hands to:** game testing (what changed, what to test, known risks).
