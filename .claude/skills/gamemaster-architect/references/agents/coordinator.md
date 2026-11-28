# Specialist Agent Coordinator

Use this guide in Function A when work should be delegated to **independent specialist subagents** (real Claude Code subagents, each with its own context, instructions and tools). It extends `references/specialists/orchestrator.md`: routing, dependency order, honesty rules (§1), handoffs and compatibility checks still come from there. The core rules in `SKILL.md` apply to the coordinator and to every agent.

## Contents
1. Roles
2. When to delegate (and the fallback)
3. Agent roster
4. The production workspace
5. Delegating a task
6. Dependencies and parallel waves
7. Ownership and conflict prevention
8. Reviewing and combining results
9. Agent safety, tools, models and turn limits
10. Usage and cost
11. Verification evidence
12. Fast Mode with agents

---

## 1. Roles

| Role | Who | Does |
|---|---|---|
| CEO / owner | The user | Sets goals; approves plans, risky changes, new dependencies, costs and integrations |
| Coordinator | Claude in the main session | Plans tasks, writes briefs, delegates, tracks progress and dependencies, reviews, merges and combines results, checks compatibility, reports to the user |
| Specialist agent | A `gm-<area>` subagent | Does exactly one assigned task from its brief, writes only its allowed outputs and its handoff, then reports back |

Only the coordinator talks to the user, plans, updates the tracker, merges work and decides what happens next. Agents never delegate to other agents.

## 2. When to delegate (and the fallback)

Delegate a task to an agent only when **all** of these are true:
- The `Agent` tool is available and lists the matching `gm-<area>` agent type.
- The task is substantial enough to benefit from a separate context (not a one-line answer or a tiny edit).
- The user has not asked to keep the work in the main session.

Otherwise use the single-Claude workflow in `references/specialists/orchestrator.md`, exactly as before. Mixing is fine: delegate the areas whose agents exist, handle the rest in the main session, and say which is which.

Say the plan in one line before delegating, e.g. "Delegating: T1 gm-3d-modelling → T2 gm-textures-materials; T3 gm-audio in parallel."

## 3. Agent roster

| Area | Agent name | Guide (`references/specialists/`) | Prompts (`prompts/`) | Status |
|---|---|---|---|---|
| 3D Modelling | `gm-3d-modelling` | `3d-models.md` | `tripo-prompts.md` | Available (Phase 2 pilot) |
| Textures and Materials | `gm-textures-materials` | `textures-materials.md` | `texture-prompts.md` | Available (Phase 2 pilot) |
| Animation | `gm-animation` | `animation.md` | `animation-prompts.md` | Available (Phase 3) |
| Environment and World Design | `gm-environment-world` | `environments.md` | `environment-prompts.md` | Available (Phase 3) |
| Audio | `gm-audio` | `audio.md` | `audio-prompts.md` | Available (Phase 4) |
| Coding and Debugging | `gm-coding-debugging` | `coding.md` | — | Available (Phase 4) |
| UI/UX Design | `gm-ui-ux` | `ui-ux.md` | `ui-prompts.md` | Available (Phase 3) |
| Visual Effects | `gm-visual-effects` | `vfx.md` | `vfx-prompts.md` | Available (Phase 4) |
| Testing and Quality Assurance | `gm-testing-qa` | `game-testing.md` | — | Available (Phase 2 pilot) |

Agents are defined with `templates/agent-definition-template.md`. Until an agent file exists, its area uses the fallback (§2). Update the Status column when an agent is added.

Agent files live in `.claude/agents/` (project) or `~/.claude/agents/` (personal). Install them in the same scope as the skill so they can find the guides. The prompt agents cannot open binary files, so file inspection (models, images, audio) is always a `gm-testing-qa` task. Agents can also be used directly (e.g. "use gm-3d-modelling to write a Tripo prompt for…"): with no brief they treat the request as the brief and return the result in their reply.

**VFX and Coding boundary.** `gm-visual-effects` owns effect specifications and any new effect resource files explicitly listed in its brief. Integrating or hooking effects into existing game code (spawning, triggers, pooling) belongs to `gm-coding-debugging`.

## 4. The production workspace

Shared files live in a `production/` folder **in the user's game project** (not in the skill folder):

