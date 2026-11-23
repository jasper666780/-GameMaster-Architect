# Adding a Tool or Specialist

> Use this template to extend the AI specialist system without rewriting the skill. `SKILL.md` does not need to change.

## A. Adding a tool to an existing specialist

1. Research the tool from its official site or docs. Record the date checked. Mark anything not confirmed as "verify".
2. Add one row to the specialist guide's tool table:

| Tool | Official site | What it generates | Best for | Notes |
|---|---|---|---|---|
| [Name] | [URL] | [Outputs and formats] | [Use case] | [Limits; pricing/licensing: verify with the provider; last checked YYYY-MM] |

3. Add a row to the specialist's prompt-file "Tool notes" if the tool needs special phrasing.
4. Status is **Prompt workflow** unless a working integration has been verified in a session (`references/specialists/orchestrator.md` §1). A real integration (API, MCP server) needs the user's separate approval and their own credentials.

## B. Adding a new specialist area

1. Create `references/specialists/[area].md` from the skeleton below (keep it under about 150 lines).
2. Optional: create `references/specialists/prompts/[area]-prompts.md` (How to use, templates with examples, re-prompt fixes).
3. Add one row to the routing table in `references/specialists/orchestrator.md` §2 (signals, guide, prompts, status).
4. Place the area in the dependency order in `orchestrator.md` §6.
5. If assets are handed on, add an optional section to `templates/asset-handoff-template.md`.
6. If the area has engine-specific rules, add a section to `references/specialists/engine-compatibility.md`.
7. Test: a trigger prompt for the area reaches the new guide (headless test in `references/skill-authoring.md` §5).

### Guide skeleton

```markdown
# [Area] Specialist

Use this guide when the coordinator (`references/specialists/orchestrator.md`) routes [requests]. Prompts are in `references/specialists/prompts/[area]-prompts.md`. Engine rules are in `references/specialists/engine-compatibility.md`. The honesty and integration rules in `orchestrator.md` §1 apply throughout.

## Contents
1. Tools and integration status
2. Requirements
3. [Workflow sections]
4. Review checklist
5. Handoffs

## 1. Tools and integration status
[Tool table from part A. State the status of each tool.]

## 2. Requirements
[What to collect from the project first, then ask for only what is missing.]

## 3. [Workflow]
[Steps, targets, budgets. Link to existing guides instead of copying them.]

## 4. Review checklist
[Checklist items reported as OK / problem / not checked. Then a problem → fix table.]

## 5. Handoffs
- **Receives from:** [specialists]
- **Hands to:** [specialists], using `templates/asset-handoff-template.md`.
```
