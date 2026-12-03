# Phase 2 integration points (AI travel assistant)

Phase 1 ships **no AI behaviour**. These modules are the seams Phase 2 plugs into.

| Module | Purpose |
|---|---|
| `contracts.js` | Request / response / proposal / fact shapes. Facts carry `status: verified \| estimated \| unknown`; *verified* requires a named source and retrieval time. |
| `context.js` | `buildTripContext(state, tripId)` → JSON snapshot: trip, days with warnings, items flagged for replanning, budget per currency, preferences, destination local time. |
| `provider.js` | `getAssistant()` / `setAssistantProvider()`. Phase 1 uses `providers/null.js` (`available: false`). |
| `events.js` | Domain events emitted after every confirmed change (`trip.updated` with changed fields, `itinerary.updated`, `activity.flagged`, `expenses.updated`, …) for change detection and automatic replanning. |

## Rules for Phase 2

1. **Proposals are applied only through existing domain actions** (`state/actions.js` + `domain/itinerary.js`) after the user confirms — the assistant gets the same validation, overlap detection and budget maths as the user.
2. Records created from a proposal set `provenance: { source: 'assistant', facts }`.
3. Never present an estimate as verified; say "unknown" when information is missing.
4. API keys never live in the page: live data comes from claude.ai connectors (`mcp` capability) or a backend proxy.

## The beach scenario

Phase 1 already lets the user mark an activity **Needs replanning** with a reason (`overcrowded`, `no_loungers`, `closed`, `weather`, `too_expensive`, `other`) and a note. It shows in the itinerary and Trip Details, appears in `buildTripContext().needsReplanning`, and emits `activity.flagged`. Phase 2's assistant consumes these flags, researches alternatives (facilities, travel time, cost), and returns a `replace_activity` proposal whose facts are individually labelled.
