# Plan: round `deps`

Status: **approved by the owner on 2026-11-26; ran overnight 2026-11-26/27 under D9; handover in `planning/deps/handover.md`.** It starts after `chakra-3` and `next-16` close; at go every version and every fact marked *(re-check)* is checked against their handovers.
Kind: upgrade
Branch: `chore/upgrade`, continuing after `chakra-3` and `next-16` (D8)
Decisions: `planning/deps/decisions.md` (D1…, each with its kind)
Questions: `work/deps-questions.md` (wins over §6)
Work items: `work/deps/_common.md`, `work/deps/brief-WP1.md` (tests first), `work/deps/brief-WP2.md` (everything but the map), `work/deps/brief-WP3.md` (the map)
Runbook: `docs/runbook.md`
Replaces: `planning/backlog/maplibre-upgrade.md` (its WP1–WP4 fold into WP1 and WP3 below; its answers Q1–Q3 stand as D1–D3). The backlog file can be deleted at go.

## 1. Goal, non-goals, contract
- **Goal:** every dependency that `chakra-3` and `next-16` leave behind goes to its latest version, in **three steps** (D4):
  - **WP1, tests first:** the missing pins for Apollo, the forms, i18n and the map, written and green on today's code; the spiderfy baselines on maplibre 2, approved by the owner. No dependency and no production change.
  - **WP2, everything but the map:** Apollo Client 4, the forms (react-hook-form, `@hookform/resolvers` 7, yup 1), i18n (next-i18next 16, react-i18next 18, i18next 27, i18next-cli), the minor bumps, the test and type tooling (TypeScript 7 (D7), `@types/node` 24, vitest, vite 8), and the removal of unused packages.
  - **WP3, the map:** `maplibre-gl` 2 → 6 in one jump (D1), WebGL2 as the browser floor (D2), a notice for visitors without WebGL2 (D3).
  - Each step leaves `verify:step` green. WP2 changes nothing a visitor sees (`test:visual` zero differences, apart from D5); WP3's canvas differences are approved by the owner.
- **Non-goals:**
  - Next.js, React, `@types/react*`, ESLint config, Chakra, Emotion (earlier rounds).
  - `react-dropzone` and `sass` (removed by `chakra-3` WP9, `FileUpload` and `globalCss`) *(re-check)*.
  - **Held majors**, each with its reason (§2): none planned. ESLint is gone (next-16 moved lint to Biome).
  - Biome, fallow, the reformat (backlog); fixing open bugs unless a step rewrites the code (bug policy); map redesign.
