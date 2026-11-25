# Plan: round `test-rig`

Status: approved by the owner on 2026-11-24; on 2026-11-25 the owner lifted the stop after WP3 (D38). WP0–WP8 done. Replan after WP7 (D40–D46): WP8r triage and render check, then the parallel-execution trial, WPcov (coverage), then WP9–WP12 triaged and run one at a time, WP14, WP13, WP15/16.
Kind: test
Branch: `chore/upgrade` (from `staging`; D13)
Decisions: `planning/test-rig/decisions.md`
Runbook: `docs/runbook.md`

## 1. Goal, non-goals, contract
- **Goal:** build the test rig the upgrade rounds need, and use it to pin today's behaviour of the website across its real breakpoints and input types (touch and mouse), with every bug found proven by a `[BUG]` test. It has four layers:
  - **jsdom unit and component tests:** they exist today, and the round extends them.
  - **Playwright page tests:** `next dev` runs against a local mock GraphQL API and the local map container (`cm-map`).
  - **Visual screenshots:** kept outside the gate.
  - **E2E happy paths:** against a real API, in `source` or `url` mode.
- **Non-goals:**
  - No bug fixes and no dependency upgrades of production packages.
  - No production change except the approved seam (§5).
  - No CI.
  - No changes to `cm-monorepo` or `cm-map` from this repo. The monorepo requests (§6) are made by the owner.
- **Contract that stays:** the "Contract with the API" rules in `docs/constitution.md`. No GraphQL document changes.
- **Monorepo:** no contract change. Before the e2e step (WP14) can run in `source` mode, four requests have to land on `cm-monorepo` `staging` (§6, Q20).

## 2. Facts that overrule earlier documents
| Assumption | What the code says | Consequence |
|---|---|---|
| `test/setup.ts`: "all `matchMedia` queries false = mobile layout" | `hooks/useIsBreakPoint.ts` needs a *matching* `max-width:44.9999em` for `isMobile`. All-false is a state with no band at all | WP1 replaces the stub with a controllable band helper. This is a harness fix, not a bug entry |
| Theme comment: `sm` ≈ 360px | `21em` = 336px | The viewport bands in §4/WP1 use the computed values |
| Three breakpoints cover the site | There are six bands: below 336, 336–719, 720–991, 992–1199, 1200–1919, and 1920 and up. Two thresholds sit off the grid: 1152px in `globals.scss` and 1360px in `Header`. Touch versus mouse is fixed when the page loads (`detect-it`) | The Playwright projects follow the bands, and touch is set per project |
| "Mobile landscape" is one layout | 667×375 is the mobile band: vertical panel and toolbar, about 65px of visible map. 844×390 is the tablet band: drawer | Two landscape projects |
| The mock can key on the query text | Apollo adds `__typename` to the sent documents, and the upgrade will change the text again. Two different documents share the name `locations` | The mock keys on `operationName`, plus the variables shape where the two `locations` documents collide |
| A frozen browser clock is enough | `getStaticProps` and server rendering use the Node clock. `location.tsx` and `event.tsx` compute dates on the server too | Date strategy decided in the WP1 design note (Q16) |
| `next dev` reads only the env that Playwright sets | Next also loads `.env.local`. In Next, process env wins, but nobody may read `.env.local` to check | WP1 smoke test: the page's GraphQL calls arrive at the mock |

## 3. Dependencies added (dev only, exact)
| Package | Version | Why | Risk |
|---|---|---|---|
| `@playwright/test` | 1.65.1 | page, visual and e2e tests; same version as `cm-monorepo`, so both share one browser install | none expected. Check `npm ls postcss @types/node` and the production versions in the lockfile after the install |
| `@vitest/browser-playwright` | 5.1.1 | **only if Q15 = yes** (Vitest browser mode) | must move together with `vitest` |

## 4. Steps
In a test round, each step writes its tests in its own **new** directories. Who commits: Q13.

### WP0 Baseline, scopes, install
- **Kind:** groundwork (no design note needed)
- **Changes:** none in production. `package.json` and the lockfile get the dev dependency from §3, installed alone. `scripts/test/bug-scopes.mjs` gets `CURRENT_ROUND = "test-rig"` and the scopes with the blocks from §4a.
- **Owns:** `package.json`, `package-lock.json`, `scripts/test/bug-scopes.mjs`
- **Baseline first, on the untouched tree:** `CM_TEST_RUN_ID=test-rig-wp0 npm run verify` → `work/test-rig-baseline/`
- **Gate:** `verify` again: the same bug report, the same passed count. Check that the lockfile moved no production package.

