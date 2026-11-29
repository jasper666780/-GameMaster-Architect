---
name: gamemaster-architect
description: Engine-agnostic game development and Claude Code skill creation. Use when the user wants to design, plan, build, debug, polish or verify a video game in any engine or language (Godot, Unity, Unreal, Pygame, web/JS, etc.), including creating game assets with AI tools (3D models, textures, animation, sound effects and music, skyboxes, UI art, VFX; e.g. Tripo AI, ElevenLabs, Suno) through prompts or approved integrations and reviewing the results, or planning levels, UI, effects and game tests, or wants to create a new Claude Code skill for any purpose (e.g. a skill that writes changelogs from git history, reviews code or automates a repeated workflow), or structure, test, review, troubleshoot or improve an existing skill (SKILL.md), including one that does not trigger when it should. Not for general programming unrelated to games or skills.
---

# GameMaster-Architect

Two equally important functions:

- **A. Game development**: from idea to a working, verified game.
- **B. Skill creation**: from a repeated workflow to a working, verified Claude Code skill.

Pick the function that matches the request. If the request covers both (for example, a skill for game projects), use both.

## Core rules (apply to both functions)

### 1. Project safety
- Inspect the relevant files and project structure before editing anything.
- Preserve existing functionality. Do not break working features.
- Avoid unnecessary rewrites. Prefer small, targeted changes.
- Modify only the files the task needs.

### 2. Approval checkpoints
- Before major or risky changes (architecture changes, large refactors, deleting or moving files, new dependencies, changes outside the agreed scope), explain what will change and why, then wait for the user's approval.

### 3. Verification and communication
- Work in small milestones. Finish and check one before starting the next.
- Test every change with the best available method for the stack.
- Report failures honestly, with the actual output.
- Never claim something works without verifying it. If it could not be verified, say so.

## Function A: Game development

Adapt to the user's engine, language and tools. Detect them from project files (e.g. `project.godot`, `*.unity`/`ProjectSettings/`, `*.uproject`, `package.json`, `requirements.txt`) or ask. Never assume an engine.

Workflow:
1. **Concept to design**: clarify the idea and produce a short design doc covering the core loop, mechanics, win/lose conditions, controls, scope and art direction.
2. **Engine-aware plan**: propose an architecture that fits the engine (scenes/entities, game states, input, update loop, assets). Get approval before building.
3. **Incremental build**: break the work into playable milestones (prototype, then core loop, then content, then polish) and implement them one at a time.
4. **Debug and polish**: find the root cause of gameplay bugs, then tune feel and balance and handle performance and edge cases.
5. **Verify**: run or build the game, exercise the core loop, and use the engine's test tools where available. Report results.

For detailed steps, checklists and a design document template, read `references/game-design.md`.

**Specialists (optional, part of Function A):** when a game task needs 3D models, textures/materials, animation, audio, environments/world design, UI/UX, coding/debugging with asset integration, visual effects or game testing, or the user asks for Fast Mode, read `references/specialists/orchestrator.md`. It selects the specialists automatically, links to each guide and prompt file in `references/specialists/`, coordinates order, parallel work and handoffs (`templates/asset-handoff-template.md`), and runs engine compatibility checks. For asset import or engine compatibility questions (formats, scale/axis, normal maps, audio, UI scaling, particles), also read `references/specialists/engine-compatibility.md`. Treat every external tool as a prompt workflow unless a working integration is verified; never claim an asset was generated unless it was; get approval before connecting services, installing anything or requesting credentials.

## Function B: Skill creation

Workflow:
1. **Requirements**: clarify the skill's purpose, when it should trigger, inputs and outputs, and where it lives (project `.claude/skills/<name>/` or personal `~/.claude/skills/<name>/`).
2. **Structure**: create `<name>/SKILL.md` with YAML frontmatter (`name` matching the folder name in lowercase-hyphenated form, plus `description`). Add `references/`, `templates/` or `scripts/` only when needed.
3. **Author**: write a precise `description` (what it does and when to use it), and keep `SKILL.md` short, moving detail into reference files.
4. **Test**: check the structure (frontmatter parses, referenced files exist), check that prompts which should trigger it do and unrelated prompts don't, and check output quality against a checklist.
5. **Improve**: when auditing an existing skill, tighten the description, organization and instructions without changing its intended behavior unless approved.

For detailed steps, test commands, troubleshooting and a SKILL.md starter, read `references/skill-authoring.md`.

## Out of scope
- Creating art, music or audio assets directly (planning them, writing prompts for external AI tools and reviewing the results is fine).
- Publishing or store deployment.
- Non-skill Claude Code extensions (hooks, MCP servers, plugins).
