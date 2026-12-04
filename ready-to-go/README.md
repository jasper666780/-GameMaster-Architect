# Ready to Go

A travel planner for trips of any length, from a half-day outing to a holiday lasting several weeks, published as a Claude Artifact.

- **Phase 1:** the complete application, covering the interface, data, storage and 17 languages.
- **Phase 2:** a travel assistant that plans, explains and researches. It labels every fact (Verified, Estimated, Unverified or Could not be obtained) and changes nothing without your confirmation.
  - The AI is **OpenAI**, reached through a small gateway you deploy (`gateway/`). Live research uses the **Parallel Search** connector.
  - **The assistant needs setting up before it works** (see below). Until then the app shows set-up steps instead of answers.
  - There is still no map provider and no live crowd, availability or booking data.

## What's inside

| Area | Where |
|---|---|
| Screens: Home, Create/Edit Trip, My Trips, Trip Details, Itinerary, Budget, Explore, Destination, Maps, Settings, Credits | `src/pages/` |
| Shared components (dialogs, toasts, empty/error/loading states, map, editors) | `src/components/` |
| Pure domain logic: dates, money in minor units, budgets, schedule checks, validation, geo | `src/domain/` |
| Storage: account storage (the artifact `db` capability) → this browser → memory only, chosen at start-up | `src/storage/` |
| State store, actions, hooks, drafts | `src/state/` |
| Translation engine, language registry; generated locale files | `src/i18n/` (sources in `build/i18n/*.mjs`; adding a language = one source file + one line in `src/i18n/languages.js`) |
| Travel assistant: provider, agent loop, read-only tools, evidence ledger, validation, proposals and undo, monitor | `src/ai/` (see `src/ai/README.md`); screen in `src/pages/Assistant.jsx`, parts in `src/components/assistant/` |
| The "Ready to Go AI" gateway: an MCP server for Cloudflare Workers that holds the OpenAI key | `gateway/` (see `gateway/README.md`) |
| Bundled content: 40 destination photos (Wikimedia Commons, credited), destinations, ~1,500 cities, country outlines | `public/` |

## Build

```bash
npm install
npm run build      # writes the locale files, then bundles everything into dist/index.html plus its assets
npm run serve      # serves dist/ locally
```

`dist/index.html` is published as the artifact page, with every other file in `dist/` (`img/`, `data/`, `geo/`, `locales/`, `credits.json`) published beside it.
The page declares the capabilities `db`, `user`, `downloads` and `mcp`:

```
mcp: { servers: [
  { server: "Ready to Go AI",  tools: ["assistant_step", "gateway_status"] },
  { server: "Parallel Search", tools: ["web_search", "web_fetch"] } ] }
```

## Setting up the assistant

The page contains no API keys. Each viewer connects their own claude.ai connectors:

1. Deploy the gateway with your OpenAI key. `gateway/README.md` has the step-by-step guide, which takes about 10 minutes on Cloudflare's free tier. Set a spending limit on your OpenAI project first.
2. In claude.ai, open **Settings → Connectors → Add custom connector**. Name it exactly **`Ready to Go AI`**, with the URL `https://<your-worker>.workers.dev/mcp/<GATEWAY_TOKEN>`.
3. Optional: add **Parallel Search** from the connector directory, for opening hours, prices, weather pages and advisories with sources.
4. Open the artifact and choose **Assistant**. Allow the connectors when claude.ai asks. **Settings → Travel assistant** shows both connection states.

Anyone with your gateway URL spends from your OpenAI key, so share the artifact, not the URL.

## Tests

```bash
npm test           # unit tests (node:test): domain logic, storage contracts, assistant validation/labels/apply/undo, translations, CSS lint
npm run e2e        # end-to-end (Playwright + Chromium), one suite per area
(cd gateway && npm test)   # gateway: MCP protocol, SDK conformance, token, limits, OpenAI adapter against a fake OpenAI
OPENAI_MODEL=<model id> npm run real   # the real page + real gateway code + real OpenAI + real Parallel Search
```

| Suite | Covers |
|---|---|
| `a-navigation` | every section, back/forward, titles, focus, not-found, unsaved-changes guard |
| `b-trip-creation` | every trip type; each validation rule; no duplicates on double submit |
| `c-trip-management` | open, edit, delete with cascade, filters, sorts, reload, edits made elsewhere while editing |
| `d-itinerary` | add/edit/delete, reorder (drag and keyboard), move day, overlap and packed-day warnings |
| `e-budget` | totals checked against independent arithmetic; currencies never mixed without a rate |
| `f-explore` | search (accents, other languages), filters, detail page, back keeps state, load failures |
| `g-maps` | progress, markers vs data, zoom/pan by mouse/keyboard/buttons, routes, pin mode, failures |
| `h-settings` | every setting changes what you see and persists; all 17 languages; untranslated-text scan |
| `i-responsive` | 8 viewports (+ dark, Arabic; any other language with `I_LANGS=ro,de`): no sideways scroll, 44 px targets, 12 px text, no cut-off labels, figures don't wrap; screenshots in `tests/artifacts/responsive/` |
| `j-stability` | reloads mid-task, corrupt data, failed saves/loads, rapid clicks, fuzzing, consistency |
| `k-states` | loading, empty, error and success on every screen |
| `l-accessibility` | axe-core (WCAG 2.2 AA) on every screen, state and dialog in light, dark, Arabic and Hebrew, plus all 17 languages; keyboard walkthrough |
| `m-assistant` | the assistant with a scripted `mcp`: every connection state and consent, the beach flow (labelled facts, sources, apply, replaced activity kept, undo, reload), Stop, Retry, invalid output, trip drafts, Settings, deletion |

The tests use faithful mocks of the artifact `db`, `mcp` and `permissions` capabilities, with failure injection (`tests/helpers/harness.mjs`); the app has no test-only code paths.
The `m-assistant` suite checks the interface and logic, **not the quality of AI answers**. Answers from the real model and real research are tested separately, and only with working keys.

`npm run real` (`tests/real/`) runs the Prompt 3 tests against the real providers. A bridge passes the page's `mcp` calls to the real gateway code on this machine, which calls real OpenAI, and to the real Parallel Search MCP server. Only claude.ai's own relay and consent prompts are left out.
- Keys come from `OPENAI_API_KEY` and `PARALLEL_API_KEY`. In a Claude cloud session, the network proxy injects the saved keys instead.
- A test whose provider has no working key is reported as **skipped**, with the reason.
- Inputs, plans, facts, sources and timings are written to `tests/artifacts/real/evidence.json`, so a person can review them.
Only Chromium is available in the build environment: Safari/WebKit and real iPad hardware are untested.

## Known limitations (also stated in the app)

- The map is a real, interactive vector map of country outlines only. No streets, place search, directions or road routes; distances are straight-line.
- Places come from the bundled cities and destinations; anything else is pinned by hand on the map.
- No live crowds, availability or bookings. Prices, opening hours, weather and advisories come only from pages the assistant cites, when Parallel Search is connected. Exchange rates are entered by the user and dated.
- The assistant needs the set-up above and works only in claude.ai with a signed-in viewer. It doesn't stream; it shows each step as it happens. Its monitoring runs only while the page is open.
- Travel times are straight-line estimates; there is no routing service.
- What the model writes varies. The app validates every answer and decides every fact label itself, but it can't guarantee the quality of a plan.
- Conversations are not included in the JSON export.
- Account storage needs a signed-in viewer with write access; otherwise data stays in this browser. Data belongs to the artifact.
- Trip status uses the device's date, not the destination's time zone.
- Translations were written with AI assistance and have not been reviewed by native speakers.