### WP1 Harness: mock API, Playwright, network guard, runners, rules
- **Kind:** groundwork. An Opus design note comes first (`work/test-rig/design-WP1.md`). It covers the mock-API structure, the scenario and override API, the pinned clock (Q16; the spike in `work/test-rig-clock-spike/` is its starting point), port and env handling, and how the runner reports are merged.
- **Changes:** test infrastructure and documents only:
  - `test/support/viewport.ts`: a controllable `matchMedia` for jsdom, with named bands. `test/setup.ts` uses it, and the default becomes an explicit band.
  - `test/mock-api/`: a Node HTTP server with no dependencies, on `127.0.0.1:4580`.
    - `POST /graphql` keys on `operationName` where present, otherwise on the sorted root fields, because most documents are anonymous; the two `locations` documents are told apart by whether `$pageIndex` is declared (design note §2).
    - It also serves `GET /geojson`, `GET /sitemap/*.xml`, `POST /suggestionImage`, and the `imageStatus` operation.
    - CORS for `http://127.0.0.1:4501`, credentials included.
    - Control endpoints `/__scenario`, `/__override`, `/__requests` and `/__health`.
    - An unknown operation returns an error and is logged.
  - **Map style switch (D12):** the mock API serves `GET /map-style.json`, and `NEXT_PUBLIC_MAP_JSON_URL` points there. By default it returns a **flat test style**: one `background` layer in a solid colour, no sources, and `glyphs` pointing to the `cm-map` container (`127.0.0.1:4590/fonts/...`), so the app's own labels render. The scenario option `mapStyle: "real"` returns the real `culturemap.json` from `cm-map`, so tests that are about tile rendering use the real map. The browser loads the style on each page load, so the switch works per test.
  - `playwright.config.ts`, with:
    - `webServer`: the mock API, a check that the map container answers on `127.0.0.1:4590` (fails fast with a message naming `cm-map`), and `next dev -H 127.0.0.1 -p 4501` with every `NEXT_PUBLIC_*` value set explicitly, `TZ=Europe/Berlin` and `NEXT_TELEMETRY_DISABLED=1`;
    - projects per band (§4b);
    - `timezoneId Europe/Berlin`, `reducedMotion reduce`, `workers: 1`;
    - artefacts in `test-results/<run id>/playwright-artifacts`;
    - screenshot baselines in `test/browser/__screenshots__/`.
  - **Network guard:** a shared Playwright fixture. Every context aborts any request whose host is not `127.0.0.1`, and the test then fails with the URL. A preload in the Next server process (`test/browser/net-guard-preload.cjs`) blocks non-loopback requests from the server side (D26).
  - **`.next` sharing (D25):** page tests and the owner's `npm run dev` share `.next/`. Rule: no `npm run dev` in this repo while page tests run; the runner stops with a message if 4501 or 4580 is taken.
  - `test/browser/`: shared Playwright fixtures (guard, scenario selection, waiting for the map), plus `test/browser/smoke/`.
  - Runners:
    - `scripts/test/run-suite.mjs` runs the page tests by default and adds their JSON report to `check-bugs`; `--skip-browser` leaves them out (D27).
    - `scripts/test/check-bugs.mjs` counts Playwright tests under `test/browser/` as well as `e2e/` (D26).
    - `scripts/test/run-e2e.mjs` is new, for e2e, with the same report handling.
    - Scripts in `package.json` (Q23): `test:browser`, `test:gate`, `verify`, `verify:step`, `test:visual`, `test:e2e` and `test:e2e:url`. WP1 measures the gate's runtime.
  - Runbook §1, §3 and §14 and the orchestrator file: test rounds are committed per step by the orchestrator (D14), and the gate names follow Q23.
  - **Rule edits in the same commit** (D5): `docs/constitution.md` ("Tests stay on this machine"), `CLAUDE.md` (Tests, Standing rules), and `docs/testing/README.md` (layers, commands, layout, limits, the map container, ports).