```
production/
├── tracker.md                 # Coordinator only (templates/production-tracker-template.md)
├── briefs/<ID>-<agent>.md     # Coordinator only (templates/task-brief-template.md)
├── handoffs/<ID>-<agent>.md   # Only the owning agent (templates/asset-handoff-template.md + Result)
└── qa-tmp/                    # gm-testing-qa's temporary scripts only; must be empty when QA finishes
```

- Task IDs are `T1`, `T2`, …; a retry keeps its ID and adds a letter (`T2b`).
- Assets, code and tests go to the project's normal folders, as listed in each brief's "Allowed outputs".
- Before creating `production/` the first time, tell the user, and ask whether to commit it or add it to `.gitignore`.

## 5. Delegating a task

1. Plan the tasks and their dependencies (§6); write them into the tracker.
2. Write one brief per task from `templates/task-brief-template.md`. Agents do **not** see the coordinator's conversation, so the brief must contain everything: goal, project facts (engine, style, budgets), input handoffs, **absolute paths** to the guide and prompt file, allowed outputs, done criteria and turn budget.
3. Call the `Agent` tool with `subagent_type` set to the agent name and a short prompt: "Do task <ID>. Your brief is production/briefs/<ID>-<agent>.md." Use the path relative to the project root (agents start in the project folder): long absolute paths are easy for an agent to copy wrongly. If an agent reports that it cannot read its brief, check the exact path it used before re-briefing.
4. Set the task to "running" in the tracker; when the agent returns, set "returned" and review it (§8). Agents may run in the background: then the coordinator is notified when each one finishes. Wait for those notifications; do not do the agent's work meanwhile. Agents that must run commands (`gm-coding-debugging`, `gm-testing-qa`) may be refused commands that would need a permission prompt when they run in the background; if one reports such a denial, re-run it in the foreground.

## 6. Dependencies and parallel waves

- Use the dependency order in `orchestrator.md` §6: design → environment layout → 3D models → textures → animation → VFX and UI art → audio → coding/integration → testing.
- A task starts only when **every** input handoff exists **and** the coordinator has reviewed and accepted it ("reviewed" means the complete handoff file was read, §8 step 1). If an agent finds an input missing, it must stop and report "BLOCKED".
- Group independent tasks into **waves**. Start all tasks of a wave with several `Agent` calls **in the same message**, so they run in parallel. Keep a wave to **at most 4 agents** unless the user agrees to more.
- Finish reviewing a wave before starting tasks that depend on it.
- Record each task's wave number in the tracker.

## 7. Ownership and conflict prevention

Claude Code has no file locking between agents, so conflicts are prevented by these rules together:
1. **One owner per path.** Every output path in a brief has exactly one owning task. Two tasks in the same wave never share an output path or folder they both write to.
2. **Tool limits.** Agents that do not need to edit code get no `Edit` or `Bash` (§9).
3. **Code changes** (`gm-coding-debugging`) never run in parallel with another code-writing task. They run one at a time, or each in its own git worktree (`isolation: worktree` in the agent definition). Worktree changes stay on that agent's branch until the coordinator reviews and merges them, then removes the worktree.
4. **Check after each wave.** Compare `git status` (or the file list) with the briefs' allowed outputs. Any write outside them is a problem: report it, and revert only with the user's approval.
5. Only the coordinator writes `tracker.md` and `briefs/`, using the file write and edit tools (not shell commands such as `sed -i`, which permission settings often block).

## 8. Reviewing and combining results

For each returned task:
1. Read the **complete** handoff file with the Read tool: the whole file, with no `offset`/`limit`, and no `head`, `tail`, `grep`, `sed` or other excerpts. If the Read tool says the file was truncated, read the remaining parts until you have seen every line. The agent's reply, code diffs or test runs do not replace this. Do this before accepting the task, reviewing it, or using its results in another brief. Then check it against the brief's done criteria and the matching specialist guide's review checklist.
2. Run the compatibility check (`orchestrator.md` §7) when the result is engine-bound.
3. Check that the agent followed the honesty rules: nothing described as generated unless it was.
4. Decide: **accept**, or **re-brief** with the exact fix (new brief `<ID>b`). A task whose QA report lists any open **blocker** or **major** finding is **not** accepted: set it to "needs fix", re-brief its owner with the findings (quote them), and send the result to `gm-testing-qa` again. Minor findings may be accepted if they are recorded as open. After 2 failed retries, stop and ask the user.
5. **NEEDS APPROVAL.** If an agent replies `NEEDS APPROVAL: <what and why>` (a risky change, a new dependency, an installation, or anything else the core rules reserve for the user), set the task to "needs approval" in the tracker, relay the request to the user (what, why, risk, alternatives) and **wait**. Do not perform the action yourself and do not start tasks that depend on it. If the user approves, record the approval in the tracker's "Decisions and approvals" table and re-brief the task (`<ID>b`) with the approval stated in the brief. If the user declines, record that and re-plan.
6. After a `gm-testing-qa` task, check that `production/qa-tmp/` is empty (temporary scripts were removed).
7. Update the tracker with the review result, and list every open QA finding (ID, severity, owner) under "Open problems" until it is fixed or the user accepts it.

