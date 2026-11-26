# Plan draft: upgrade maplibre-gl to the latest major

Status: draft for the owner, not approved. It becomes `planning/maplibre/plan.md` (from `docs/templates/plan.md`) when the round starts.
Kind: upgrade
Branch: `chore/maplibre` from `staging`.
**Runs after** the `chakra-3` round (it has uncommitted work in `components/app/Map.tsx`) **and after the Next.js 16 round** (owner, 2026-11-26). At round start, re-check the facts below that depend on the bundler against the Next 16 round's handover, and pin the maplibre version.

## 1. Goal, non-goals, contract
- **Goal:** `maplibre-gl` from 2.1.9 (`^2.0.5`) to the latest 6.x (6.19.0 at the time of writing). The site requires WebGL2 from then on (owner: fine, browsers from about 2023). Spiderfy is proven by screenshots before and after.
- **Non-goals:** Next.js itself (its own round, before this one); redesign of the map or the spiderfy look; fixing the open map bugs (FE-901…913) unless a step finds or rewrites one (bug policy).
- **Contract that stays:** no GraphQL documents change. `/geojson` and the map style URL (`NEXT_PUBLIC_MAP_JSON_URL`) are read as today.
- **Monorepo:** none.

## 2. Facts found by the research (overrule assumptions)
| Assumption | What the code / release notes say | Consequence |
|---|---|---|
| "The spiderfier package needs updating" | `maplibregl-spiderfier` is in `package.json` but **never imported**. The app uses its own port in `services/MapSpiderfier.ts`; `components/app/MapCustomSpiderify.ts` is an identical, unused copy. | Remove the package and the dead copy. The port uses maplibre only through `Marker` (DOM elements, no canvas drawing). |
| A step per major is needed | Majors 3, 4 and 5 have no runtime deprecation path; their breaks show at compile time. v6 changes bundling. | Prepare on v2 what works on v2 and v6, then one jump (Q1). |
| "WebGL2 is the big change" | WebGL2-only arrives with 6.0. Majors 3.1 to 5 still fall back to WebGL1. | The browser floor moves in the jump. |
| maplibre is client-only | It is imported at module top level in `services/CultureMap.ts`, which `MapContextProvider` loads in `_app`. The `CultureMap` singleton is built during render, also on the server, and builds a `Popup` and `LngLatBounds` there. | v6 is ESM-only (`require` fails). Server rendering on Next 16 must be shown to cope, or maplibre loads on the client only. Main risk; the spike WP3 settles it. |
| The worker is bundled | From v6, bundler apps call `setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString())`. The official docs (`docs/index.md`, Next.js tab, verified): Next.js 15+ emits the worker as a hashed asset in both `next build` (Turbopack) and `next build --webpack`. Only Next 14 needed a copy in `public/`. | With Next 16 first, no copy script. The spike checks dev, start and the embed iframe. |
| GeoJSON properties are strings | In v6, nested properties come back as objects (verified in the v5→v6 guide, "Nested GeoJSON properties": `JSON.parse` on them throws). `JSON.parse(feature.properties.title/slug)` is in `MapViewClustered`, `MapHighlights` and `MapTour`. | Popups and click navigation would throw. Pinned by M4-1, M4-2, M5-6. |
| Tests reach maplibre's real API | Five jsdom specs `vi.mock("maplibre-gl")` with only a `default` export. Page tests use `window.cmMapProbe`, `.maplibregl-canvas`, `.maplibregl-popup`, `.spider-leg-*`. | The mock factories move to named exports (setup change, assertions untouched). The DOM classes stay. |
| Headless Chrome has WebGL2 | `playwright.config.ts` sets no GL flags; nothing proves WebGL2 there. | The WP3 spike checks it. If missing, a launch flag is a harness change. |

## 3. Dependency map
| Package | Now | Target | Peer requirements | Blocks / blocked by |
|---|---|---|---|---|
| `maplibre-gl` | 2.1.9 | 6.19.x (exact, pinned at round start) | none; Node ≥16.14; ES2022, WebGL2, ESM only | blocked by the Next 16 round |
| `maplibregl-spiderfier` | 1.0.11 | removed | none | unused |
| `next` | 16.x (after its round) | unchanged | — | — |

## 4. Steps
### WP0 Baseline
- **Kind:** groundwork; **Changes:** none in production
- **Owns:** `scripts/test/bug-scopes.mjs` (`CURRENT_ROUND`, scopes, ID block)
- **Baseline:** `npm run verify:step`, `npm run test:build`, `npm ls maplibre-gl maplibregl-spiderfier` → `work/maplibre-baseline/`
- **Closes:** none; **Keeps:** everything; **Contract impact:** none; **Undo:** `git revert`

