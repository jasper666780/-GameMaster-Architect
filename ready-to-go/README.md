# Ready to Go — Phase 1

A travel planner for trips of any length, from a half-day outing to a holiday lasting several weeks, published as a Claude Artifact.
Phase 1 is the complete application foundation: the interface, data, storage, 17 languages and the hooks for a Phase 2 AI travel assistant.
There is **no AI, no live data and no map provider** in this phase, and the app says so wherever it matters.

## What's inside

| Area | Where |
|---|---|
| Screens: Home, Create/Edit Trip, My Trips, Trip Details, Itinerary, Budget, Explore, Destination, Maps, Settings, Credits | `src/pages/` |
| Shared components (dialogs, toasts, empty/error/loading states, map, editors) | `src/components/` |
| Pure domain logic: dates, money in minor units, budgets, schedule checks, validation, geo | `src/domain/` |
| Storage: account storage (the artifact `db` capability) → this browser → memory only, chosen at start-up | `src/storage/` |
| State store, actions, hooks, drafts | `src/state/` |
| Translation engine, language registry; generated locale files | `src/i18n/` (sources in `build/i18n/*.mjs`; adding a language = one source file + one line in `src/i18n/languages.js`) |
| Phase 2 contracts: assistant request/response types, trip context builder, provider (null in Phase 1), events | `src/ai/` (see `src/ai/README.md`) |
| Bundled content: 40 destination photos (Wikimedia Commons, credited), destinations, ~1,500 cities, country outlines | `public/` |

## Build

```bash
npm install
npm run build      # writes the locale files, then bundles everything into dist/index.html plus its assets
npm run serve      # serves dist/ locally
```

`dist/index.html` is published as the artifact page, with every other file in `dist/` (`img/`, `data/`, `geo/`, `locales/`, `credits.json`) published beside it.
The page declares the capabilities `db`, `user` and `downloads`.

## Tests

```bash
npm test           # unit tests (node:test): domain logic, storage contracts, translation completeness, CSS logical-property lint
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

The tests use a faithful mock of the artifact `db` capability with failure injection (`tests/helpers/harness.mjs`); the app has no test-only code paths.
Only Chromium is available in the build environment: Safari/WebKit and real iPad hardware are untested.

## Known limitations (also stated in the app)

- The map is a real, interactive vector map of country outlines only. No streets, place search, directions or road routes; distances are straight-line.
- Places come from the bundled cities and destinations; anything else is pinned by hand on the map.
- No live prices, availability, weather, crowds or exchange rates. Rates are entered by the user and dated.
- Account storage needs a signed-in viewer with write access; otherwise data stays in this browser. Data belongs to the artifact.
- Trip status uses the device's date, not the destination's time zone.
- Translations were written with AI assistance and have not been reviewed by native speakers.
