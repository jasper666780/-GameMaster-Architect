# Task Brief: [ID] – [Short task name]

> Written by the coordinator only. Saved as `production/briefs/<ID>-<agent>.md`.
> The agent does not see the coordinator's conversation: everything it needs must be here.
> Protocol: `references/agents/coordinator.md`.

| Field | Value |
|---|---|
| Task ID | e.g. T2 |
| Agent | e.g. gm-textures-materials |
| Wave | e.g. 2 |
| Date | YYYY-MM-DD |
| Turn budget | e.g. 15 |

## Goal
One or two sentences: what to produce and why.

## Project facts
| Field | Value |
|---|---|
| Engine / version | |
| Art style (exact project wording) | |
| Platform and budgets | |
| Other facts the agent needs | |

## Inputs
| Input | Absolute path | Status |
|---|---|---|
| Specialist guide | /…/references/specialists/<guide>.md | Read first |
| Prompt library (if any) | /…/references/specialists/prompts/<file>.md | |
| Input handoff(s) | /…/production/handoffs/<ID>-<agent>.md | Reviewed and accepted by the coordinator |
| Project files to read | | |

If any input is missing, write nothing and reply "BLOCKED: <what is missing>".

## Allowed outputs (this task owns these paths only)
| Path | What |
|---|---|
| production/handoffs/<ID>-<agent>.md | Handoff (`templates/asset-handoff-template.md` + Result section) |
| | |

Do not write or edit any other file.

## Not allowed
- Installing anything, connecting services or APIs, requesting credentials.
- Claiming an asset was generated unless a tool actually produced it.
- Changes outside the allowed outputs, or risky changes: report them instead.
- If the task needs a risky change, a new dependency, an installation or anything else that needs the user's approval: do not do it; reply `NEEDS APPROVAL: <what and why>`.

## Approvals already granted
None, unless listed here by the coordinator (with the date the user approved).

## Done criteria
- [ ] 
- [ ] Handoff written, with unchecked facts marked **Unknown**.

## Reply to the coordinator
Keep it short: status (done / blocked / needs approval / problem), files written, what was not checked, and any question for the user.