- **Owns:** `test/support/viewport.ts`, `test/setup.ts`, `test/app-shell/viewport-helper.test.ts`, `test/mock-api/`, `test/browser/smoke/`, `test/browser/fixtures/`, `test/browser/clock-preload.cjs`, `test/browser/net-guard-preload.cjs`, `playwright.config.ts`, `scripts/test/run-suite.mjs`, `scripts/test/run-e2e.mjs`, `scripts/test/check-bugs.mjs` (only the Playwright path rule), the `package.json` scripts, `vitest.config.mts` (only to exclude `test/browser/`), `docs/constitution.md`, `CLAUDE.md`, `docs/testing/README.md`, `docs/runbook.md`, `.claude/agents/orchestrator.md`
- **Split** (design note §9), committed back to back so the D5 rule edits land with the code:
  - **WP1a, harness core:** viewport helper and setup, mock API and its key test, config, preloads, fixtures, smokes, Vitest exclude. Gate: `npm run verify` (today's script), then `npx playwright test test/browser/smoke`, each alone.
  - **WP1b, runners and rules:** `run-suite.mjs`, `run-e2e.mjs`, the scripts, the `check-bugs` path rule, the `[BUG]` sample, the doc and rule edits. Gate: `verify:step`, alone; report the runtime.
- **Smoke tests (§5):** all green on today's code. See §5.

### WP2 Seam: map test hook
- **Kind:** implementing (production seam, Q8 = a). The exact form is in §5.
- **Owns:** `services/CultureMap.ts` (the seam only), `test/browser/smoke/map-idle.spec.ts`, and `test/app-shell/map-test-hook.test.ts`
- **Review:** Opus reviewer, given the plan step and the diff.
- **Gate:** `verify:step`.

### WP3 Mock data world (recorded, D17, Q22)
- **Kind:** groundwork, with a short design note (record set, date shifting, image handling, `__typename`).
- **Changes:**
  - `scripts/test/record-world.mjs`: a tool the owner runs on purpose, never a test. It runs this repo's queries (no mutations) against a seeded API on loopback, with the seed's known slugs. It also fetches `/geojson` and downloads the referenced images. It shifts every date by whole days so the seed's "today" becomes the pinned day (D16), fixes volatile timestamps, and rewrites image URLs to the mock API.
  - `test/fixtures/world/recorded/` and `test/fixtures/world/images/`: the recorded data, used by both the mock API and the jsdom tests.
  - `test/fixtures/world/manual/`: the hand-written mutation answers and error scenarios.
  - `scripts/test/check-fixtures.mjs`: checks that every operation the app sends has a fixture.
- **Owns:** the paths above, plus `test/fixtures/frontendSettings.ts` (it becomes a re-export; the smoke tests stay unchanged).
- **Needs:** a seeded API (Q22). A re-recording is reviewed like a snapshot change: the owner decides.
- **Gate:** `verify:step`. The home, map and detail pages render against the default scenario without a mock error.

### WP4–WP7 jsdom tests (up to three at a time, each in its own directories)
- **WP4 App shell, providers, hooks** (`test/app-shell/`): `parseSettings`, `useIsBreakPoint` per band, the JS branches of `Header` and `MobileNav` per band, `MobileNav` (open, close, `Escape`, close on route change), `UserTracking` (cookie, script injection, `Escape`), `LoadingBar`, `PageTitle` back, `MultiLangHtml` link handling, `ShareIcons` (with `detect-it` mocked), `CultureMap.getCenterOffset` and `getBoundsPadding` per band.
- **WP5 Lists and filters** (`test/map/`, `test/events/`): the `where` and URL building of the location filter, the event date ranges (today, tomorrow, weekend on every weekday, 7 days, a chosen date, across DST), reset, load more (`fetchMore` merge), and quick search (3 characters, debounce, modules per language, the URLs it pushes).
- **WP6 Suggestion forms** (`test/suggestions/`): validation messages for both forms in both languages, the submit payload (the values sent to the API), uploads (axios mocked: progress, cancel, the counter that blocks submit), `FormNavigationBlock`, and event dates (`useFieldArray`).
- **WP7 Detail modules and data functions** (`test/locations/`, `test/tours/`, `test/pages/`, `test/homepage/`, `test/embed/`): `getStaticProps`/`getStaticPaths` with a stubbed Apollo (notFound, revalidate, the preview header only on preview reads), the taxonomy grouping, the location's event window, tour stop indices (0, last, out of range), and embed code generation.
- **Kind:** implementing tests. **Changes:** none in production.
- **Gate per step:** `verify:step` (Q23).

### WP8–WP12 Playwright page tests
They run one at a time (§7). Each spec states which projects it runs in.
- **WP8 Shell and navigation** (`test/browser/shell/`): header, menu button and toolbar per band, the mobile menu, language switch on every route pair, the consent banner (including short landscape heights), 404, skip link, and the keyboard path through the header.
- **WP9 Map page** (`test/browser/map/`):
  - filters and their URL, the list and load more;
  - the map loads with the real style (`mapStyle: "real"`: style, tiles and glyphs from `cm-map`, `/geojson` from the mock). This is the main spec that covers tile rendering; every other map spec uses the flat style;
  - marker and cluster clicks, popups (touch: first tap shows the popup; mouse: hover);
  - spiderfy, zoom buttons, the geolocation button (mobile band with touch only);
  - drawer open and close (chevron ≥992, outside strip <992, pan gesture on touch), and the map and list staying in step.
  - **Map interaction cases** (real input; checks go through the probe, Q21; each waits for `idle`):
    - zoom buttons (±1, centre kept);
    - wheel and double-click zoom (the point under the cursor stays put);
    - pinch on touch, drag to pan, and the map limits;
    - a cluster click zooms in and splits the cluster; a deep cluster spiderfies;
    - pin → popup → page (mouse: hover, then click; touch: tap, then the link);
    - a list item centres the map with the target clear of the drawer;
    - after a filter, the visible points match the list and the map fits them;
    - the tour path and the active stop; the home highlights follow the scroll;
    - geolocation, with a position set by Playwright inside and outside the area.
  - **Real-map cases** (`mapStyle: "real"`): tiles requested at the current zoom and again after zooming; base-map features rendered; no tile, glyph or style errors.
- **WP10 Events** (`test/browser/events/`): the list with date ranges and the calendar popover per band, event detail, and the route twins.
- **WP11 Home, tours, location, content pages** (`test/browser/content/`): the home mission statement and highlights (vertical panel <720, drawer ≥720), tour detail (carousel <720 with scroll driving the map; the list ≥720), tour stops and the introduction, location detail, content pages, and back links with scroll restoration.
- **WP12 Forms and embeds** (`test/browser/forms/`, `test/browser/embed/`): both forms end to end against the mock (fill in, upload, submit, success), the layout per band, the embed creators (copy and preview), and the embed pages (`LayoutLight`; a map click opens a new tab).
- **Kind:** implementing tests. **Changes:** none in production.
- **Gate per step:** `verify:step` (Q23).

### Replan after WP7 (D40–D46)
- **WP8r:** triage `test/browser/shell/` (keep / move to jsdom / drop, bands per D41, languages per D42), write `test/browser/render/` with the helper `expectRendered` (D45), and the "Which layer" section of `docs/testing/README.md`. Commit with the runbook edit.
- **Parallel trial (D43):** its own step, after WP8r.
- **WPcov (D44):** coverage tooling and baseline, after the trial.
- **WP9–WP12:** each prepared folder is triaged first (spec and jsdom work, in parallel), then run, gated and committed one at a time; each adds its pages to the render check.
- **WPcov2 (D48):** coverage of the browser layers (page tests and e2e: client side through the browser, server side through `next dev`) and a merged total, with its own dev dependency, installed alone. After WP12, before WP13.
- **WP14:** adds `distDir: process.env.NEXT_DIST_DIR || ".next"` to `next.config.js` (D50, Q50 B), so e2e and page tests can run side by side.
- **Build check (D49):** one `npm run build` in the gate worktree against the mock API, before the final verification.
- Full text: decisions D40–D50.

### WP13 Visual baselines (outside the gate)
- `test/browser/visual/*.visual.spec.ts`: one screenshot per page type and band, with the clock and data fixed per Q16. The map uses the flat test style (D12), so pins, clusters, tour paths and controls stay in the screenshot without tile noise. The WP2 idle signal tells the test when to take it. Two screenshots with the real style (map page, Desk and Mob) are masked. Baselines are for this Mac only, under `test/browser/__screenshots__/`. The owner approves the first set (runbook §10).
- **Gate:** `verify:step`, then `test:visual` twice, with no difference between the two runs.

### WP14 E2E happy paths (blocked until §6 lands)
- `test/e2e/` with its own Playwright config (or project).
  - **`url` mode first:** your running dev install (`E2E_API_URL`). A guard refuses any host that isn't loopback.
  - **`source` mode:** starts the `cm-monorepo` entry point from §6.
  - About 8 journeys, in German and English: home → map → location; map filter → location; events today → event; quick search → result; tours → tour → stop; content page; suggest a location (`source` only, because it writes data); an embed page.
  - Assertions use seed titles and slugs relative to today. No IDs, no counts, no exact dates.
- **Gate:** `verify:step`, then `test:e2e` in each mode that is available.

### WP15 Bug list, WP16 verification, handover
- As runbook §4 steps 6–9.
- Verification also checks four things:
  - every case ID has a test;
  - the diff holds no production change except the WP2 seam;
  - no `[BUG]` proof exists only in e2e (Q18);
  - `test:browser` and `test:visual` pass, each run twice.

### §4a ID blocks (Q18)
| Step | Block |
|---|---|
| WP1, WP2, WP3 | `block(1)` FE-101…119, SEC-101…119 (harness finds) |
| WP4 | `block(4)` |
| WP5 | `block(5)` |
| WP6 | `block(6)` |
| WP7 | `block(7)` |
| WP8 | `block(8)` |
| WP9 | `block(9)` |
| WP10 | `block(10)` FE-1001…1019 |
| WP11 | `block(11)` |
| WP12 | `block(12)` |
| WP13 | `block(13)` |
| WP14 | `block(14)` |

### §4b Playwright projects (from the breakpoint inventory)
| Project | Viewport | Input | Band it pins |
|---|---|---|---|
| `xs` | 320×640 | touch | below 336 (only for the specs that need it) |
| `mobile` | 390×844 | touch | 336–719 portrait |
| `mobile-landscape` | 667×375 | touch | 336–719, short height |
| `phablet-landscape` | 844×390 | touch | 720–991, short height |
| `tablet` | 768×1024 | touch | 720–991 portrait |
| `tablet-landscape` | 1024×768 | touch | 992–1199 |
| `desktop` | 1280×800 | mouse | 1200–1919, below the 1360 header threshold |
| `desktop-l` | 1440×900 | mouse | 1200–1919, above 1360 |
| `wide` | 1920×1080 | mouse | 1920 and up |

The default set for page specs is `mobile`, `mobile-landscape`, `phablet-landscape`, `tablet-landscape` and `desktop`. The other projects run only for the specs that need them.

## 5. Harness changes and seams
| File | Change | Why | Smoke test that proves it |
|---|---|---|---|
| `test/setup.ts`, `test/support/viewport.ts` | a controllable `matchMedia` with named bands | jsdom can't test breakpoint branches today | `test/app-shell/viewport-helper.test.ts`: each band gives the matching `useIsBreakPoint` flags |
| `test/mock-api/` | the mock API | pages fetch on the server and in the browser | `test/browser/smoke/mock-api.spec.ts`: a page's server-side and browser-side GraphQL calls both show up in `/__requests` (this also proves `.env.local` doesn't override the test env) |
| `test/browser/fixtures/` | network guard | enforces D5 | `test/browser/smoke/network-guard.spec.ts`: a request to a non-loopback host is aborted and reported |
| `playwright.config.ts` | map container check | the map needs `cm-map` running | `test/browser/smoke/map-loads.spec.ts`: the style, a tile and a glyph come from `127.0.0.1:4590` and the canvas is there |
| `test/browser/clock-preload.cjs`, `playwright.config.ts` | pinned clock (Q16): a hybrid `Date` (`new Date()` pinned, `Date.now()` ticking from the pin) in the `next dev` process via `NODE_OPTIONS`, and `page.clock.install` at the same constant in the browser, so time runs on from the pin; screenshots fix it with `setFixedTime` right before the shot (D24). The pin is `2030-03-28T10:37:00+01:00` (D28) | dates the same every day in fixtures and screenshots | `test/browser/smoke/clock.spec.ts`: a server-rendered date and a browser-rendered date both show the pinned day, with no hydration warning |
| `test/mock-api/` | map style switch (D12) | UI tests see pins and controls on a flat background without tile noise | `test/browser/smoke/map-style.spec.ts`: with the default, no tile is requested and a point layer renders; with `mapStyle: "real"`, tiles load from `127.0.0.1:4590` |
| `scripts/test/run-suite.mjs`, `run-e2e.mjs` | Playwright reports go into `check-bugs` | `[BUG]` tests in every layer | a deliberate `[BUG]` sample in a temporary spec shows up in the bug report. The sample is removed in the same step |
| **Seam** `services/CultureMap.ts` | When `NEXT_PUBLIC_TEST_HOOKS === "1"`, the map is created with `fadeDuration: 0` and exposes a read-only `window.cmMapProbe` (Q21): `idle` (true on maplibre's `idle`, false on `movestart`), `idleCount` (goes up on every `idle`, so a test waits for the next one, D29), `zoom()`, `center()`, `bounds()`, `renderedFeatures(layerId)` and `screenPoint(lng, lat)`. Without the variable, nothing changes. | stable map screenshots, and waiting without sleeps | `test/browser/smoke/map-idle.spec.ts` (hook on), plus a jsdom test showing that with the variable unset the map options carry no `fadeDuration` and `window` gets no property. Only Playwright's `webServer` sets the variable |

## 6. Monorepo requests (the owner starts them in a `cm-monorepo` session; they must land on `staging`)
1. **Backport the dev seed to `staging`** (D3), adapted to the `staging` schema.
2. **Make the seed independent of the weekday** (D4), so the feature-record IDs stay the same from day to day.
3. **An entry point that serves the API for the frontend**, e.g. `npm run e2e:serve-api`. It:
   - starts a throwaway Postgres, migrates and seeds it, then starts the API from source on its own port (e.g. 4599);
   - uses its own state file, sets `CORS_ALLOWED_ORIGINS` to include `http://127.0.0.1:4502`, and keeps crons inert;
   - prints `READY <url>` when it's up, and tears itself down on SIGTERM.
4. **Change the dev-seed `DESIGN.md` row** "the dev data set is never used by tests" to match D5.

Optional: the admin app's e2e points `VITE_MAP_JSON` at `cm-map`. The request text is in `work/test-rig-monorepo-request.md`.

## 7. Orchestration
- **Order:**
  - **Can start now:** WP0, then WP1, then WP2.
  - **Then, with small inline inputs per test (no recorded data):** WP4 app shell, WP5 lists and filters, WP6 forms. Up to three run at a time.
  - **Waiting for the seed on `cm-monorepo` `staging`** (D22): WP3 (recording), then WP7 and WP8–WP12 (one at a time), then WP13.
  - **Waiting for the monorepo entry point:** WP14.
  - **Last:** WP15–WP16.
  
  If the monorepo work takes long, the round can hand over after WP6 and continue as `test-rig-2`. That is the owner's call when it comes up.
- **Page-test concurrency:** fixed ports, the mock's global scenario state and one `.next` folder allow only one `next dev` at a time. Page-test steps therefore run **one after the other**. At most one page-test agent and two jsdom agents run at once. Nobody (owner included) runs `npm run dev` in this repo while page tests are running.
- **Ports** (owner: never one that `cm-monorepo` uses). `cm-monorepo` uses 1025, 3002, 3306, 4000–4002, 4173, 4498, 4499, 5000, 5432, 8025, 54321 and 55001; its planned frontend entry point (§6) uses 4599. This round uses:

  | Port | Service |
  |---|---|
  | 4501 | Next dev for page tests |
  | 4502 | Next dev for e2e |
  | 4580 | mock API |
  | 4590 | `cm-map` container |
  
  The WP1 config fails fast if one of them is already in use.
- **Run alone:** WP0 (install), and every gate.
- **Agents:** Sonnet implements. Opus writes the design notes for WP1 and WP3 and reviews WP1, WP2 and WP3. Reviews for WP4–WP14 happen when a step changes shared support files.
- **Prerequisites on this Mac:** Docker running, the `cm-map` container running on 4590, `npx playwright install chromium` (shared with `cm-monorepo`).

## 8. Owner questions
All are answered (`work/test-rig-questions.md`, recorded as D1–D23).

Defaults by analogy (applied unless the owner objects):
- Every leads list in the appendix is "probe, prove or drop with a reason", not a list of confirmed bugs.
- Route twins are tested in both languages, every time.
- Texts are asserted in the pinned locale. German is the default.
- Embeds are tested with `LayoutLight` only, no consent banner.
- The case lists per step come from the accepted screens list (D19). Its row IDs (S1, M4, …) become the case-ID prefixes.

## 9. Definition of done
- [ ] every step done and committed (Q13)
- [ ] `npm run verify:step` RESULT OK, 0 regressions. Bug report = baseline + new bugs
- [ ] `check-bugs --final`, `security-view --check`
- [ ] every case ID has a test; no production change except the WP2 seam
- [ ] `test:browser` and `test:visual` stable over two runs
- [ ] D5 is in the constitution, `CLAUDE.md` and the test README
- [ ] handover written

## Appendix: leads to probe per step
These are suspicions from the read-in. Each one is proven red by assertion under the step's block, or dropped with a reason in the step report. Case lists per step follow the owner's markup of the screens list (Q19).

**WP1 (harness):** `_middleware.ts` is never loaded (TOOLING, report only).

**WP4 (app shell):**
- `parseSettings` keeps the raw id for an unknown taxonomy.
- The settings freeze at the first render, so client-side navigation keeps the old ones.
- `MapContextProvider` crashes when the settings are missing.
- `UserTracking`: `Escape` hides the banner without storing a choice; the listener is never removed; no scrolling on short heights.
- `PageTitle` back can leave the site.
- `MultiLangHtml` sends `mailto:` and `tel:` to `window.open` and drops query and hash.
- `MobileNav`: duplicate `id="menu"`, and focus goes to an element that can't take focus.
- `Map.tsx`: the labels of the open-search and close-search buttons are swapped.
- Below 336px, `MainContent.onResize` uses the formula meant for 1920 and up.

**WP5 (lists):**
- The weekend filter on Saturday and Sunday jumps to the next weekend.
- Day steps of `+ONE_DAY` drift by an hour across DST.
- Reset misses the accessibility filter (typo `accessibilty`).
- The accordion `defaultIndex` values are hard-coded.
- `s=` is not URI-encoded (`locations.tsx`, `QuickSearchForm`).

**WP6 (forms):**
- `phone` versus `phone1`: the phone number is never sent (silent data loss).
- The upload progress percentage has an operator-precedence error.
- The `DatePicker` locale is hard-coded to `"de"`.

**WP7 (detail and data):**
- `taxonomies reduce` returns `undefined` and throws (`location.tsx`, `event.tsx`, the route twins).
- The canonical URL is built with `/tour/` (`location.tsx`, `event.tsx`).
- Location address and contact HTML go into `dangerouslySetInnerHTML` unescaped: a **SEC candidate** that needs a rating.
- `rel="no-referral"` is invalid.
- Tour stop 0 renders the introduction on the stop page.
- `locationsEmbed` sends `id: { in: 0 }` and ignores `tacc`.

**WP8 (shell, browser):** a height-only resize re-opens the drawer; the `MainContent` resize listener is missing after client-side navigation; `UserTracking` clipping in landscape below 720.

**WP9 (map, browser):**
- The clustered and unclustered views never remove their listeners, so a re-render gives double navigation and double popups.
- The `geolocationUpdate` stale closure pans on every update, and the watch isn't cleared.
- `MapUserLocation.clear` doesn't reset its hash.
- `/geojson` has no error handling, so the map never becomes ready.
- `fitToBounds` ignores its computed options.
- Popup texts after a language switch.

**WP11 (content, browser):**
- `isMobileRef` on the home page is set only at mount.
- A tour with 0 stops shows an empty panel.
- Map controls are hidden below 720 on home and tour (an **owner question**, not a bug, until decided).

**WP12 (embed, browser):** `window.open(…, "_ blank")` typo, and no `/en` prefix in English embeds.

## Appendix B: screens and interactions in scope (D19)
The owner accepted the pre-marks (M = must, N = nice to have). Each step turns its rows into cases whose IDs start with the row ID (e.g. `M4-1`).

**Bands** (from the code):
- XS below 336
- **Mob** 336–719
- **MobL** 667×375 landscape (mobile layout)
- **PhL** 844×390 landscape (tablet layout)
- **Tab** 720–991
- **TabW** 992–1199
- **Desk** 1200–1919
- **Wide** 1920 and up

Touch is on for Mob, MobL, PhL, Tab and TabW. Mouse is used for Desk and Wide.

### B1. App shell (every page)
| # | Screen / interaction | Bands | Layer | Rec|
|---|---|---|---|---|
| S1 | Header: inline nav (Desk+), menu button (Tab–TabW), search button (Tab only); nav width limit below 1360 | all | J+P | M |
| S2 | Bottom toolbar on Mob (menu, search, suggest location) | Mob, MobL | P | M |
| S3 | Mobile menu: open, close, `Escape`, close on navigation, focus trap, scroll lock; width per band | Mob–TabW | J+P | M |
| S4 | Language switch on every route pair (DE ↔ EN), including the page without an English twin (suggest event) | Mob, Desk | P | M |
| S5 | Consent banner: accept, decline, `Escape`, cookie kept; layout on short landscape heights | Mob, MobL, Desk | J+P | M |
| S6 | Quick search: 3-character minimum, results, "show on map" and "show in events", `Escape`, events only in DE | Mob, TabW, Desk | J+P | M |
| S7 | Drawer (content panel over the map): chevron toggle (TabW+), tap the outside strip to close (below 992), pan gesture on touch, re-open on resize | Mob–Desk | P | M |
| S8 | Footer: links, back to top, toolbar clearance on Mob | Mob, Desk | P | N |
| S9 | Skip link and keyboard path through the header | Desk | P | N |
| S10 | 404 and 500 pages, both languages | Mob, Desk | J+P | M |
| S11 | Loading bar on route change | Desk | J | N |

### B2. Map (`/karte`, `/en/map`, with filter)
| # | Screen / interaction | Bands | Layer | Rec|
|---|---|---|---|---|
| M1 | Map loads: style, tiles and points from `/geojson`; controls visible per band | all | P | M |
| M2 | Filter form: keyword, categories, "and"/cluster switches, reset; the URL follows the filter (`/karte/<filter>` reloads the same filter) | Mob, Desk | J+P | M |
| M3 | Location list: cards per band, load more, map and list stay in step | Mob, Tab, Desk | P | M |
| M4 | Marker click/tap → popup → location page (mouse: hover popup and click; touch: first tap shows the popup, then "View location") | Mob, Desk | P | M |
| M5 | Cluster click → zoom; deep cluster → spiderfy, legs clickable | Mob, Desk | P | M |
| M6 | Zoom buttons; search toggle in the map controls (TabW+) | TabW, Desk | P | N |
| M7 | Geolocation button (Mob with touch only): position, marker, out-of-bounds message | Mob | P | N |
| M8 | Map padding and centre offset per band (the drawer doesn't cover the target) | all | J+P | M |
| M9 | Map after a language switch (popup texts in the new language) | Desk | P | N |

### B3. Events (`/veranstaltungen`, `/en/events`, with filter; detail `/veranstaltung/[slug]`, `/en/event/[slug]`)
| # | Screen / interaction | Bands | Layer | Rec|
|---|---|---|---|---|
| E1 | Date ranges: today, tomorrow, weekend (on every weekday), 7 days, all; across DST | — | J | M |
| E2 | Own date via the date picker and calendar popover; position per band | Mob, Desk | J+P | M |
| E3 | Event-type and accessibility filters, reset, the URL follows the filter | Mob, Desk | J+P | M |
| E4 | Event list: cards per band, load more, empty state | Mob, Desk | P | M |
| E5 | Event detail: dates (upcoming and past), times, ticket fee and free, location(s) with map highlight, collapsed description | Mob, Desk | J+P | M |

### B4. Home, tours, locations, content
| # | Screen / interaction | Bands | Layer | Rec|
|---|---|---|---|---|
| H1 | Home: mission statement (collapsible fixed bar on Mob), highlight cards, the map shows the highlights | Mob, MobL, Desk | P | M |
| H2 | Home on Mob: horizontal card carousel; scrolling it pans the map to each highlight | Mob | P | M |
| H3 | Home on Tab+: vertical card list; scrolling the page pans the map | Tab, Desk | P | M |
| T1 | Tours list: cards per band | Mob, Desk | P | M |
| T2 | Tour detail: introduction, stop carousel (Mob) and list (Tab+), path and stops on the map, scroll → highlight stop | Mob, Desk | P | M |
| T3 | Tour stop pages: next and previous, introduction (stop 0), back to the tour with scroll restored | Mob, Desk | J+P | M |
| L1 | Location detail: hero, address, contact, accessibility, categories, upcoming events (100-day window), share icons (touch extras) | Mob, Desk | J+P | M |
| C1 | Content page: intro, HTML content, internal links stay in the app, external links open a new tab, mail and phone links | Mob, Desk | J+P | M |
| B1 | Back links (page title arrow) inside the site and from an external referrer | Mob, Desk | J+P | M |

### B5. Suggestion forms (`/ort-vorschlagen`, `/en/suggest-a-location`, `/veranstaltung-vorschlagen`)
| # | Screen / interaction | Bands | Layer | Rec|
|---|---|---|---|---|
| F1 | Validation messages (empty, format) in both languages; jump to the first error | Mob, Desk | J+P | M |
| F2 | Image upload: drop or select, size limit, progress, cancel, submit blocked while uploading, image processing status | Mob, Desk | J+P | M |
| F3 | Submit: the values sent to the API, the success state | Mob, Desk | J+P | M |
| F4 | Event dates: add and remove dates, times, defaults | Desk | J+P | M |
| F5 | Leave with unsaved changes → confirm (route change and closing the tab) | Desk | J+P | M |
| F6 | Two-column rows per band | Mob, Tab, Desk | P | N |

### B6. Embeds
| # | Screen / interaction | Bands | Layer | Rec|
|---|---|---|---|---|
| X1 | Embed creators (search, select, tour): options, code and preview, copy | Desk | J+P | M |
| X2 | Embedded map (`/embed/search`, `/embed/tour/[slug]`): map only, logo, a click opens the site in a new tab (both languages) | Mob, Desk | P | M |

### B7. Visual baselines (one screenshot per page type and band; outside the gate)
| # | Pages | Bands | Rec|
|---|---|---|---|
| V1 | Home, map, location, events, event, tours, tour, tour stop, content page, both forms, 404 | Mob, MobL, PhL, TabW, Desk | M |
| V2 | The same in Wide and XS | Wide, XS | N |

### B8. E2E happy paths (against the real API; read-only unless noted)
| # | Journey | Rec|
|---|---|---|
| R1 | Home → map → location (DE and EN) | M |
| R2 | Map filter → location | M |
| R3 | Events "today" → event | M |
| R4 | Quick search → result | M |
| R5 | Tours → tour → stop | M |
| R6 | Content page | N |
| R7 | Suggest a location, submit (`source` mode only, because it writes data) | M |
| R8 | Embed page | N |
| R9 | Preview mode via `/api/preview` with a token from the API | N |