### WP1 Tests first, on maplibre 2 (visual proof of spiderfy)
- **Kind:** implementing (tests only)
- **Owns:** new `test/browser/visual/spiderfy.visual.spec.ts`, a shared `spiderfy()` helper (moved out of `test/browser/map/markers.spec.ts` into `test/browser/map/helpers.ts`), new specs under `test/browser/map/`, the spiderfy world override and the no-WebGL switch (harness, §5).
- **Closes:** none; **Contract impact:** none; **Undo:** `git revert`
- **Keeps:** every existing test and baseline unchanged. The big cluster does not enter the shared world (§5), so M1-1, `karte`, `map-en` and all counts stay as they are.
- **Tests written first** (green on today's code):
  - **Spiderfy screenshots**, flat style, clock fixed: the 2-leg cluster (circle layout) and a cluster of 12 or more places (`circleSpiralSwitchover: 12`, spiral layout), `@desktop` and `@mobile`, plus a shot with a leg popup open (`shoot()` moves the hover popup out of the frame, so open it by tap on mobile). Each shot exists twice: **with the canvas** (what visitors see) and with **`hideCanvas: true`** (only the DOM legs and pins). A new renderer changes canvas antialiasing; the canvas-free shot gives a clean before and after of where the pins sit. The owner approves the new baselines on the review page.
  - **Spiderfy geometry** (version-independent): every leg pin lies at the expected distance and angle from the cluster's screen point (`cmMapProbe.screenPoint`), legs don't overlap, and a click on each leg navigates.
  - **Popup anchor:** the popup's tip matches the feature's screen point (± a few px), flat and real style.
  - **Labels draw:** the `cluster-count` and tour number layers have rendered features (glyph loading), real style.
  - **Map failure:** what a visitor without WebGL sees (Q3); a `[BUG]` test if today's behaviour breaks the page.
- **Gate:** `verify:step`; `test:visual` for the new shots.

### WP2 Changes that work on v2 and v6, on v2
Same pattern as `chakra-3` WP3: everything that does not need the new version moves first, so the jump stays small. No renderer change, so **every screenshot must stay identical** (no owner review needed).
- **Kind:** implementing; runs alone (lockfile changes through the removal).
- **Changes:**
  - `new Marker(element)` → `new Marker({ element })` in `services/MapSpiderfier.ts` and `services/MapUserLocation.ts` (the options form exists in v2; the element form goes in 3.2).
  - Feature properties `title`/`slug`: one small reader that accepts a JSON string (v2) or an object (v6), used in `MapViewClustered`, `MapHighlights` and `MapTour`. WP4 removes the string branch.
  - `text-field` tokens `"{point_count_abbreviated}"` and `"{number}"` → `["get", …]` expressions (v6 style-spec warns on legacy forms).
  - `import maplibregl from "maplibre-gl"` → `import * as maplibregl` or named imports, **if** the v2 types and the bundler accept it; otherwise this moves to WP4.
  - jsdom `vi.mock("maplibre-gl")` factories export both `default` and named members (setup only).
  - Remove `maplibregl-spiderfier`; delete `components/app/MapCustomSpiderify.ts`; fix `docs/testing/coverage-exclusions.md` (it names the package).
- **Owns:** `services/Map*.ts`, `services/CultureMap.ts`, `components/app/MapCustomSpiderify.ts`, `package.json`, `package-lock.json`, the five jsdom specs, `docs/testing/coverage-exclusions.md`.
- **Closes:** none planned. **Keeps:** `[BUG] FE-904`, `FE-903`, `FE-912`, `FE-913` red by assertion (the reviewer checks they fail on their assertion, not on an error). **Contract impact:** none.
- **Gate:** `verify:step`, `test:visual` with zero differences, lockfile diff (only the spiderfier gone). **Undo:** `git revert`.

### WP3 Spike: v6 on Next 16 (groundwork, design note, nothing committed)
- **Owns:** `work/maplibre-wp3-*` only (a throwaway worktree, removed after). **Closes:** none; **Keeps:** everything; **Contract impact:** none.
Questions it answers in `work/maplibre-wp3-note.md`:
1. Do `next build` and pages-router server rendering work with ESM-only `maplibre-gl` imported at module top level? If not, which is smaller: a config change, or loading maplibre only on the client (lazy `Popup`/`LngLatBounds` in the constructors, `import()` in `CultureMap.init`)?
2. The worker via `setWorkerUrl(new URL(…, import.meta.url))`: does it load in `next dev`, `next start` (the page tests' main pass) and inside the embed iframe?
3. Does headless Chromium in the page tests have WebGL2? If not, which launch flag.
4. Vitest: how do the named-export mocks look, and does anything import the real ESM package in jsdom?

### WP4 The jump: maplibre-gl 6.19.x
- **Kind:** implementing; runs alone; the **core-stack step** (`test:build` after it).
- **Breaking changes and how each is handled:**
  - ESM only, no default export: the rest of the imports (if WP2 could not move them).
  - Worker and server rendering: the WP3 result.
  - 4.0: `getClusterExpansionZoom`, `getClusterChildren`, `getClusterLeaves` return Promises (`services/MapViewClustered.ts › render`; drop the `as any`, use `GeoJSONSource`).
  - 4.0: attribution on by default, `customAttribution` gone from `MapOptions`. The code passes `attributionControl: false` and its own control; check it stays single.
  - 5.0: `map.on()` returns a `Subscription` (no chaining found); drag-rotate around the centre (rotation unused).
  - 6.0: WebGL2 required (`GPUInitializationError`): the behaviour chosen in Q3.
  - 6.0: nested properties are objects: remove the string branch of the WP2 reader.
  - 6.0: `zoomLevelsToOverscale` defaults to 4 (changes rendering and `queryRenderedFeatures`). Keep the default unless a test or shot shows a difference; then ask.
  - 6.0: `GeoJSONSource.setData` loses its second argument; strict typing of paint and layout setters (typecheck shows it).
- **Owns:** `services/*.ts` (map), `provider/MapContextProvider.tsx` and `components/app/Map.tsx` if WP3 needs them, `package.json`, `package-lock.json`, the five jsdom specs, `docs/rules/site.md` (browser floor, Q2), `docs/architecture.md` (how the map loads).
- **Closes:** the Q3 `[BUG]` test if WP1 recorded one. **Keeps:** FE-903/904/912/913 red by assertion. **Contract impact:** none.
- **Test changes expected:** mock factories named-only. Every baseline that includes the canvas may differ: one owner review on the review page. The canvas-free spiderfy shots and the geometry test must show no difference.
- **Gate:** `verify:step`, `test:visual` + review page, `test:build`, lockfile diff. **Undo:** `git revert` (WP2 stays).

### WP5 Final verification and handover (runbook §4 step 7)

## 5. Harness changes and seams
| File | Change | Why | Smoke test that proves it |
|---|---|---|---|
| mock API (`test/mock-api/server.mjs`) + world | A per-test override of `/geojson` (or a separate world) with 12 or more places at one address, used **only** by the spiderfy specs | The spiral layout starts at 12 legs; changing the shared world would move M1-1, the `karte`/`map-en` baselines and every count | The spiral shot finds 12 or more legs; a full run without the override gives the baseline counts and bug report |
| `playwright.config.ts` or an init script | Run a page without WebGL (a `getContext` stub through `addInitScript`, or a launch flag on one project) | The Q3 test | A smoke test sees `getContext("webgl2") === null` and the map's failure path |
| `test/browser/map/helpers.ts` | Shared `spiderfy()` | Used by markers and visual specs | M5-2 still green |
| `playwright.config.ts` | GL launch flag, only if WP3 finds no WebGL2 | v6 needs WebGL2 | `smoke/map-idle.spec.ts` green on v6 |

## 6. Owner questions (also go into `work/maplibre-questions.md` when the round starts)
**Decided:** Next.js 16 comes first, in its own round (owner, 2026-11-26). This removes the Next 14 worker copy.

**Defaults by analogy** (applied unless the owner objects):
- Spiderfy shots: the 2-leg circle and a 12+ spiral, `@desktop` and `@mobile`, flat style, each with and without the canvas, and one shot with a leg popup open. Other bands and languages only through the geometry test.
- The open map bugs stay open; a step that finds a new one records it (bug policy).

### Q1 One jump or a stopover at 5.24
- **Context:** on Next 16 the v6 worker setup is standard. Each renderer change means an owner review of every screenshot with the map canvas (about a dozen shots).
- **Options:**
  - (a) WP2 prepares on v2 (no screenshot change), then one jump to 6.x: one canvas review. A failing jump is split by reverting parts of WP4, not by version.
  - (b) A stopover at 5.24 (API changes), then 6.x (ESM, WebGL2): finer isolation, two canvas reviews.
- **Recommendation:** (a). WP2 and the spike take most of the risk out of the jump; the stopover buys little and costs a review.
- **Answer:** (a), one jump after the WP2 preparation, owner, 2026-11-26 (confirmed against this wording). Round decision.

### Q2 Browser floor as a rule
- **Context:** v6 needs WebGL2 and targets ES2022 (browsers from about 2022/2023). `docs/rules/site.md` names no floor today.
- **Options:** (a) write the floor (WebGL2, ES2022) into `docs/rules/site.md` as a rule decision; (b) leave it unwritten.
- **Recommendation:** (a).
- **Answer:** (a), owner, 2026-11-26. Becomes a rule decision when the round starts.

### Q3 A visitor without WebGL2
- **Context:** the v6 `Map` constructor then throws (`GPUInitializationError`) in `components/app/Map.tsx › useEffect`. What happens today without WebGL is not pinned.
- **Options:** (a) the page works without the map and a short notice (de/en) stands in the map area; (b) leave it (map area stays empty, or the page errors).
- **Recommendation:** (a): lists, detail pages and the embed keep working.
- **Answer:** (a), owner, 2026-11-26. Becomes a rule decision when the round starts.

## 7. Orchestration
WP0 → WP1 → WP2 → WP3 (spike, alone) → WP4 → WP5, one after the other (shared files, installs). One reviewer each for WP2 and WP4.

## 8. Effort estimate
Small to medium. About 20 call sites in 9 service files, mostly mechanical. Most of the work is WP1 (fixture override, geometry test, shots). The remaining unknowns are ESM-only maplibre in server rendering and WebGL2 in headless Chrome; the spike settles both before WP4 moves production code.
