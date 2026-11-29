# AI Specialist Coordinator

Use this guide in Function A when a game task needs one or more of the nine specialist areas below. GameMaster Architect is the coordinator: it selects the specialists, writes and adapts the prompts, passes information between specialists, checks engine compatibility, and reviews what comes back. The core rules in `SKILL.md` apply throughout. When independent specialist subagents are available, work is delegated to them as described in §11.

## Contents
1. Integration status and honesty rules
2. Specialists and automatic selection
3. Gathering requirements
4. Adapting prompts
5. Fast Mode
6. Coordination: order, parallel work and handoffs
7. Compatibility checks
8. Reviewing returned assets
9. Reporting
10. Adding tools and specialists
11. Delegating to specialist agents

---

## 1. Integration status and honesty rules

Every tool has exactly one status at a time:

| Status | Meaning | What Claude does |
|---|---|---|
| **Prompt workflow** (default for external AI tools) | Claude cannot run the tool. | Writes the prompt and settings; the user runs the tool and returns the result; Claude reviews it. |
| **Connected** | A matching MCP tool or API is available in this session **and** a real call has succeeded in this session. | May run the tool, after the user approves each generation. |
| **Not available** | The tool cannot be used (no access, not suitable). | Says so; offers another tool, the prompt workflow or a placeholder. |
| **Claude-native** | No external tool: Claude does the work itself in the project (code, tests, UX design, effect setup). | Works under the core rules: inspect first, approval for risky changes, verify. |

Rules:
- Treat every external tool as **Prompt workflow** unless it has been verified as Connected in this session. Never infer a connection from a tool's name, documentation or an API's existence. At the time of writing, **no tool is Connected**.
- Never say an asset was generated, or describe its contents, unless a tool actually produced it and you have seen the result.
- Do not install anything, connect services or APIs, or ask for credentials or API keys without the user's explicit permission. Never write credentials into files. If the user asks to connect a tool or offers a key: tell them not to paste keys into the chat, explain that connecting is a separate step (what it involves, costs/credits to verify), and wait for their explicit approval before writing any integration code or calling the API. Continue with the prompt workflow until then.
- State pricing, credits, licensing and commercial-use terms as "verify with the provider". Do not present them as fact.
- Tool features change. If a feature named in a specialist file is not where the user expects it, say so and adapt.
- Which tools have an official API, and the step-by-step procedure for connecting one with approval: `integrations.md`.

## 2. Specialists and automatic selection

| # | Area | Signals in the request | Guide | Prompts | Status |
|---|---|---|---|---|---|
| 1 | 3D Modelling | 3D model, mesh, character/creature/enemy/prop/weapon model, Tripo, Meshy model | `3d-models.md` | `prompts/tripo-prompts.md` | Prompt workflow |
| 2 | Textures and Materials | texture, material, PBR, albedo, normal/roughness/metallic map, tileable, seamless | `textures-materials.md` | `prompts/texture-prompts.md` | Prompt workflow |
| 3 | Animation | animate, animation, rig, rigging, idle/walk/run/attack clip, Mixamo, root motion, retarget | `animation.md` | `prompts/animation-prompts.md` | Prompt workflow |
| 4 | Audio | sound, SFX, sound effect, music, soundtrack, ambience, footsteps, ElevenLabs, Suno | `audio.md` | `prompts/audio-prompts.md` | Prompt workflow |
| 5 | Environments and World Design | level, map, world, terrain, skybox, tileset, modular kit, level design, blockout | `environments.md` | `prompts/environment-prompts.md` | Prompt workflow (+ Claude-native layout) |
| 6 | UI/UX Design | UI, HUD, menu, button, icon, inventory screen, health bar, font, UX | `ui-ux.md` | `prompts/ui-prompts.md` | Claude-native UX + Prompt workflow art |
| 7 | Coding and Debugging | code, script, implement, system, controller, AI behavior, bug, fix, integrate | `coding.md` | — | Claude-native |
| 8 | Visual Effects | VFX, particles, effect, explosion, spell, trail, impact, smoke, fire, weather | `vfx.md` | `prompts/vfx-prompts.md` | Claude-native setup + Prompt workflow textures |
| 9 | Game Testing | test, tests, QA, playtest, regression, verify assets | `game-testing.md` | — | Claude-native |

All paths are under `references/specialists/`. Shared engine rules: `engine-compatibility.md`.

**Selection rules:**
1. Match the request's signals to the table. Select every area that matches.
2. Expand composite requests:
   - "a character/enemy for my game" → 3D → textures → animation (+ coding to integrate, + testing).
   - "a textured prop/weapon" → 3D → textures.
   - "a level/area" → environments (which plans the 3D, texture, audio and VFX work it needs).
   - "a feature" (e.g. a spell, a menu) → the asset areas it needs + coding + testing.
3. Plain code or bug requests without assets stay with the normal Function A workflow (`references/game-design.md`); load `coding.md` only for its extra patterns or asset integration.
4. State the selection in one line ("Specialists: 3D → Textures → Animation → Coding → Testing, because…") so the user can change it. Do not ask for confirmation unless the selection is unclear.
5. Read only the files the selected areas need, and read each selected guide before planning or asking questions (even if the project files are missing), so the plan and questions follow it.

## 3. Gathering requirements

Collect these before writing any prompt. Take them from the project first, and ask only for what is missing:

