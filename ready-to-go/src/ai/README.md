# The travel assistant (Phase 2)

The user sees one assistant. Inside, a **Chief** role coordinates six specialists: Destination Research, Itinerary Planner, Budget, Transport, Travel Safety and the Live Reality Monitor.
The model is **OpenAI**, reached through the **"Ready to Go AI" gateway** (`../../gateway/`), a remote MCP server that holds the API key. Live research goes through the **Parallel Search** connector.
The page reaches both only through the artifact's `mcp` capability, using the viewer's own claude.ai connectors. **No API key or token is ever in this page.**

Until a connection check passes, the assistant is shown as unavailable, with set-up steps. Nothing is generated and no reply is ever faked.

## Modules

| Module | Purpose |
|---|---|
| `contracts.js` | Shared shapes and names: fact statuses, source kinds, proposal kinds, the connector names `AI_SERVER = "Ready to Go AI"` and `SEARCH_SERVER = "Parallel Search"`. |
| `schema.js` | The structured answer every role returns and the tools each role may call. Shared with the gateway, which sends it to the model as a strict JSON schema. |
| `context.js` | `buildTripContext(state, tripId)`: the trip, days with warnings, flagged activities, budget per currency, preferences, language, units and the destination's local time. It sends no name, email address or account id. |
| `provider.js` | `getAssistant()` and `setAssistantProvider()`. `main.jsx` installs the gateway provider at start-up and runs its first connection check; the null provider is the default before that. |
| `providers/gateway.js` | The real provider. It runs the connection check (`listTools`, then `permissions`, then `gateway_status`), maps every `mcp` or gateway error code to a UI state (`unavailable_here`, `not_connected`, `needs_reauth`, `not_allowed`, `needs_consent`, `not_configured`, `ready`, `error`), calls `assistant_step`, and calls Parallel Search with abort and caching. |
| `providers/null.js` | Reports "not connected" for every call. |
| `agent/orchestrator.js` | One turn. The Chief runs step by step through the gateway, specialists are consulted in nested loops, and the page runs the tools they ask for. Limits per turn: 8 Chief steps, 6 steps per specialist, 6 web calls and 3 consultations. Stop aborts everything in flight. |
| `agent/tools.js` | Read-only tools: `get_trip_context`, `budget_calc` (the app's own money maths, using only rates the user entered), `estimate_travel` (straight-line distance, labelled as an estimate), `check_schedule`, `search_catalogue`, and `web_search`/`web_fetch` through Parallel Search. Web text is capped and wrapped in `<untrusted_source>` blocks. |
| `agent/ledger.js` | The evidence ledger. Every tool result is recorded as `ev-N` with its kind, source name, URL, retrieval time and the text the model saw. |
| `agent/validate.js` | Reshapes everything the model returns: drops unknown fields, caps sizes, checks enums, and **decides every fact label itself** (see below). |
| `agent/apply.js` | Proposal to preview (before/after plus schedule checks), stale check, revision snapshot, apply through the normal actions, undo. |
| `agent/session.js` | Conversations: send (one turn at a time), Stop, Retry, saving, apply, dismiss, refresh and undo. Also hands prompts over from other screens. A prompt is placed in the input box and never sent automatically. |
| `agent/monitor.js` | The part of the Live Reality Monitor that needs no AI. While the page is open it collects flagged activities, schedule problems, activities outside the trip dates and facts past their "valid until". There is no background job. |
| `events.js` | Domain events after every confirmed change (`trip.updated`, `itinerary.updated`, `activity.flagged`, …), used by the monitor. |

## Fact labels are decided by the app, not the model

| Label | Rule |
|---|---|
| **Verified** | The fact must cite a ledger entry recorded in this conversation, **and** its quote must be found in that entry's text. The source name, link and time shown come from the ledger. Otherwise it is shown as Unverified, with a note saying so. |
| **Estimated** | An approximation that says how it was made, such as a straight-line travel time or a typical price range. |
| **Unverified** | General knowledge, or a quote that couldn't be confirmed. |
| **Could not be obtained** | No source, or a failed call. **Live crowds and real-time availability always get this label**, unless the user reported them; those show as "You reported". |

Links are shown only for http(s) URLs from the ledger, opened with `rel="noopener noreferrer nofollow"`. Model text is rendered as plain text.

## Nothing changes without confirmation

1. A proposal (`add_activities`, `replace_activity`, `update_activity`, `move_activity`, `remove_activity`, `update_trip`, `set_budget`, `add_estimates`) is turned into records with the **same validators the forms use**, then shown as a preview with schedule warnings.
2. If the trip changed after the proposal was made, it is **stale** and must be refreshed before it can be applied.
3. Applying needs a confirmation dialog; a removal has its own. Then:
   - A snapshot is saved to `rev-<tripId>`, which keeps the last 5.
   - The change is saved through `state/actions.js`.
   - The changed records get `provenance: {source: 'assistant', facts, proposalId, appliedAt}`.
   - A toast offers Undo.
4. A replaced activity is never deleted: it stays in the itinerary as `status: 'replaced'` with `replacedBy`.

## Storage

- Each conversation is a private document: `chat-<tripId>`, or `chat-general` for chats not tied to a trip. Each is capped below the storage size limit, and when old messages are trimmed the conversation says so.
- Deleting a trip also deletes its conversation and revisions. "Delete all data" and Settings → "Clear assistant conversations" remove them too.
- Conversations are not part of the JSON export.

## The beach scenario

1. The user flags the beach activity ("overcrowded", "no sun loungers"), or tells the assistant.
2. The Chief consults:
   - **Research:** alternative beaches and their facilities, from cited pages.
   - **Transport:** straight-line distance and time from the current or next stop.
   - **Budget:** published fees, or estimates, and the remaining budget from `budget_calc`.
   - **Safety:** published notices.
3. The answer compares the options with a label on each fact. It states that current crowds and lounger availability **could not be obtained**, and includes a `replace_activity` proposal.
4. The user previews the change, applies it and can undo it.

## Tests

- `tests/unit/assistant.test.mjs` covers validation, labels, the ledger, apply, stale and undo, and the monitor.
- `tests/e2e/m-assistant.e2e.mjs` covers the UI with a scripted `mcp`: connection states, the beach flow, Stop, Retry, invalid output, trip drafts, Settings and deletion. These tests check the interface and logic only, **not AI quality**.
- The gateway has its own tests in `gateway/test/`.
