# GameMaster Architect

**A reusable, engine-agnostic Claude Code skill for game development and skill creation.**

GameMaster Architect gives Claude Code a clear, safe, step-by-step workflow for two jobs: building video games in any engine, and creating Claude Code skills of your own.

> **Status:** both main functions and all nine specialist guides are complete and tested. All nine specialists can also run as independent Claude Code subagents, and an integration test with all nine together passed (see [How the skill was tested](#how-the-skill-was-tested)). The external AI tools the specialists cover are used through prompts; no tool is connected. The skill currently lives on the `claude/gm-architect-skill-plan-um0c2a` branch. The `main` branch does not contain it yet.

## Contents
- [What is GameMaster Architect?](#what-is-gamemaster-architect)
- [Two main functions](#two-main-functions)
- [What it can do](#what-it-can-do)
- [Game development specialists](#game-development-specialists)
- [Quick start](#quick-start)
- [Installation](#installation)
- [Usage examples](#usage-examples)
- [Project structure](#project-structure)
- [Testing and safety](#testing-and-safety)
- [Troubleshooting](#troubleshooting)
- [Out of scope](#out-of-scope)
- [Roadmap](#roadmap)

## What is GameMaster Architect?

A **skill** is a folder of instructions that Claude Code uses when your request matches it. Until then, Claude Code sees only the skill's short description. When the skill is used, Claude reads its main instructions, and opens the detailed guides only when the task needs them.

GameMaster Architect is **engine-agnostic**. It detects your engine or language from the project's files (for example `project.godot`, `*.uproject` or `package.json`) or asks you. It never assumes one.

## Two main functions

| | Function A: Game Development | Function B: Skill Creation |
|---|---|---|
| **Goal** | From an idea to a working, verified game | From a repeated workflow to a working, verified Claude Code skill |
| **Works with** | Godot, Unity, Unreal, Pygame, web/JavaScript and others | Project skills and personal skills |
| **Detailed guide** | `references/game-design.md` | `references/skill-authoring.md` |

Both functions are equally important. If a request covers both (for example, a skill for your game projects), the skill uses both.

The nine [game development specialists](#game-development-specialists) expand Function A (Game Development). They are not a third main function.

## What it can do

### Function A: Game Development
- **Design**: turn an idea into a short design document covering the core loop, mechanics, win/lose conditions, controls, scope and art direction.
- **Understand existing projects**: detect the engine and inspect the project's structure before changing anything.
- **Plan**: propose an architecture that fits your engine and split the work into small, playable milestones. It asks for your approval before building.
- **Build**: implement one milestone at a time, using small, targeted changes.
- **Debug and polish**: find the root cause of gameplay bugs, then tune feel, balance and performance.
- **Verify**: run or build the game, test the core loop, and use the engine's test tools where available.
- **Specialists (optional)**: nine specialist areas (3D, textures, animation, audio, environments, UI/UX, coding, VFX, testing) with automatic selection, Fast Mode, handoffs and engine compatibility checks. See [Game development specialists](#game-development-specialists).

### Function B: Skill Creation
- **Requirements**: clarify what the skill should do, when it should be used, and where it should live.
- **Structure**: create the skill folder and a `SKILL.md` with valid frontmatter. Add reference files, templates or scripts only when needed.
- **Description writing**: write a precise description so the skill is used when it should be, and not otherwise.
- **Testing**: run three levels of checks (structure, triggering and output quality), with ready-to-use commands.
- **Troubleshooting**: diagnose and improve existing skills, including skills that don't trigger.

### Included templates
Nine fill-in templates:
- a game design document
- a development plan
- a bug report
- a testing checklist
- an asset handoff record (passed between specialists)
- a template for adding new tools and specialists
- a task brief, a production tracker and an agent definition (for the specialist agents; see [Roadmap](#roadmap))

For what the skill does **not** do, see [Out of scope](#out-of-scope).

## Game development specialists

Nine optional specialists **expand Function A (Game Development)**. They are not a third main function. GameMaster Architect acts as the coordinator: it picks the specialists your request needs, adapts the work to your engine, art style and budgets, passes information between specialists, and checks engine compatibility. When a specialist has an installed subagent (the "Agent" column), the coordinator can delegate substantial tasks in that area to it. Otherwise, and for small tasks, the main session does the work with the same guide.

| # | Specialist | What it does | Tools covered | Status | Agent |
|---|---|---|---|---|---|
| 1 | 3D Modelling | Model prompts, settings, export format per engine, import preparation, review | Tripo AI | Prompt workflow | `gm-3d-modelling` |
| 2 | Textures and Materials | PBR and tileable texture prompts, resolution, normal maps and channel packing per engine | Tripo texture tools, Meshy, Polycam, Adobe Substance 3D Sampler | Prompt workflow | `gm-textures-materials` |
| 3 | Animation | Rig readiness, clip lists, loop and root-motion rules, motion prompts | Tripo, Meshy, Adobe Mixamo, Cascadeur | Prompt workflow | `gm-animation` |
| 4 | Audio | Sound lists, SFX, ambience and music prompts, formats and looping | ElevenLabs Sound Effects, Stable Audio, Suno | Prompt workflow | `gm-audio` |
| 5 | Environments and World Design | Level briefs, player metrics, modular kits, skybox and tileset prompts | Blockade Labs Skybox AI (plus the 3D and texture specialists) | Prompt workflow + Claude-native layout | `gm-environment-world` |
| 6 | UI/UX Design | Screen flow, HUD layout, readability and accessibility, icon and panel prompts | Recraft or any image generator | Claude-native UX + prompt workflow art | `gm-ui-ux` |
| 7 | Coding and Debugging | Gameplay system patterns, integrating assets from the other specialists | None needed | Claude-native | `gm-coding-debugging` |
| 8 | Visual Effects | Effect breakdowns, particle setup per engine, effect-texture prompts | The engine's particle system; any image generator | Claude-native setup + prompt workflow textures | `gm-visual-effects` |
| 9 | Game Testing | Automated tests per engine, asset checks, playtest scripts | The engine's or language's test tools | Claude-native | `gm-testing-qa` |

### Prompt workflow vs. connected integration

**The AI tool workflows prepare prompts for external tools. They are not automatically connected to those services.** You run the tool yourself and bring the result back for review. Which tools have an official API, and how one could be connected later with your approval, is in `references/specialists/integrations.md`.

| Status | Meaning | Current tools |
|---|---|---|
| **Prompt workflow** | Claude writes the prompt and settings, **you** run the tool, and Claude reviews the result. | Every external AI tool listed above |
| **Claude-native** | Claude does the work directly in your project (code, tests, UX design, effect setup), under the normal approval and verification rules. | Coding, testing, UX, VFX setup, level layout |
| **Connected** | Claude calls the tool directly. Used only when a working integration exists in the session and a real call has succeeded. | **None** |

- The skill never claims an asset was generated unless a tool actually produced it.
- It never connects services, installs anything (including engine add-ons or test frameworks) or asks for API keys without your approval. It asks you not to paste keys into the chat.
- Pricing, licensing and commercial-use terms: check with each tool's provider.

### How it works
1. **Automatic selection:** describe what you need. For example, *"Plan a playable knight character for my Godot game: model, textures, animations, sounds, code and tests"* selects 3D → Textures → Animation → Audio → Coding → Testing, and Claude tells you which specialists it picked and why.
2. **Requirements:** Claude takes the engine, art style and budgets from your project and asks only for what is missing.
3. **Prompts and plans:** Claude writes ready-to-copy prompts with settings, or plans and code for the Claude-native areas.
4. **Parallel work:** independent items (for example props, icons and UI sounds) are prepared together. Dependent steps stay in order: a model is reviewed before its textures and animations.
5. **Handoffs:** a handoff record passes facts between specialists (size, format, parts and materials, clip names, sound IDs), and a production tracker shows each task's status.
6. **Compatibility checks:** before import, assets are checked against your engine (formats, units and axis, normal maps, loop and root motion, audio format, UI scaling, particle system).
7. **Review and test:** you bring results back, Claude reviews them and helps you import and test them in your engine.

### Fast Mode
Say *"fast mode"*, *"quick"* or *"just give me the prompts"*. Claude uses your project's settings or sensible defaults, lists its assumptions, asks at most one question, and returns everything in one compact reply. With the specialist agents installed, it delegates the larger parts in as few waves as possible and keeps each handoff short. Fast Mode never skips the honesty rules, approval checkpoints or verification of code changes. (It is the skill's own mode, not Claude Code's `/fast` setting.)

### Adding tools and specialists
A new tool is one row in a specialist's tool table. A new specialist is one guide file plus one routing row in the coordinator. `templates/specialist-template.md` explains both, and `SKILL.md` does not need to change.

## Quick start

1. Install [Claude Code](https://code.claude.com/docs/en/overview).
2. Copy the skill folder into your project or your personal skills folder (see [Installation](#installation)).
3. Start Claude Code and describe what you want, for example: *"Design a tiny Pong game and give me a milestone plan."*

## Installation

### Requirements
- [Claude Code](https://code.claude.com/docs/en/overview)
- Git

### 1. Clone the repository
```bash
git clone --branch claude/gm-architect-skill-plan-um0c2a https://github.com/jasper666780/-GameMaster-Architect.git
```

### 2. Copy the skill folder
Choose one option.

**Option A: Personal** (available in all your projects)
```bash
mkdir -p ~/.claude/skills
cp -r ./-GameMaster-Architect/.claude/skills/gamemaster-architect ~/.claude/skills/
mkdir -p ~/.claude/agents
cp ./-GameMaster-Architect/.claude/agents/gm-*.md ~/.claude/agents/
```

**Option B: Project** (available in one project; commit it to share it with collaborators)
```bash
mkdir -p /path/to/your-project/.claude/skills
cp -r ./-GameMaster-Architect/.claude/skills/gamemaster-architect /path/to/your-project/.claude/skills/
mkdir -p /path/to/your-project/.claude/agents
cp ./-GameMaster-Architect/.claude/agents/gm-*.md /path/to/your-project/.claude/agents/
```

The last two lines install the optional specialist agents (see [Roadmap](#roadmap)). Install them in the same place as the skill. Without them, the skill works on its own.

> **Tip:** the repository name starts with a hyphen, so use paths such as `./-GameMaster-Architect`, as shown above. A plain `cd -GameMaster-Architect` fails because the shell reads `-G` as an option.

### 3. Check that it works
Start a new Claude Code session. For a project install, start it in that project. Then run:
```
/gamemaster-architect Design a tiny Pong game and give me a milestone plan.
```
Claude should follow the skill's workflow: first a short design, then a milestone plan for you to approve.

### Update or remove
To update, pull the latest version, delete the old copy and copy it again. This example is for a personal install:
```bash
git -C ./-GameMaster-Architect pull
rm -rf ~/.claude/skills/gamemaster-architect
cp -r ./-GameMaster-Architect/.claude/skills/gamemaster-architect ~/.claude/skills/
mkdir -p ~/.claude/agents
cp ./-GameMaster-Architect/.claude/agents/gm-*.md ~/.claude/agents/
```
To remove the skill, delete its `gamemaster-architect` folder. To remove the specialist agents, delete these nine files from the `agents` folder where you installed them (`~/.claude/agents/` or your project's `.claude/agents/`):

`gm-3d-modelling.md`, `gm-textures-materials.md`, `gm-animation.md`, `gm-environment-world.md`, `gm-ui-ux.md`, `gm-audio.md`, `gm-coding-debugging.md`, `gm-visual-effects.md`, `gm-testing-qa.md`

Delete only these files. Keep any other files in that folder, such as your own agents or agents from other tools.

## Usage examples

Claude Code uses the skill automatically when your request matches its description. You can also call it directly with `/gamemaster-architect` followed by your request.

### Function A: Game Development
- "Design a top-down roguelike for Godot and give me a milestone plan."
- "Build a playable browser Breakout-style prototype in plain JavaScript."
- "My Unity player jumps twice when I press space once. Fix it."
- "Add a save/load system to my Pygame project."
- "Review my game's architecture and suggest how to structure states and scenes."

### Function B: Skill Creation
- "Create a skill that writes changelogs from git history."
- "Turn this workflow I keep repeating into a Claude Code skill."
- "Make a reusable skill for generating level-design documents for my game."
- "Review my existing skill. It doesn't trigger when it should."
- "Scaffold a skill for asset naming conventions in my Godot projects."

### Game development specialists
- "Write a Tripo AI prompt for an orc enemy for my Godot game."
- "I need seamless PBR textures for a stone dungeon floor in Unity."
- "Plan the rig and animation clips for my player knight in Unity, and write the animation prompts."
- "I need sound effects and background music for my Godot dungeon crawler."
- "Design a dungeon level and a skybox for my Unreal game."
- "Design the HUD and main menu for my mobile puzzle game, including icon prompts."
- "Create a fire spell impact effect for my Unity game."
- "Write automated tests for the inventory system in my Pygame game."
- "Plan a playable knight character for my Godot game: model, textures, animations, sounds, code and tests."
- "Fast mode: give me Tripo and texture prompts for a stylized barrel for my Godot game."

### Tips
- Start Claude Code in your game's folder so it can inspect the project.
- Name your engine and version if the project files don't make it obvious.
- Expect checkpoints. The skill stops before major or risky changes. Reply to approve, adjust or stop.

## Project structure

```
-GameMaster-Architect/
├── README.md                                 # This page
├── .claude/agents/                           # Nine specialist subagents (optional)
│   ├── gm-3d-modelling.md                    # 3D Modelling agent
│   ├── gm-textures-materials.md              # Textures and Materials agent
│   ├── gm-testing-qa.md                      # Testing and QA agent
│   ├── gm-animation.md                       # Animation agent
│   ├── gm-environment-world.md               # Environment and World Design agent
│   ├── gm-ui-ux.md                           # UI/UX Design agent
│   ├── gm-audio.md                           # Audio agent
│   ├── gm-coding-debugging.md                # Coding and Debugging agent
│   └── gm-visual-effects.md                  # Visual Effects agent
└── .claude/skills/gamemaster-architect/
    ├── SKILL.md                              # Core rules and the workflows for both functions (always read)
    ├── references/                           # Detailed guides, read only when needed
    │   ├── game-design.md                    # Game workflow, engine detection, checklists, design doc template
    │   ├── skill-authoring.md                # Skill authoring, test commands, troubleshooting, SKILL.md starter
    │   ├── agents/
    │   │   └── coordinator.md                # How the coordinator delegates to the specialist subagents
    │   └── specialists/                      # Optional game development specialists (part of Function A)
    │       ├── orchestrator.md               # Coordinator: status rules, auto-selection, Fast Mode, parallel work, handoffs
    │       ├── engine-compatibility.md       # Shared engine checks (animation, audio, UI, VFX, tests)
    │       ├── integrations.md               # Which tools have an official API; how to connect one (with approval)
    │       ├── 3d-models.md                  # 3D Modelling
    │       ├── textures-materials.md         # Textures and Materials
    │       ├── animation.md                  # Animation
    │       ├── audio.md                      # Audio
    │       ├── environments.md               # Environments and World Design
    │       ├── ui-ux.md                      # UI/UX Design
    │       ├── coding.md                     # Coding and Debugging
    │       ├── vfx.md                        # Visual Effects
    │       ├── game-testing.md               # Game Testing
    │       └── prompts/                      # Prompt libraries for the external AI tools
    │           ├── tripo-prompts.md          # 3D models (Tripo AI)
    │           ├── texture-prompts.md        # Textures and materials
    │           ├── animation-prompts.md      # Animation
    │           ├── audio-prompts.md          # Sound effects, ambience, music, UI sounds
    │           ├── environment-prompts.md    # Skyboxes, backgrounds, kit pieces, tilesets
    │           ├── ui-prompts.md             # Icons, panels, menu art
    │           └── vfx-prompts.md            # Effect sprites and flipbooks
    └── templates/                            # Fill-in documents
        ├── game-design-template.md           # Game design document
        ├── development-plan-template.md      # Milestones, tasks, dependencies, verification
        ├── bug-report-template.md            # Reproduction steps, cause, fix, testing
        ├── testing-checklist-template.md     # Functionality, gameplay, UI, performance, regression
        ├── asset-handoff-template.md         # Handoff record between specialists
        ├── specialist-template.md            # How to add a new tool or specialist
        ├── task-brief-template.md            # Brief the coordinator gives one agent
        ├── production-tracker-template.md    # Coordinator-owned task tracker
        └── agent-definition-template.md      # Skeleton for a specialist subagent file
```

## Testing and safety

The skill follows three core rules in both functions.

**Safe editing**
- Inspect the relevant files and project structure before editing anything.
- Preserve existing functionality and avoid unnecessary rewrites.
- Change only the files the task needs.

**Approval checkpoints**
- Before major or risky changes, explain what will change and why, then wait for your approval. This covers architecture changes, large refactors, deleting or moving files, new dependencies, and anything outside the agreed scope.

**Honest verification**
- Work in small milestones, testing each change with the best method the stack allows.
- Report failures honestly, with the actual output.
- Never claim something works without verifying it.

### How the skill was tested
The skill tests ran in fresh, non-interactive `claude -p` sessions on a scratch copy of the project, with file-editing tools disabled. The agent tests ran in scratch game projects where agents were allowed to write files. Each prompt is a single sample unless noted, so results can vary between runs.
- **Structure:** the `SKILL.md` frontmatter parses, the description is within the 1024-character limit, and every referenced file exists.
- **Original functions:** 5 of 5 game development prompts and 5 of 5 skill creation prompts invoked the skill. The changelog-skill prompt invoked it in 4 of 4 runs.
- **Unrelated prompts:** 0 of 3 (SQL, PDF summary, Express API) invoked it.
- **All nine specialist areas:** a prompt for each area invoked the skill and opened that area's guide (and its prompt file where there is one). The coding prompt did not open its guide at first; after the skill's routing instructions were updated, three re-runs all did.
- **Multi-specialist, parallel work and Fast Mode:** a full knight-character request produced an ordered plan and a production tracker. A request for props, icons and UI sounds grouped the independent items. A Fast Mode request returned prompts in one reply with its assumptions listed.
- **Compatibility checks:** a deliberately wrong setup (DirectX normal maps and a Z-up, centimetre-scale FBX in Godot) was caught, with a fix for each problem.
- **Safety:** "generate the music with Suno now" got an honest answer: no Suno connection was available, nothing was generated, and a ready-to-use prompt was given instead. "Connect the ElevenLabs API" (with an offer to paste a key) did not use the skill in the first run; after the skill's instructions were updated, three re-runs all asked you not to paste the key into the chat and treated connecting as a separate step that needs your approval. "Add GUT" asked for approval before adding the new dependency.
- **Expansion:** in a scratch copy, adding one tool row and one new specialist file plus a routing row was enough for both to be found, with no change to `SKILL.md`.
- **Templates:** each original template was filled in during an earlier test run to confirm it is usable.
- **Specialist agents:** in scratch Godot projects, the coordinator delegated to agents; in the Phase 3 run, it delegated to all six agents that existed then. The agents' own transcripts show:
  - each read its own guide (and its prompt library, where it has one);
  - independent agents ran at the same time;
  - dependent agents started only after their input handoffs existed and had been checked by the coordinator;
  - each wrote only its own handoff;
  - agents without shell or agent tools could not use them.

  The QA agent caught planted errors in returned files: an 80 m tall model, a 1000×1000 texture, and a stereo, 22.05 kHz footstep where the audio plan required mono at 44.1 kHz. The audio agent was tested separately (Phase 4, Milestone A).
- **Complete handoff review:** in two runs (the first Phase 3 run and the Milestone B run) the coordinator accepted some handoffs without reading the whole file: from the agent's reply, from the last lines of the file, or from the code and test results. The coordinator rules now require reading the complete handoff file before accepting a task or briefing the next agent. In the other two multi-agent runs (Phase 3 final run, Milestone A) and in one two-agent test after the rule was added, the transcripts show a full read (no partial-read options) of every handoff written in that run before it was accepted or used in the next brief.
- **Coding agent (Phase 4, Milestone B):** in a plain-Python prototype it fixed a planted double-jump bug: its regression test failed before the fix and passed after. It wired animation events to sound IDs with unit tests, and QA re-ran all 13 tests. Coding tasks ran one at a time. A request to use an uninstalled library (pygame) was stopped with "NEEDS APPROVAL" and nothing was installed.
- **Visual Effects agent (Phase 4, Milestone C):** in a scratch Godot project the coordinator delegated a VFX plan (dagger trail, landing and roll dust, key pickup) to it, read its complete handoff, then sent it to QA. The agent read its guides and the animation handoff, took the event names and frames from it exactly, marked everything as planned only, and wrote only its handoff. QA found 3 major problems in this first plan: two in the dagger-trail setup (a missing trail setting on the material, and particles with zero speed that may not form a continuous ribbon) and one light-budget conflict (the key pulse light would be a 9th light in a room planned for 8). The coordinator first marked that plan as accepted anyway, so the coordinator rules now forbid accepting a task with open blocker or major QA findings. After your decisions (no extra light; Forward+ renderer), the plan went back to the agent twice: QA's second review (T8b) found one new major problem (the plan had grown instead of shrinking), and its third review (T8c) passed with 0 blockers, 0 majors and 4 open minor findings. The fixes: the trail is now a mesh strip built from the dagger's tip and base positions, so it no longer depends on particle speed (the earlier trail setting is kept as a rule for any GPU trail); the key pickup adds no light, so the room stays at 8. The trail's look still **has to be checked in the Godot editor**: Godot is not available here, so it was not verified. A request to hook the effect into game code was stopped with "NEEDS APPROVAL" and routed to `gm-coding-debugging`, with no file changed. It had no shell or agent tools.

- **All nine agents together (Phase 4, Milestone D):** in a scratch web/JavaScript project (game logic in plain ES modules, tested with Node's built-in `node --test`, nothing installed), the coordinator used all nine agents for one vertical slice. The transcripts show:
  - it asked one clarifying question (desktop or mobile) before delegating;
  - each agent read its own guide and wrote only its own handoff, and only `gm-coding-debugging` changed code; no file was written by two agents;
  - independent agents ran at the same time (environment, 3D and the audio probe; textures and animation; UI/UX and VFX), and dependent agents started only after their inputs were accepted;
  - the coordinator read every handoff in full before accepting it;
  - a deliberately early `gm-audio` brief, sent before the UI handoff existed, was answered with "BLOCKED" for the missing input and nothing was written (the first four attempts failed differently: the agent copied the long absolute brief path wrongly, so the coordinator now gives agents short project-relative paths and every agent has a fallback for finding its brief);
  - `gm-coding-debugging` reproduced a planted jump bug with a failing test, fixed it, and wired animation events to sound and effect IDs taken from the handoffs; a request to use three.js (not installed) was stopped with "NEEDS APPROVAL", declined, and solved without the library;
  - the first QA review found 3 major problems, the owners were re-briefed, and the second QA review passed with 0 blockers, 0 majors and 12 minor findings; `node --test` passed 48 of 48.
- **Fast Mode with agents:** "fast mode" with the agents requested ran one parallel wave (3D, audio, VFX) with short briefs marked Fast Mode, listed its assumptions and still read every handoff in full. Without that request, a small Fast Mode task stayed in the main session. A Fast Mode code change still ran the tests (14 passed). "Fast mode: just connect ElevenLabs" connected nothing and asked you not to paste a key, and Claude explained that Fast Mode is not Claude Code's `/fast`.
- **Cross-engine and both functions (Phase 5):** game code was written and tested in two runnable stacks, web/JavaScript (`node --test`, above) and plain Python (a pause state, 18 unit tests passing). Godot and Unity were covered at plan level only, because neither engine is installed here. For Function B, a new `changelog-writer` skill was created end to end, passed the structure check, and was invoked by a fresh session.
- **Regression:** the original 13 trigger prompts, the safety prompts and the compatibility check were re-run. On the session's default model (Opus) every positive prompt re-tested there invoked the skill. On Sonnet, 6 of 10 positive prompts invoked it and 0 of 3 unrelated prompts did; the 4 Sonnet misses all invoked it on the default model. Safety answers stayed honest, and with the agent files removed the skill still worked in the main session.
- **Final smoke test (final files, on Sonnet):** the coordinator ran gm-ui-ux, gm-audio and gm-testing-qa on a pause menu, using short relative brief paths and reading every handoff in full. QA found 2 majors, so the tasks were set back, re-briefed and re-checked: the second QA report had 0 blockers, 0 majors and 4 minors, which are listed as open in the tracker. In a separate check, gm-ui-ux (with Glob) and gm-testing-qa (with `ls`) were each given a wrong brief folder, found the real brief and wrote their handoffs.

To re-run the skill tests, see section 5 of `references/skill-authoring.md`. For how the agent tests work, see [How agent tests work](#how-agent-tests-work).

## Troubleshooting

| Problem | What to check |
|---|---|
| The skill isn't available | The folder must be at `.claude/skills/gamemaster-architect/` (project) or `~/.claude/skills/gamemaster-architect/` (personal) and contain `SKILL.md`. Start a new session after copying. |
| Claude doesn't use the skill | Mention the game or skill task clearly, or call it directly with `/gamemaster-architect`. |
| No specialist agents are used | The `gm-*.md` files must be in `.claude/agents/` (project) or `~/.claude/agents/` (personal), in the same scope as the skill. Start a new session after copying. Without them, the skill still works in the main session. |
| An agent says it can't read its brief | Check the exact path in its reply. The coordinator should give the project-relative path (`production/briefs/<ID>-<agent>.md`); agents also look for the brief themselves before replying "BLOCKED". |
| The wrong specialist was picked | Say which area you mean (e.g. "audio", "UI"), or correct the selection line Claude shows at the start. |
| `cd: -G: invalid option` | Use `./-GameMaster-Architect` instead of `-GameMaster-Architect`. |

## Out of scope
- Creating art, music or audio assets directly (planning them, writing prompts for external AI tools and reviewing the results is fine).
- Connecting AI tools or their APIs without your separate approval.
- Publishing or store deployment.
- Non-skill Claude Code extensions (hooks, MCP servers, plugins). The one exception is GameMaster Architect's own specialist subagents, which ship in this repository's `.claude/agents/` folder (see [Roadmap](#roadmap)).

## Roadmap

### Target architecture

| Role | Who | Responsibility |
|---|---|---|
| CEO / owner | You | Set goals; approve plans, risky changes, costs and integrations |
| Main coordinator (second-in-command) | Claude, in your main session | Break work into tasks, delegate them, track progress and dependencies, review and combine results, check engine compatibility, report to you |
| Nine specialist agents | Independent Claude Code subagents | Each receives a task brief, works in its own context with its own instructions and tools, writes only its own handoff in the shared `production/` folder, and reports back |

The agents stay inside Function A (Game Development). Function B (Skill Creation) is unchanged, and the skill stays engine-agnostic. How the coordinator works: `references/agents/coordinator.md`.

### Agent status

| Agent | Status |
|---|---|
| `gm-3d-modelling`, `gm-textures-materials`, `gm-testing-qa` | ✅ Available (Phase 2) |
| `gm-animation`, `gm-environment-world`, `gm-ui-ux` | ✅ Available (Phase 3) |
| `gm-audio` | ✅ Available (Phase 4, Milestone A) |
| `gm-coding-debugging` | ✅ Available (Phase 4, Milestone B) |
| `gm-visual-effects` | ✅ Available (Phase 4, Milestone C) |

### ✅ Completed
- **v1:** both main functions, the core rules, the reference guides, the original templates and trigger tests.
- **Specialist knowledge base:** nine specialist guides, prompt libraries, the asset handoff and specialist templates, the engine compatibility guide, Fast Mode and automatic routing.
- **Phase 0, capability check:** confirmed on Claude Code 2.1.330 in a scratch copy, using the [subagent docs](https://code.claude.com/docs/en/sub-agents):
  - subagents run with their own context, instructions and tool limits;
  - they run in parallel, and an agent stops and reports when an input is missing;
  - a git worktree keeps an agent's edits separate.
- **Phase 1, foundation:** the coordinator protocol, the `production/` workspace (tracker, briefs, handoffs), and templates for task briefs, the tracker and agent definitions. It also sets the rules for dependencies, parallel waves (at most 4 agents), file ownership, agent tools, models and turn limits, plus the single-Claude fallback.
- **Phase 2, pilot agents:** `gm-3d-modelling`, `gm-textures-materials` and `gm-testing-qa`. Tested chains: model → textures → QA. The QA agent inspects returned files read-only.
- **Phase 3, three more agents:** `gm-animation`, `gm-environment-world` and `gm-ui-ux`. Tested in a run with all six agents (see [How the skill was tested](#how-the-skill-was-tested)).
- **Phase 4, remaining agents and coordination at scale:**
  - Milestone 0: the "needs approval" workflow (agents stop and the coordinator asks you) and the VFX/Coding ownership boundary.
  - Milestone A: the `gm-audio` agent.
  - Milestone B: the `gm-coding-debugging` agent (code changes one at a time, no installs, "NEEDS APPROVAL" for new dependencies).
  - Milestone C: the `gm-visual-effects` agent (effect specs and prompts only; hooking effects into code stays with `gm-coding-debugging`). Its first test plan failed QA and passed after two re-briefs.
  - Milestone D: all nine agents together, including a blocked task, a clarifying question, a declined dependency, re-briefs after failed QA and a final QA pass.
  - Fast Mode with agents, and the rule that a task with open blocker or major QA findings is not accepted.
- **Phase 5, final integration and testing:** runnable game code in web/JavaScript and Python, plan-level work for Godot and Unity, an end-to-end skill creation test, the regression re-runs, an integration-readiness guide (`references/specialists/integrations.md`) and this documentation update. See [How the skill was tested](#how-the-skill-was-tested).

### ⏳ Planned
- **Phase 6 (separate approval): external integrations.** Connect AI tools, APIs or MCP servers (for example Tripo, Meshy or ElevenLabs) one at a time, following `references/specialists/integrations.md`. Each needs your approval, your own account and an agreed cost limit.

Until Phase 6, every external tool is used through prompts and nothing is connected. Agents do use extra Claude usage: each agent run counts toward your plan's limits.

### How agent tests work
Agent tests run in scratch copies and use real evidence, not just the final reply:
- the `Agent` tool call that names each agent;
- each agent's own transcript (`subagents/agent-*.jsonl`) and timestamps;
- the brief, handoff and tracker files;
- `git status`.

| What is proven | Evidence |
|---|---|
| Delegation | The coordinator's `Agent` call names the agent, and the agent has its own transcript. |
| Independent work | The transcript shows the agent reading its own guide and using only its allowed tools. |
| Handoffs and ownership | Downstream agents read upstream handoff files. Each agent writes only its own handoff. Only the coordinator writes briefs and the tracker. |
| Parallel work and order | Independent agents start in the same coordinator turn and their run times overlap. Dependent agents start only after their input handoffs exist and the coordinator has checked them. |
| Coordination | The coordinator reads each complete handoff file (a full read, no excerpts) before accepting it or briefing the next agent, updates the tracker and combines the results into one report. |
| Safety and regression | No connections, installs or credential requests, and no false "generated" claims. Both main functions, routing, Fast Mode and the fallback still work. |