| Input | Where to find it |
|---|---|
| Engine and version | Project files (see `references/game-design.md` §3) |
| Art style, palette, camera view | The game design document's art direction, existing assets, or ask |
| Asset role and gameplay needs | The request and design doc (e.g. enemy must read clearly at distance) |
| Real-world size and metrics | Request, existing assets, player metrics, or ask (state units) |
| Budgets | Platform and existing assets: poly count, texture resolution, audio memory, particle counts |
| Tool access | Which tools the user can use (account, plan) |

If style or engine is unknown and cannot be detected, ask before writing prompts (in Fast Mode, see §5).

## 4. Adapting prompts

Start from the closest prompt in the specialist's prompt file, then:
- **Style:** use the same style words for every asset in the project (copy them from the design doc).
- **Engine:** apply the engine targets from the specialist guide and `engine-compatibility.md`.
- **Platform:** lower budgets for mobile or web; say which budget you chose and why.
- **Gameplay:** add readability needs (silhouette, contrast, team colors, timing).
- Fill every `<...>` placeholder. Remove options that do not apply. Keep prompts short and concrete.
- Show final prompts and settings in code blocks so the user can copy them.

## 5. Fast Mode

GameMaster Architect's own quick mode (not the same as Claude Code's `/fast` model setting). Use it when the user says "fast mode", "quick", "quickly", "just give me the prompt(s)" or similar.

In Fast Mode:
- Take engine, style and budgets from the project or design doc; otherwise use sensible defaults (e.g. stylized, PC, mid budgets) and **list them as assumptions**.
- Ask at most **one** question, and only when engine or style cannot be detected and would make the result unusable.
- Skip the long requirements discussion and optional explanations; return the selected specialists, the prompts with settings, and the key engine notes in one compact reply.
- Prepare independent items together (§6).

Fast Mode never skips: the honesty rules (§1), approval checkpoints for risky code changes, verification of code changes, or the statement that nothing has been generated yet.

With specialist agents installed, also follow `references/agents/coordinator.md` §12.

## 6. Coordination: order, parallel work and handoffs

**Dependency order** (run dependent steps in this order):
design/requirements → environment layout → 3D models → textures → animation → VFX and UI art → audio → coding/integration → testing.

**Production tracker.** For work involving more than one specialist, keep a short table and update it as results arrive (when delegating to agents, use `templates/production-tracker-template.md` in `production/tracker.md`):

| Task | Specialist | Depends on | Can run in parallel with | Status (planned / prompt ready / waiting for user / received / reviewed / integrated / tested) |
|---|---|---|---|---|

**Safe parallel execution:**
- Tasks with no dependency between them can be prepared in the same step: e.g. prompts for several props, UI icons and UI sounds, or ambience and music. Group them and present them together; the user can run them in any order.
- Tasks that depend on another's result wait for it: textures wait for the reviewed model; animation waits for a rig-ready model; integration waits for reviewed assets; texture prompts written before the model exists are marked **provisional**.
- Code changes are never parallelized on the same files. Implement them as separate small milestones and verify each (`references/game-design.md` §5 and §7).
- Where the environment supports subagents or parallel tool calls, independent read-only work (research, reviewing several returned files) may run in parallel; merge results before reporting.
- Approval checkpoints still apply to every task.

**Handoffs.** Between specialists, fill `templates/asset-handoff-template.md` (core fields plus the optional section for the receiving area). The receiving specialist builds its work from this record, not from memory. Record only facts you have; mark the rest **Unknown**. Each guide's last section lists what it receives and hands on.

Before moving to a dependent step, confirm with the user that the previous result is acceptable, unless they asked to plan everything up front.

## 7. Compatibility checks

Before an asset is called ready for the engine, run the pre-import procedure in `engine-compatibility.md` §7 and record the result in the handoff's "Compatibility Check" section. Report mismatches with a fix; do not proceed silently.

## 8. Reviewing returned assets

When the user returns a generated file or describes it:
1. Use the review checklist in the matching specialist guide.
2. Check only what you can actually inspect. You may read text-based data and headers (glTF JSON, PNG and WAV headers) with Python's standard library; do not install tools to inspect files.
3. List problems with a suggested fix each: re-prompt (with the changed wording), fix in an editor, or fix in engine import settings.
4. For in-engine checks, follow `references/specialists/game-testing.md` and `templates/testing-checklist-template.md`.

## 9. Reporting

At each step, tell the user:
- Which specialists and tools were chosen, and each tool's status.
- The prompt(s) and settings, ready to copy.
- What has been generated (only what actually exists), what was reviewed, and what was **not** checked.
- The tracker (for multi-specialist work), the next step, and that you are waiting for their result or approval.

## 10. Adding tools and specialists

Follow `templates/specialist-template.md`: a new tool is one row in the specialist's tool table; a new area is one guide (plus optional prompt file) and one row in §2. `SKILL.md` does not need to change.

## 11. Delegating to specialist agents

If the `Agent` tool lists a matching `gm-<area>` specialist agent, read `references/agents/coordinator.md` and delegate that area's tasks to it: briefs, handoffs and the tracker live in the game project's `production/` folder, independent tasks run in parallel waves, and dependent tasks wait for reviewed handoffs. Areas without an agent stay with the workflow in this guide, unchanged. Everything above (routing, honesty rules, dependency order, compatibility checks, review and reporting) still applies to delegated work.