When all tasks are done, combine the results into one report for the user (`orchestrator.md` §9): what each agent did, what was reviewed, what was not checked, open problems and the next step.

## 9. Agent safety, tools, models and turn limits

**Rules every agent follows** (written into each agent definition):
- Work only on the assigned brief; write only the allowed outputs and its own handoff.
- The honesty rules in `orchestrator.md` §1: prompt workflow by default; never claim an asset was generated unless it was; no installs, service connections, API calls or credential requests.
- No risky or out-of-scope change, new dependency or installation: stop and reply `NEEDS APPROVAL: <what and why>` so the coordinator can ask the user (§8).
- If information is missing or an input is absent, stop and report instead of guessing.

**Policy** (used by all current agents; adjust only with testing):

| Agent type | `tools` | `model` | `maxTurns` | Other |
|---|---|---|---|---|
| Prompt and asset agents (3D, textures, animation, environment, audio, UI/UX, VFX) | `Read, Glob, Grep, Write` | `sonnet` | 15 | No `Bash`, no `Edit` |
| Coding and Debugging | `Read, Glob, Grep, Edit, Write, Bash` | `inherit` | 30 | Optional `isolation: worktree` |
| Testing and QA | `Read, Glob, Grep, Write, Bash` | `inherit` | 30 | Writes tests and reports only; inspects asset files read-only with Python's standard library |

- **No agent gets the `Agent` tool**, so agents cannot start other agents.
- In Claude Code, an agent that has `Bash` may get "No such tool available: Glob" and is told to use shell commands instead. Do not tell `gm-coding-debugging` or `gm-testing-qa` to use Glob; give them exact paths.
- No agent gets web or MCP tools in this phase.
- Use `haiku` only for simple, mechanical tasks: in Phase 0 a `haiku` agent misread part of a brief.
- The user's permission mode still applies to agents' edits and commands.

## 10. Usage and cost

- Every agent run uses the user's Claude usage (Phase 0: roughly $0.05–0.10 for a tiny test run; real tasks cost more).
- Keep briefs short and specific, waves small and turn limits on.
- Before a wave of more than 4 agents, or a plan with many agent runs, tell the user how many agents will run and get approval.

## 11. Verification evidence

To prove that agents really ran (used in testing and when the user asks):
- The coordinator's `Agent` tool call names the agent (`subagent_type`).
- Each agent has its own transcript: `~/.claude/projects/<project>/<session>/subagents/agent-*.jsonl`. In `stream-json` output, its messages carry a `parent_tool_use_id`.
- Parallel tasks: their `Agent` calls are in one message and their transcript times overlap.
- Dependencies: a dependent agent's transcript starts after its input handoffs were written and reviewed.
- Review: the coordinator's transcript shows a full `Read` of each handoff (no offset or limit) after the agent finished and before the next brief that uses it.
- Ownership: each handoff was written by the agent named in it, and only the coordinator wrote `tracker.md` and `briefs/`.

## 12. Fast Mode with agents

Fast Mode (`orchestrator.md` §5) is GameMaster Architect's own quick mode, not Claude Code's `/fast` setting. With agents:
- Ask at most **one** question in total, and only if the result would be unusable without it; otherwise use the project's facts or sensible defaults and list them as assumptions.
- Delegate only the parts big enough to need an agent, in as few waves as the dependencies allow; handle tiny parts in the main session.
- Add "Fast Mode: keep the handoff short; list assumptions" to each brief.
- Everything else still applies: briefs, full handoff reads (§8), ownership (§7), NEEDS APPROVAL, QA for code changes, and the honesty rules.
- Return one compact report: the selected specialists, the results (prompts with settings, code changes with test output), the assumptions and what was not checked.