- **Contract that stays:** `docs/rules/contract.md`. No GraphQL document changes. The preview token goes only with preview reads. The request headers the API sees stay as today, `Accept` included (Apollo 4 changes its default; we set today's value).
- **Monorepo:** none. `record-frontend-documents.mjs --check` runs in WP2's gate as a proof (Apollo and `graphql` move).

## 2. Facts that overrule assumptions
| Assumption | What the code / release notes / registry say | Consequence |
|---|---|---|
| "Latest" means TypeScript 7 | TS 7 (native port) ships no JS compiler API. Next 16 runs `tsc` as a CLI by default, which works; `typescript-eslint`, which capped TypeScript below 6.1, left with ESLint in next-16 | TypeScript 7.0.x (D7), with 6.0.3 as the fallback if a package needs the JS API. `target: es5` and `baseUrl` were deprecated in 6 and removed in 7: `tsconfig.json` edits, no runtime effect (SWC compiles) |
| "Latest" means ESLint 10 | `eslint-plugin-react` 7.37 and `eslint-plugin-jsx-a11y` 6.10 (in `eslint-config-next` 16) peer up to ESLint 9 | ESLint stays on 9 (the `next-16` choice) |
| Apollo 4 is imports only | Hooks and `ApolloProvider` move to `@apollo/client/react` (codemod). Besides that: **`errorPolicy` now covers network errors**: our `watchQuery.errorPolicy: "ignore"` would hide every network error, so the list, quick-search and image-poll error UI goes silent (pinned by `test/map/list-errors.test.tsx`). **`useLazyQuery` drops hook-level `variables`**: `hooks/useImageStatusPoll.ts` calls `triggerPoll()` without arguments, so the poll would send no `id`. `onError` → `ErrorLink`; `from` → `ApolloLink.from`; mutation `result.errors` → `result.error`; `notifyOnNetworkStatusChange` defaults to true; `HttpLink` sends `Accept: application/graphql-response+json,…` | WP2 handles each (§4). `rxjs` and `graphql` become explicit dependencies (peers) |
| `getStaticProps` does not use Apollo | 24 page files call `client.query` (settings, home, 404/500, the forms, map and list pages); they read only `data` | v4's `error` instead of `errors` does not hit page props; `test/pages/backend-errors.test.ts` pins the API-failure behaviour |
| yup 1 is typing only | `when({ is, then: <schema> })` must become `then: (s) => s.required()`; otherwise validation throws and **neither suggestion form can be sent**. `required()` failure types change; `email()` uses a looser regex; `mixed` is no longer the base class | Fixed in WP2. Existing tests catch the `when` break (`uploads.test.tsx`, `event-form.test.tsx`); WP1 pins the edge cases |
| `@hookform/resolvers` 7 is a drop-in | It needs yup ^1 and react-hook-form ≥7.55; `yupResolver(schema)` stays | Moves with yup |
| next-i18next 16 is a drop-in | Pages-router imports move to `next-i18next/pages` and `next-i18next/pages/serverSideTranslations` (~41 files incl. `test/support/renderApp.tsx`); it needs react-i18next ≥14; react-i18next 18 needs i18next ≥27; i18next 27: `fallbackLng` default `false`, empty strings fall back. The `t(key, "default", opts)` form is used ~178 times and the guides do not confirm it for 27 | i18n moves together in WP2; WP1 pins the `t` form, plurals and the missing-key fallback |
| i18next is a dependency | It is transitive today (23.16) | Becomes direct, at the version `i18next-cli` pins exactly (27.2.2 today), so `npm ls i18next` shows one copy |
| Seven packages are in use | No reference: `@svgr/webpack` (only a commented-out block in `next.config.js`), `nth-check` (only `@svgr/webpack` pulls it), `patch-package` (no `patches/`, no `postinstall`), `autoprefixer` and direct `postcss` (no PostCSS config), `@babel/plugin-syntax-import-assertions` (no Babel config), `maplibregl-spiderfier` (never imported; `services/MapSpiderfier.ts` is the port), `@types/detect-it` (`detect-it` ships its types) | Removed in the step that owns the area, each after a last grep |
| The maplibre facts of the backlog plan | Still hold (ESM only, worker URL, nested properties as objects, cluster methods as Promises, WebGL2) *(re-check against the next-16 handover: Turbopack)* | WP3, with a spike at its start |
| Spiderfy has a picture | No visual spiderfy test and no no-WebGL test exist; only geometry (M5-2, M5-6 in `markers.spec.ts`) | WP1 writes them on maplibre 2; the owner approves the baselines before WP3 |

## 3. Dependency map
Exact versions as of 2026-11-26, re-checked with `npm view` at go. `--save-exact`; no `--legacy-peer-deps`, no `--force`.

| Package | Now (after next-16) | Target | Peer requirements | Step |
|---|---|---|---|---|
| `@apollo/client` | 3.13.9 | 4.3.8 | `rxjs ^7.3`, `graphql ^16 \|\| ^17`, react ≥19-rc | WP2 |
| `graphql` | 16.11 (transitive) | 17.1.0, direct (16.15.0 if 17 changes printed documents, see WP2) | — | WP2 |
| `rxjs` | 7.8.2 (transitive) | 7.8.2, direct | — | WP2 |
| `react-hook-form` | 7.65.0 | 7.92.0 | react ^19 | WP2 |
| `@hookform/resolvers` | 2.8.8 | 7.0.9 | `react-hook-form ^7.55`, `yup ^1` | WP2, with yup |
| `yup` | 0.32.11 | 1.7.1 | — | WP2 |
| `next-i18next` | 14.0.3 | 16.5.2 | next ≥14.1, `i18next ≥23.7.13`, `react-i18next ≥14` | WP2, i18n group |
| `react-i18next` | 13.5.0 | 18.0.3 | `i18next ≥27.0.1`, TS ^5–^7, node ≥22 | WP2, i18n group |
| `i18next` | 23.16.8 (transitive) | the version `i18next-cli` pins (27.2.2), direct | node ≥22 | WP2, i18n group |
| `i18next-cli` (dev) | 1.24.20 | 1.95.3 | pins i18next and react-i18next exactly | WP2, i18n group |
| `axios`, `js-cookie`, `lodash`, `react-icons`, `react-spinners` | 1.12.2, 3.0.1, 4.17.21, 5.3.0, 0.17.0 | 1.21.1, 3.0.8, 4.18.1, 5.7.0, 0.17.1 | — | WP2 |
| `@types/js-cookie`, `@types/lodash` (dev) | 3.0.1, 4.14.178 | 3.0.6, 4.17.27 | — | WP2 |
| `@types/node` (dev + `overrides`) | 20.8.4 | 24.19.4 (the runtime's major, not 26) | vitest wants ^22 \|\| ≥24 | WP2 |
| `typescript` (dev) | 5.9.3 | 7.0.x (D7; fallback 6.0.3) | a consumer of the JS compiler API | WP2 |
| `vitest`, `@vitest/coverage-v8` (dev) | 5.1.1 | 5.1.2 (exactly coupled) | vite ^6.4 \|\| ^7 \|\| ^8 | WP2 |
| `vite` (dev, direct pin against drift) | 6.4.6 | 8.4.0; `vitest.config.mts`'s `esbuild: { jsx }` option moves to Vite 8's equivalent | — | WP2 |
| `esbuild` (dev) | 0.25 (transitive via vite 6) | latest, direct: `test/support/coverage-mcr.mjs` imports it, and Vite 8 no longer brings it | — | WP2 |
| `monocart-coverage-reports` (dev) | 3.2.1 | 3.3.0 | — | WP2 |
| `prettier` (dev) | 2.5.1 | 3.10.1; no file is reformatted (nothing runs it; Biome replaces it later) | — | WP2 |
| `@svgr/webpack`, `nth-check`, `patch-package`, `autoprefixer`, `postcss` (direct; the `overrides` entry stays as `next-16` left it), `@babel/plugin-syntax-import-assertions`, `@types/detect-it` | — | removed | — | WP2 |
| `maplibre-gl` | 2.1.9 | 6.19.0 | node ≥16.14; ES2022, WebGL2, ESM only | WP3 |
| `maplibregl-spiderfier` | 1.0.11 | removed (with the dead copy `components/app/MapCustomSpiderify.ts`) | — | WP3 |
| **Held** none (ESLint removed in next-16) | — | — | — | — |

## 4. Steps
Each step is one commit, runs alone (install) and leaves the tree green.

### WP0 Baseline (alone, short; not a step)
- `CURRENT_ROUND = "deps"`, scopes `deps-wp1` → `block(29)`, `deps-wp2` → `block(30)`, `deps-wp3` → `block(31)` in `scripts/test/bug-scopes.mjs` *(re-check: `next-16` uses 26–28)*.
- Baseline on the untouched tree: `npm run verify:step` (`CM_TEST_RUN_ID=deps-wp0`), `npm run test:build`, `npm ls` of every package in §3 → `work/deps-baseline/`. No numbers are reused from an earlier round (runbook §4).

### WP1 Tests first
- **Kind:** groundwork (tests and harness only); no install, no production change. Work item: `work/deps/brief-WP1.md`.
- **Tests written first** (green on today's code; jsdom unless a browser-only reason is named):
  - *Apollo:* the image-status poll sends the image id and stops on an error (real client, stubbed `fetch`) *(re-check: `chakra-3` rewrites `FieldImageUploader`)*; the request headers the API sees (`Accept`, `content-type`, the preview token on preview reads only) for one query and one mutation; a submit of each suggestion form through the **real** `useMutation` (success text and the write-error text), since the ten suggestion specs replace the hook.
  - *Forms:* `postCode` with `""`, `"0123"`, `"12 345"` (message and the payload's type); an empty optional email and URL are accepted; the `setLocale` default messages (`required`, `email`, `url`, `max`, `min`) in de and en; the quick search's `min(3)` message; one email the old regex rejects and one it accepts (pins today's verdicts; a change is a behaviour change → owner).
  - *i18n:* `events.totalCount` and `locations.totalCount` in `_one` and `_other`, de and en; the interpolations `chooseDay` and `filesize*`; what a missing key shows (today: the default text) in both languages; the `t(key, "default", opts)` form; `getStaticProps` page props carry `_nextI18Next` with the locale for de, en and no locale (one route per page type).
  - *Map (for WP3, on maplibre 2; page tests, browser-only reason: WebGL):* the backlog plan's set, unchanged: spiderfy shots (2-leg circle, 12+ spiral, a leg popup open; `@desktop`, `@mobile`; flat style; each with the canvas and with `hideCanvas`), spiderfy geometry (distance and angle from the cluster point, no overlap, every leg navigates), popup anchor (flat and real style), labels draw (`cluster-count`, tour numbers; real style), and what a visitor without WebGL sees (`[BUG]` from `block(29)` if today's page breaks).
- **Owns:** new files under `test/suggestions/`, `test/app-shell/`, `test/pages/`, `test/map/`, `test/browser/map/`; `test/browser/visual/spiderfy.visual.spec.ts` and its baselines; `test/browser/map/helpers.ts` (shared `spiderfy()`, moved from `markers.spec.ts`); `test/mock-api/` (spiderfy world override); `playwright.config.ts` or an init script (no-WebGL switch); `docs/known-bugs/*.md` for any bug found; `docs/testing/README.md` for the new helpers.
- **Closes:** none. **Keeps:** every existing test unchanged.
- **Test changes expected:** only `spiderfy()` moving to the helper (setup); new baselines, approved by the owner on the review page (`visual:review:new`).
- **Contract impact:** none.
- **Gate:** `verify:step` RESULT OK; passed = baseline + new tests; bug report = baseline + any new `[BUG]`; page-test budget checked (runbook §6); `test:visual` for the new shots only, owner-approved.
- **Undo:** `git revert`.

### WP2 Everything but the map
- **Kind:** implementing; runs alone. Work item: `work/deps/brief-WP2.md`.
- **Changes:**
  - *Apollo 4:* codemod `@apollo/client-codemod-migrate-3-to-4` (diff read line by line), then by hand: `watchQuery.errorPolicy: "all"`, so network errors reach the error UI as today, and GraphQL errors now show it too (D5); `useImageStatusPoll` passes `{ variables: { id } }` to `execute`; `ErrorLink`, `ApolloLink.from`, `ServerError` in `retryIf` (4xx still not retried); mutation checks read `result.error`; `HttpLink` sends today's `Accept` value; unhandled `AbortError` from lazy queries does not reach the console.
  - *Forms:* every `when()` in `suggest-location.tsx` and `suggest-event.tsx` with function branches, on the typed schema (`string()`, `boolean()`), not `mixed()`; `config/index.ts` `setLocale` and `config/translations.ts` to yup 1's shape; resolver import unchanged.
  - *i18n:* imports to `next-i18next/pages…` in every page, hook and `test/support/renderApp.tsx`; `fallbackLng` set explicitly to the default locale if the pins show a difference; nothing else.
  - *TypeScript 7 (D7):* the `tsconfig.json` edits typecheck asks for (TS 6 deprecated, TS 7 removes) (`target`, `baseUrl` → relative `paths`); type fixes; no runtime change.
  - *Minor bumps, tooling, removals* per §3; `docs/architecture.md` (versions-free: Apollo error policy, i18n imports), `docs/testing/README.md` if a helper or command changed.
  - *If the gate goes red without a clear cause,* the step is split by library group (Apollo, forms, i18n, tooling) and not retried (runbook §11). The owner hears of it first.
- **Breaking changes and how each is handled:** §2 rows Apollo, yup, resolvers, next-i18next/react-i18next/i18next, TypeScript; details in `work/deps/brief-WP2.md`.
- **Owns:** `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.mts`, `services/apolloClient.ts`, `provider/AppApolloProvider.tsx`, `hooks/useImageStatusPoll.ts`, `hooks/useAppTranslations.ts`, `components/**` and `pages/**` files that import Apollo, i18n or yup (route twins come along: `ort-vorschlagen`/`suggest-a-location`, `ort/`/`location/`, `karte/`/`map/`, `veranstaltungen/`/`events/`, …), `config/index.ts`, `config/translations.ts`, `i18next.config.ts`, `next-i18next.config.js`, `utils/dateHelpers.ts`, `next.config.js` (only the svgr comment block); test setup: the ten `test/suggestions/*` specs that mock `@apollo/client`, `test/support/renderApp.tsx`, `test/mock-api/keys.test.ts`, `test/fixtures/world/world.test.ts`; docs as above.
- **Closes:** none planned. If D5 turns `[BUG] FE-1312`, `FE-1313` or `FE-1314` green, they are closed under runbook §9 in this step.
- **Keeps:** every test (WP1's included) unchanged in its assertions; FE-601…608, FE-1309 red by assertion.
- **Test changes expected (runbook §10):** `vi.mock("@apollo/client")` in the ten suggestion specs → `@apollo/client/react` (setup); `print`/`addTypenameToDocument` import paths in `test/mock-api/keys.test.ts` and `test/fixtures/world/world.test.ts` (setup); `renderApp`'s next-i18next import (setup).
- **Contract impact:** none; `record-frontend-documents.mjs --check` and the mock-API key test prove it. If `graphql` 17 changes a printed document or a mock key, the worker stops: `graphql` 16.15.0 instead (D6).
- **Gate:** `verify:step` RESULT OK, 0 regressions; `test:visual` with **zero differences** (any difference: owner); `test:build` (Apollo renders every page at build time); lockfile diff: only §3's WP2 packages and their own dependencies; `npm ls` one copy each of `i18next`, `react-i18next`, `graphql`.
- **Undo:** `git revert` (WP1 stays).

### WP3 The map: maplibre-gl 6
- **Kind:** implementing; runs alone; the core-stack step for the map. Work item: `work/deps/brief-WP3.md`.
- **Spike first** (throwaway worktree, nothing committed, `work/deps-wp3-spike.md`): (1) `next build` and pages-router server rendering with ESM-only `maplibre-gl` imported at module top level; if not, the smaller of a config change or loading maplibre on the client only (`Popup`/`LngLatBounds` built lazily, `import()` in `CultureMap.init`); (2) the worker via `setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url))` in `next dev`, `next start` and the embed iframe on Turbopack; (3) WebGL2 in headless Chromium, else which launch flag; (4) the Vitest mock with named exports. **Stop and report** if (1) needs more than the client-only load or (3) has no flag.
- **Changes:** `new Marker(element)` → `new Marker({ element })` (`services/MapSpiderfier.ts`, `services/MapUserLocation.ts`); feature properties `title`/`slug` read as objects (`MapViewClustered`, `MapHighlights`, `MapTour`); `text-field` tokens → `["get", …]`; named imports; cluster methods as Promises on `GeoJSONSource` (`MapViewClustered › render`); `attributionControl` stays single; the spike's server-rendering and worker result; the no-WebGL2 notice (de/en) in the map area (D3); `GeoJSONSource.setData` one argument; strict paint/layout typing; `zoomLevelsToOverscale` default kept unless a test or shot differs (then ask). `maplibregl-spiderfier` and `components/app/MapCustomSpiderify.ts` removed; `docs/testing/coverage-exclusions.md` fixed.
- **Owns:** `services/Map*.ts`, `services/CultureMap.ts`, `provider/MapContextProvider.tsx` and `components/app/Map.tsx` (spike result, notice), `components/app/MapCustomSpiderify.ts`, `public/locales/{de,en}/common.json` (notice text only), `package.json`, `package-lock.json`, the five jsdom specs that `vi.mock("maplibre-gl")` (`test/map/map-services.test.ts`, `test/app-shell/map-test-hook.test.ts`, `test/app-shell/map-context-missing-settings.test.tsx`, `test/app-shell/culture-map-geometry.test.ts`, `test/embed/map-point-navigate.test.ts`), `playwright.config.ts` (GL flag only if the spike needs it), `docs/rules/site.md` (browser floor, D2; notice, D3), `docs/architecture.md` (how the map loads), `docs/testing/coverage-exclusions.md`.
- **Closes:** WP1's no-WebGL `[BUG]` if one was recorded. **Keeps:** FE-901…913 (open map bugs) red by assertion, not by error; the canvas-free spiderfy shots and the geometry test **without** difference.
- **Test changes expected:** mock factories to named exports (setup). Canvas baselines may differ: one owner review on the review page.
- **Contract impact:** none (`/geojson` and the style URL read as today).
- **Gate:** `verify:step`; `test:visual` + `visual:review` (owner approves canvas differences); `test:build`; lockfile diff: only `maplibre-gl` and its own dependencies, the spiderfier gone.
- **Undo:** `git revert` (WP1 and WP2 stay).

### WP4 Final verification and handover (runbook §4 step 7; not a step)
Plus: `npm ls` of every §3 package; grep: no `@apollo/client"` hook imports outside `/react`, no `next-i18next"` root imports, no `maplibregl-spiderfier`, `svgr`, `patch-package`.

## 5. Harness changes and seams
| File | Change | Why | Smoke test that proves it |
|---|---|---|---|
| `test/mock-api/server.mjs` + world | per-test `/geojson` override with 12+ places at one address, used only by the spiderfy specs | the spiral starts at 12 legs; the shared world and its counts stay | spiral shot finds 12+ legs; a run without it gives the baseline counts |
| `playwright.config.ts` or an init script | a page without WebGL (`getContext` stub via `addInitScript`) | the no-WebGL test | a smoke sees `getContext("webgl2") === null` |
| `test/browser/map/helpers.ts` | shared `spiderfy()` (moved from `markers.spec.ts`) | markers and visual specs | M5-2 still green |
| `playwright.config.ts` | GL launch flag, only if the WP3 spike finds no WebGL2 | v6 needs WebGL2 | `smoke/map-idle.spec.ts` green on v6 |
| ten `test/suggestions/*` specs | `vi.mock` target `@apollo/client/react` (WP2) | v4 moved the hooks | each spec's assertions unchanged and green |

No production seams.

## 6. Owner questions
Full text in `work/deps-questions.md` (wins). Answered earlier (backlog maplibre): Q1 one jump → D1; Q2 browser floor as a rule → D2; Q3 notice without WebGL2 → D3. Answered 2026-11-26: **Q4** tests first as their own step → D4; **Q5** TypeScript 6 → D7, raised to 7 by the owner once next-16 dropped ESLint; **Q6** branch `chore/upgrade` → D8. Defaults by analogy accepted as a block.

Defaults by analogy: the top of `work/deps-questions.md`.

## 7. Orchestration
- **Order:** WP0 → WP1 → WP2 → WP3 → WP4, each alone. Tests first, so every pin is committed before the code it guards changes; the app libraries before the map, so WP3's screenshot review shows only maplibre.
- **Agents:** WP1: up to two `worker`s on disjoint paths (jsdom pins | map page tests and shots); no reviewer for tests-only work beyond the orchestrator's read, the owner reviews the baselines. WP2: one `worker`, one `reviewer` (Opus). WP3: a `worker` runs the spike in a throwaway worktree, then one `worker` implements, one `reviewer`. `runner` for gates, logs and screenshot differences.
- **Locks:** `/tmp/cm-test-rig.lock` and `/tmp/fe-test-rig-pw.lock` for every install, build and Playwright run.
- **Budget:** WP1 ~15 new jsdom tests plus the map page tests and shots (page-test budget checked); WP2 is the large code step (three library groups); WP3 is small in code, the spike carries its risk.

## 8. Definition of done
- [ ] WP1, WP2 and WP3 committed, each with its closed IDs in the message
- [ ] `verify:step` RESULT OK, 0 regressions; bug report = baseline − closures + new bugs
- [ ] `check-bugs --final`, `security-view --check`, `test:build`, `record-frontend-documents.mjs --check` (from the monorepo)
- [ ] `npm outdated` shows only deliberate pins, each with its reason in the handover: TypeScript 6.0.3 only if D7 fell back, `@types/node` 26 (the runtime is 24), `i18next` above the version `i18next-cli` pins (one copy), `graphql` 17 if D6 fell back, and whatever an earlier round pinned on purpose
- [ ] every test change classified and on the handover review list
- [ ] D2 and D3 in `docs/rules/site.md`; handover from `docs/templates/handover.md` with "Not verified" and the pages to look at in a browser (map with spiderfy, embed map, both suggestion forms, a list with load-more, the language switch)
