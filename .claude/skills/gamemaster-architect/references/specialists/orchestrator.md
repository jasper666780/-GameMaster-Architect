# AI Specialist Coordinator

Use this guide in Function A when a game needs assets from external AI tools (currently 3D models and textures/materials). GameMaster Architect is the coordinator: it chooses the specialist, writes and adapts the prompts, passes information between specialists, and reviews what comes back. The core rules in `SKILL.md` apply throughout.

## Contents
1. Integration status and honesty rules
2. Routing
3. Gathering requirements
4. Adapting prompts
5. Chaining specialists and handoffs
6. Reviewing returned assets
7. Reporting

---

## 1. Integration status and honesty rules

Every tool has exactly one status at a time:

| Status | Meaning | What Claude does |
|---|---|---|
| **Prompt workflow** (default) | Claude cannot run the tool. | Writes the prompt and settings; the user runs the tool and returns the result; Claude reviews it. |
| **Connected** | A matching MCP tool or API is available in this session **and** a real call has succeeded in this session. | May run the tool, after the user approves each generation. |
| **Not available** | The tool cannot be used (no access, not suitable). | Says so; offers another tool, the prompt workflow or a placeholder. |

Rules:
- Treat every tool as **Prompt workflow** unless it has been verified as Connected in this session. Never infer a connection from a tool's name, documentation or an API's existence.
- Never say an asset was generated, or describe its contents, unless a tool actually produced it and you have seen the result.
- Do not install anything, connect services or APIs, or ask for credentials or API keys without the user's explicit permission. Never write credentials into files.
- State pricing, credits, licensing and commercial-use terms as "verify with the provider". Do not present them as fact.
- Tool features change. If a feature named in a specialist file is not where the user expects it, say so and adapt; do not insist.

## 2. Routing

| Request mentions | Specialist | Guide | Prompts |
|---|---|---|---|
| 3D model, character, creature, enemy, prop, weapon, environment object, mesh, Tripo | 3D Model Generation | `references/specialists/3d-models.md` | `references/specialists/prompts/tripo-prompts.md` |
| Texture, material, PBR, albedo/base color, normal/roughness/metallic map, tileable, seamless, hand-painted | Texture & Material Generation | `references/specialists/textures-materials.md` | `references/specialists/prompts/texture-prompts.md` |
| A textured asset (e.g. "a sword for my game") | Both, in order: model, then texture | Both guides | Both prompt files |

Read only the files the request needs. Areas not listed here (animation, audio, etc.) are not available yet; say so rather than improvising a specialist.

## 3. Gathering requirements

Collect these before writing any prompt. Take them from the project first, and ask only for what is missing:

| Input | Where to find it |
|---|---|
| Engine and version | Project files (see `references/game-design.md` §3) |
| Art style, palette, camera view | The game design document's art direction, existing assets, or ask |
| Asset role and gameplay needs | The request and design doc (e.g. enemy must read clearly at distance) |
| Real-world size | Request, existing assets, or ask (state units) |
| Budgets | Platform and existing assets: poly count, texture resolution |
| Tool access | Which tools the user can use (account, plan) |

If style or engine is unknown and cannot be detected, ask before writing prompts. Prompts written without them usually need redoing.

## 4. Adapting prompts

Start from the closest prompt in the specialist's prompt file, then:
- **Style:** use the same style words for every asset in the project (copy them from the design doc), so assets look consistent.
- **Engine:** apply the export format, scale, axis and texture settings from the specialist guide for that engine.
- **Platform:** lower poly and texture budgets for mobile or web; say which budget you chose and why.
- **Gameplay:** add readability needs (silhouette, contrast with the background, team colors).
- Fill every `<...>` placeholder. Remove options that do not apply. Keep prompts short and concrete.
- Show the final prompt and recommended settings to the user in a code block so they can copy it.

## 5. Chaining specialists and handoffs

For multi-specialist work, run the specialists in dependency order: **model → texture → engine import**.

Between specialists, fill in `templates/asset-handoff-template.md`. The texture specialist builds its prompts from this record, not from memory. Record only facts you have: mark anything not yet checked as **Unknown**.

Before moving on, confirm with the user that the previous step's result is acceptable. Do not write texture prompts for a model that has not been reviewed, unless the user asks to plan both up front (then mark the texture prompts as provisional).

## 6. Reviewing returned assets

When the user returns a generated file or describes it:
1. Use the review checklist in the matching specialist guide.
2. Check only what you can actually inspect. You may read text-based data (for example the JSON part of a `.gltf`/`.glb`) with Python's standard library; do not install tools to inspect files.
3. List problems with a suggested fix for each: re-prompt (with the changed wording), fix in a 3D or image editor, or fix in engine import settings.
4. For in-engine checks, follow `references/game-design.md` §5 and §7 and use `templates/testing-checklist-template.md`.

## 7. Reporting

At each step, tell the user:
- Which specialist and tool were chosen, and the tool's integration status.
- The prompt(s) and settings, ready to copy.
- What has been generated (only what actually exists), what was reviewed, and what was **not** checked.
- The next step, and that you are waiting for their result or approval.
