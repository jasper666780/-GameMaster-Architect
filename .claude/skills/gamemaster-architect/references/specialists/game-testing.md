# Game Testing Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes test planning, writing automated tests, playtest scripts, or checking imported assets. Engine test tools are listed in `references/specialists/engine-compatibility.md`.

**Status: Claude-native.** Claude writes test plans and test code and runs what the environment allows. No external AI tool is involved. Results are reported honestly: what ran, what passed, what failed (with output), and what could not be run.

This guide adds only what is not already covered elsewhere:
- Verification order and per-milestone checks: `references/game-design.md` §7.
- Test checklist to fill in: `templates/testing-checklist-template.md`.
- Bug write-ups: `templates/bug-report-template.md`.

## Contents
1. Choosing what to test
2. Automated tests by engine
3. Writing tests
4. Asset and integration checks
5. Playtest scripts
6. Reporting

---

## 1. Choosing what to test

| Level | Test | Examples |
|---|---|---|
| Logic (unit) | Pure functions and rules, no scene | damage formula, inventory add/remove, save data round-trip, state machine transitions |
| Integration | Systems working together in a scene | player takes damage → HUD updates; pickup → score; level exit → next scene loads |
| Smoke | The game starts and the core loop runs | launch headless, load main scene, no errors in the log |
| Assets | Imported assets meet the handoff specs | Section 4 |
| Playtest | Feel, balance, readability | Section 5 (human) |

Test first what is most likely to break and most costly when broken: save/load, progression, core loop, and anything recently changed.

## 2. Automated tests by engine

| Stack | Options | Notes |
|---|---|---|
| Godot | GUT or GdUnit4 (add-ons); headless run with `godot --headless` | Add-ons are dependencies: ask first. A headless smoke run needs no add-on. |
| Unity | Unity Test Framework (Edit Mode and Play Mode tests) | Check whether the package is already in `Packages/manifest.json`; adding it needs approval. |
| Unreal | Automation tests (Automation Spec, Functional Tests) via Session Frontend or command line | Built into the engine; check the project's setup. |
| Web (JS/TS) | The project's existing runner (Jest, Vitest, etc.); Playwright for browser checks | Use what `package.json` already has; new packages need approval. |
| Python / Pygame | `unittest` (standard library) or the project's existing `pytest` | `unittest` needs no install; run Pygame with a dummy video driver (`SDL_VIDEODRIVER=dummy`) for headless checks. |

If no framework exists and the user does not approve adding one, use a headless smoke run or a minimal script with the language's standard library, and write manual steps for the rest.

## 3. Writing tests

- One behavior per test; name it after the behavior (`test_player_cannot_double_jump_without_powerup`).
- Arrange → act → assert; no dependence on other tests' order.
- Separate logic from engine objects where possible so it can be tested without a scene.
- Use fixed random seeds and fixed delta times for deterministic results.
- For each bug fixed, add a test that fails before the fix and passes after (regression test), when the project has a framework.
- Do not change game code just to make a test pass unless the change is a real fix; report the failure instead.

## 4. Asset and integration checks

Turn each handoff record into checks. Inspect files with Python's standard library only (glTF JSON, PNG and WAV headers); otherwise check in the engine.

| Asset | Checks |
|---|---|
| Model | Size and up-axis after import, triangle count, materials assigned, collision present (`3d-models.md` §7). |
| Textures | Resolution, color space, normal convention, packing (`textures-materials.md` §7). |
| Animation | All clips present and named, loop flags, root motion, event frames fire (`animation.md` §7). |
| Audio | All IDs present, format and sample rate, loops seamless, plays on its event (`audio.md` §5). |
| Environment | Grid snapping, metrics (jump gaps, door sizes), navigation, performance (`environments.md` §7). |
| UI | Every screen reachable and escapable, all inputs, resolutions and aspect ratios (`ui-ux.md` §7). |
| VFX | Plays on trigger, cleans up, performance (`vfx.md` §7). |
| Compatibility | Pre-import checks in `engine-compatibility.md`. |

## 5. Playtest scripts

For things only a human can judge (feel, fun, difficulty), write a short script:
1. Goal of the session (e.g. "Is level 1 too hard for new players?").
2. Setup (build, starting point, settings).
3. Tasks for the tester, without hints.
4. What to observe (deaths, time to complete, confusion points).
5. Questions afterward (1–5 ratings plus open questions).
Record results in `templates/testing-checklist-template.md`; file problems with `templates/bug-report-template.md`.

## 6. Reporting

Report in this order: what was tested and how; passed; failed (with actual output); not run or not verifiable (and why); recommended next tests. Never mark something as passed that was not run.
