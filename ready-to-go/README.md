# Ready to Go

A travel planner for trips of any length, from a half-day outing to a holiday lasting several weeks, published as a Claude Artifact.

- **Phase 1:** the complete application, covering the interface, data, storage and 17 languages.
- **Phase 2:** a travel assistant that plans, explains and researches. It labels every fact (Verified, Estimated, Unverified or Could not be obtained) and changes nothing without your confirmation.
  - The AI is **Claude**, through the artifact's built-in `sample` capability. It needs no API key, server or connector: it works when the artifact is open in claude.ai with a signed-in viewer, and each viewer's own Claude plan pays for the answers.
  - Live research (opening hours, prices, weather pages, advisories with sources) is optional and uses the viewer's **Parallel Search** connector.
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
| Bundled content: 40 destination photos (Wikimedia Commons, credited), destinations, ~1,500 cities, country outlines | `public/` |

## Build

```bash
npm install
npm run build      # writes the locale files, then bundles everything into dist/index.html plus its assets
npm run serve      # serves dist/ locally
```

`dist/index.html` is published as the artifact page, with every other file in `dist/` (`img/`, `data/`, `geo/`, `locales/`, `credits.json`) published beside it.
The page declares these capabilities:

```
{ db: {}, user: {}, downloads: true, sample: {},
  mcp: { servers: [{ server: "Parallel Search", tools: ["web_search", "web_fetch"] }] } }
```

## Using the assistant

There is nothing to set up, and the page contains no API keys.

1. Open the artifact in claude.ai while signed in, and choose **Assistant**.
2. Send a message. The first one asks you to allow Ready to Go to use Claude. Answers count towards your own Claude plan's usage. The page never calls Claude on load, only when you send something.
3. Optional, for live research: add **Parallel Search** from the claude.ai connector directory (**Settings → Connectors**). The first search asks you to allow it. Without it, live facts are shown as "Could not be obtained".

**Settings → Travel assistant** shows whether Claude and live research are usable here.

## Tests

```bash
npm test           # unit tests (node:test): domain logic, storage contracts, assistant validation/labels/apply/undo, translations, CSS lint
npm run e2e        # end-to-end (Playwright + Chromium), one suite per area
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
| `m-assistant` | the assistant with a scripted Claude (`sample`) and search connector: availability, consent and refusal, the beach flow (labelled facts, sources, apply, replaced activity kept, undo, reload), Stop, Retry, rate and usage limits, invalid output and the one repair request, trip drafts, Settings, deletion |

The tests use faithful mocks of the artifact `db`, `mcp`, `sample` and `permissions` capabilities, with failure injection (`tests/helpers/harness.mjs`). The `sample` mock rejects turn lists the platform would reject (not starting and ending on a user turn, empty turns, over 256 KiB). The app has no test-only code paths.
The `m-assistant` suite checks the interface and logic, **not the quality of Claude's answers**. Claude can only be reached from inside claude.ai, so real answers are checked by hand there.
Only Chromium is available in the build environment: Safari/WebKit and real iPad hardware are untested.

## Known limitations (also stated in the app)

- The map is a real, interactive vector map of country outlines only. No streets, place search, directions or road routes; distances are straight-line.
- Places come from the bundled cities and destinations; anything else is pinned by hand on the map.
- No live crowds, availability or bookings. Prices, opening hours, weather and advisories come only from pages the assistant cites, when Parallel Search is connected. Exchange rates are entered by the user and dated.
- The assistant works only in claude.ai with a signed-in viewer who allows it, and uses that viewer's Claude usage. It doesn't stream; it shows each step as it happens, and a long request can take a few minutes. Its monitoring runs only while the page is open.
- Travel times are straight-line estimates; there is no routing service.
- What Claude writes varies. The app validates every answer and decides every fact label itself, but it can't guarantee the quality of a plan.
- Conversations are not included in the JSON export.
- Account storage needs a signed-in viewer with write access; otherwise data stays in this browser. Data belongs to the artifact.
- Trip status uses the device's date, not the destination's time zone.
- Translations were written with AI assistance and have not been reviewed by native speakers.
