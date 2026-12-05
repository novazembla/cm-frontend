# Tests

The test rig has the layers below. It carries the bug policy (`[BUG]` tests checked against `docs/known-bugs/`).

| Layer | Runner | Where | Reaches |
|---|---|---|---|
| jsdom unit and component tests | Vitest | `test/**/*.test.ts(x)` | nothing; `fetch` fails the test |
| Page tests | Playwright | `test/browser/` | `127.0.0.1` only: the Next.js dev server and the mock API of the run, and the `cm-map` container |
| Visual tests (outside the gate) | Playwright | `*.visual.spec.ts` | the same as page tests |
| End-to-end tests (outside the gate) | Playwright | `test/e2e/` | in addition, an API on `127.0.0.1`: the dev API of the monorepo's seed, real clock and the real map style |

**Tests stay on this machine.** Tests never reach production or any host other than this machine, and never contact the live or a development API:
- **jsdom tests:** the test setup replaces `fetch` with one that fails the test; data comes from fixtures in `test/fixtures/`.
- **Page and visual tests:** the run sets every setting the app reads; values in `.env*` files never take effect.
- **End-to-end tests:** the API is either started from the `cm-monorepo` working tree with a throwaway database, or an already running local install.

A network guard in the browser and in the test server process aborts every other request and fails the test. Tests never read `../cm-monorepo`; only the e2e runner starts the API from it.

## Prerequisites for page tests

- Browser: `npx playwright install chromium` (shared with `cm-monorepo`).
- Docker running, and the `cm-map` container up on `127.0.0.1:4590` (`docker compose up -d` in `cm-map`). Page tests need it even with the flat map style: the map glyphs come from it.
- The ports below. The preflight of the page tests checks that 4501 (Next.js) and 4580 (mock API) are free, that `cm-map` answers on 4590, and that no other Next.js process of this repo holds `.next/` (it asks which process has `.next/dev/lock` or `.next/lock` open, and which node process of this repo serves `.next` with `next start` or as `next-server`, its build folder read from `NEXT_DIST_DIR` of the process or, when macOS hides a retitled process's environment, of its nearest readable parent; a server whose folder cannot be read at all counts only when it listens on 4501 or 4502; helper `scripts/test/next-holders.mjs`, shared with `run-e2e.mjs` and `run-build.mjs`); it stops the run with a plain message otherwise. Port 4502 itself, which only the e2e tests use, is checked by `run-e2e.mjs`, not by the preflight.
- **No `npm run dev` (and no `npm run build` or `test:build`) in this repo while page tests run.** Page tests start their own `next dev` on 4501 and share `.next/` with it.

| Port | Service |
|---|---|
| 4501 | Next.js dev server of the page tests |
| 4502 | Next.js dev server of the e2e tests |
| 4580 | mock API |
| 4590 | `cm-map` container |

Ports that `cm-monorepo` uses are never used here.

## Commands

| Command | What it does |
|---|---|
| `npm test` | jsdom tests; `[BUG]` tests are skipped. Fast check while working |
| `npm run test:browser` | page tests without `[BUG]` tests: the main pass, then the dev pass (see "Two passes") |
| `npm run test:gate` | `test` and `test:browser` |
| `npm run test:all` | both runners with `[BUG]` tests, then `check-bugs`: one summary line per runner and the totals. Ends `RESULT: OK` when no normal test fails and every `[BUG]` test fails by assertion as its entry says. `-- --skip-browser` leaves the page tests out. Reports go to `test-results/<run id>/` (`CM_TEST_RUN_ID`, default `all`) |
| `npm run test:bugs` | only `[BUG]` tests of both runners, then `check-bugs`; `-- --wp WPn` or `-- --scope <name>` narrow the run and the check; `-- --module <name>` and `-- --only FE-1` narrow only the check; `-- --skip-browser` as above |
| `npm run test:coverage` | the jsdom tests with `[BUG]` tests under the v8 coverage provider; run alone. `CM_TEST_RUN_ID=<id>` sets the report folder `test-results/<id>/coverage/` (default `local`). Not part of the gate. See "Coverage" |
| `npm run test:coverage:browser`, `:e2e`, `:total` | coverage of the page tests, of the e2e tests (client side) and the merged total; run alone, outside the gate. See "Coverage" |
| `npm run test:visual` | screenshot tests in two passes, parallel on a production build, then the `@serial-server` tests on `next dev` (see "Screenshots"); outside the gate. Arguments go to both passes |
| `npm run test:build` | a production build against a throwaway API: starts the monorepo's `e2e:serve-api` (as `test:e2e`, same `--monorepo` setting and staging check, port 4599), builds with every setting the app reads passed explicitly (`.env*` values never take effect) into its own build folder, stops the API. Run alone, outside the gate (`docs/runbook.md` §12) |
| `npm run test:e2e`, `npm run test:e2e:url` | end-to-end tests of the happy paths, German and English (`test/e2e/`, one desktop project, one worker, `next dev` on 4502 with its own build folder `.next-e2e`; a coverage run, `test:coverage:e2e`, builds and starts a production build in `.next-e2ecov` instead). `test:e2e` (source) starts the monorepo's `e2e:serve-api` (a throwaway Postgres in Docker, the dev seed, the API on 4599) from the checkout named by `--monorepo`, `CM_MONOREPO_DIR` or `../cm-monorepo`, whose tree must be clean and whose HEAD must be the commit of `staging` (`--allow-commit <sha>` allows another commit; `test:build` and `record-world.mjs` use the same check, `scripts/test/monorepo-checkout.mjs`); the specs that write data or need a freshly seeded API (`*.source.spec.ts`: the suggestion form, the events of "today", the preview login, which writes a session) run only here, so `test:e2e:url` needs no fresh seed. `test:e2e:url` uses an API that already runs: `E2E_API_URL` must be `http://127.0.0.1:<port>` (no default, no `localhost`). Both need Docker or the API, and the `cm-map` container; both stop with a plain message when port 4502 is busy or another Next.js process holds `.next-e2e` (`.next-e2ecov` in a coverage run). Extra Playwright arguments go after `--`; reports go to `test-results/<run id>/` (`--run-id`, default `e2e`) and `check-bugs` reads them. The runner starts Playwright as a child and hands it `SIGINT`, `SIGTERM` and `SIGHUP` as `SIGINT`, so Playwright stops the API (with its database container) and the Next.js server before the runner exits. The API of `test:e2e` runs in the monorepo's test environment: it gets its mail server on the closed port `127.0.0.1:1` and a dead proxy for every other address. The suggestion journey tries to geocode and to send mail; both fail quietly. There is no fake for either |
| `npm run typecheck` | `tsc --noEmit` over the app and the test files |
| `npm run verify` | `typecheck`, `lint`, `test:gate`: the quick gate (no `[BUG]` tests) |
| `npm run verify:step` | `typecheck`, `lint`, `test:all`: the gate of every step |
| `npx vitest run <file or dir>` | a targeted jsdom run while working |
| `CM_TEST_RUN_ID=<id> npx playwright test <file> --project=desktop` | a targeted page test run |
| `node scripts/test/check-bugs.mjs [--strict \| --final] [--summary] --run-id <id>` | the bug-list check on the reports of a run; `--summary` prints counts |
| `node scripts/test/security-view.mjs [--check]` | regenerates (or checks) `docs/known-security-issues.md` |
| `node scripts/test/clean-results.mjs <round> [--builds] [--yes]` | lists the `test-results/<round>…` folders of a closed round, with `--yes` deletes them; `--builds` also takes the test build folders (`.next-pagetest`, `.next-pagecov`, `.next-e2e`, `.next-e2ecov`), which the next run builds again |

A `[BUG]` page test carries a band tag (`@desktop`, ...) like every page test; a `[BUG]` test without one never runs. `test:browser` excludes `[BUG]` tests with `--grep-invert`; the project's own tag selection still applies, and `--bugs` runs add `--grep` for the `[BUG]` tests (both combine as an intersection).

The gate's build check is the production build of the main page-test pass. `npm run test:build` adds a build against a throwaway seeded API; `npm run build` (the API in `.env.local`) is not used by tests or rounds (`docs/runbook.md` §12).

## Layout

| Path | What |
|---|---|
| `vitest.config.mts` | jsdom, the `~/` alias, automatic JSX, the loopback `NEXT_PUBLIC_*` values the config module reads at import time; excludes `test/browser/` and `test/e2e/` |
| `test/setup.ts` | `matchMedia` from the band helper (default band `mobile`); `fetch` replaced by one that throws, so a test that would reach the network fails; cleanup and un-stubbing after each test |
| `test/support/viewport.ts` | the viewport bands (shared with the Playwright projects) and the jsdom `matchMedia` and `setViewport` helper. Its test is `test/app-shell/viewport-helper.test.ts` (the directory of the app-shell tests) |
| `test/support/renderApp.tsx` | `renderApp({ Component, locale, pageProps, router })` renders a page inside the real `pages/_app.tsx` with real translations from `public/locales`, the settings fixture and a stand-in router; `createTestRouter(locale, overrides)` |
| `test/support/fakeCultureMap.ts` | `fakeCultureMap(parts)`: a stand-in for the map from the parts a test gives; the only place that casts a partial object to `CultureMap` |
| `test/support/must.ts`, `staticAnswer.ts`, `parsedSettings.ts`, `taxonomyFixture.ts`, `taxMapping.ts`, `homeHighlight.ts`, `eventClauses.ts`, `socialLinks.ts` | typed test helpers: `must(x)` narrows a value a test needs (it fails when the value is missing); the props of a `getStaticProps` answer; settings as the context holds them; settings and taxonomy fixtures; the home highlights, the events filter's date clauses and the social links as tests read them |
| `test/fixtures/` | data the API would send: `frontendSettings.ts` re-exports the recorded settings |
| `test/fixtures/world/` | the recorded world: `record-set.mjs` (what to record), `recorded/*.json` (the seed API's answers per operation key and variables), `images/` (one source image per photo), `manual/` (answers written by hand: mutations, image status, sitemaps), `lookup.mjs`, `index.ts` (typed loader for jsdom tests: `world.data(key, variables)` typed by operation key through `types.ts`, `world.answer`, `world.settings`, `world.byTitle`) |
| `scripts/test/record-world.mjs`, `check-fixtures.mjs` | the recorder and the fixture check (see "Recording the world") |
| `test/smoke/`, `test/server-routes/`, `test/scripts/` | the app shell mounts; `pages/api/*` handlers called with a fake request and response; self-checks of `scripts/test/` |
| `playwright.config.ts` | one project per band, selected by tag; the pass (`CM_PAGE_PASS`) picks the server (production build or `next dev`), the folders and the workers; starts the mock API and the server with every setting the app reads set explicitly, so `.env*` values never take effect |
| `test/mock-api/` | the mock GraphQL API on 4580 (plain `node:http`), its scenarios, the operation-key rule and the preflight |
| `test/browser/fixtures/` | the `test` of page specs: network guard, mock, map and clock helpers |
| `test/browser/render/` | the render check of every page type and band: `expectRendered` (`expect-rendered.ts`, documented in its header) and one spec per module; a step that adds pages adds them here |
| `test/browser/smoke/` | smoke tests of the rig (they run on the `smoke` scenario, in the dev pass) |
| `test/browser/world/` | the gate of the recorded world: a sample of seed pages renders with its heading and a ready map |
| `test/browser/clock-preload.cjs`, `net-guard-preload.cjs` | preloads of the Next.js process (`next dev`, and `next build` and `next start` of the main pass): the pinned clock (a complete `Date`: Next.js copies its own properties) and the server-side network guard (it accepts `127.0.0.1` and unix sockets only; it also answers the dev server's request for the latest Next.js version, which no setting turns off, so that no connection is opened) |
| `test/browser/__screenshots__/` | baselines of the visual tests |
| `scripts/test/` | `run-suite.mjs` (`test:all`, `test:bugs`), `coverage-report.mjs`, `run-coverage.mjs`, `run-e2e.mjs`, `next-holders.mjs`, `check-bugs.mjs`, `security-view.mjs`, `known-bugs-files.mjs`, `bug-scopes.mjs` (modules, round scopes, ID blocks) |

New tests go into a folder per module name (`test/<module>/`, module names in bug policy §3.5), named `*.test.ts` or `*.test.tsx`.

## Writing a test

- **A page:** `await renderApp({ Component: MyPage, locale: "de" })`, then find elements with `screen.getByRole(…)`. Pass the page's data as `pageProps`, shaped like the API's answer (a fixture in `test/fixtures/`).
- **Layouts with the map:** `LayoutFull` draws the map, which needs WebGL; jsdom has none. Render the page without its `getLayout` (wrap it: `const P = () => <MyPage {...props} />`) or stub the map component in that test. Map behaviour itself is tested as a page test.
- **Apollo queries in the browser:** the app's client would call the network, and the setup turns that into a failure. Stub the request for the test (`vi.stubGlobal("fetch", …)` returning a GraphQL answer) or render the component with Apollo's `MockedProvider`.
- **Language:** pin it per test (`locale: "de"` or `"en"`) and assert the text of that language.
- **Environment:** `vi.stubEnv(name, value)` per test; the setup removes it afterwards. Never read the real `.env*` files.
- **Dates:** `npm test` and `test:all` run with `TZ=Europe/Berlin`; set it yourself for a direct `npx vitest` run of date tests.
- **Viewport:** `setViewport("desktop")` (a band name from `test/support/viewport.ts`) changes the window size and notifies `matchMedia` listeners; the default band is `mobile`. Pointer type follows the band (touch or mouse). `detect-it` is mocked per test with `vi.mock`, as in the existing tests that need it.

## Which layer

The full rule is in `docs/runbook.md` §6 ("Choosing the test layer").

- **jsdom by default:** presence and content of a page, how data is rendered, texts in both languages, logic (dates, ranges, filters, URL and code strings), the request variables sent to the API, form validation and the submitted payload, upload state with fake timers, and the results of `getStaticProps` / `getServerSideProps`.
- **Page test only with a browser-only reason**, named in the `describe` or in a one-line comment: real layout, breakpoints, visibility and overflow; focus, keyboard, scroll lock, pointer and touch gestures, animations; the real map (WebGL); real routing across the stack (client-side navigation, server rendering, not-found, each route pair once); cookies and storage; the clock across the stack; file pickers, `beforeunload` and new tabs.
- **Bands:** a per-band test only for what looks different per band (header, drawer with its chevron, homepage, consent banner, quick-search overlay, phone menu). A component that switches once at a width gets one band on each side. Everything else runs at `@desktop`, plus `@mobile` only where the code branches on touch or width.
- **Languages:** one language per behaviour (German, the default); the other language gets one test per route pair (address, texts, language switch), not a copy of every case.
- **Render check:** every page type has one test in `test/browser/render/` per band where its look differs (at least `@mobile` and `@desktop`). It loads the page once and checks: no console error and no hydration warning, no failed request, visible landmarks with a size inside the viewport, no horizontal overflow, and a few computed styles whose expected values come from the theme. It is what notices a broken styling system when the content tests live in jsdom. `test:visual` is its screenshot counterpart outside the gate.
- **No duplicates:** a page test that a jsdom test already pins is not written; a `[BUG]` test lives in one layer only.

## Writing a page test

- Import `test` and `expect` from `test/browser/fixtures` (not from `@playwright/test`) and tag the bands the test runs in: `test.describe("…", { tag: ["@mobile", "@desktop"] }, …)`. `DEFAULT_BANDS` lists the usual set. A project runs only the tests that carry its tag.
- `test.use({ scenario, mapStyle, clock })` sets the mock scenario, the map style and the clock mode. The default scenario is `world` (the recorded seed data); `smoke` is the small hand-made scenario of the rig's own smoke tests.
- Check that content is present, and at most its title, not the content itself, unless rendering that content is the subject of the test. The seed data changes; a test that copies its texts breaks with every re-recording.
- **Screenshots, how they run:** `npm run test:visual` (`scripts/test/run-visual.mjs`) runs two Playwright passes one after the other (they share port 4501) and ends non-zero when either failed; both always run. Its arguments (`--update-snapshots=changed`, `-g <title>`, a spec path, `--project`) go to both passes; a pass that no test matches is skipped. Reports: `test-results/<run id>/playwright-visual-parallel.json` and `-serial.json`. `--pass parallel|serial` runs one. The projects (`visual-<band>`) and the baseline paths are the same in both.
  - **parallel:** the production build (`next build` into `.next-pagetest`, `next start`) and 4 workers, every visual test except those tagged `@serial-server`.
  - **serial:** `next dev` and one worker, only the tests tagged `@serial-server`.
  - **The tag rule:** a visual test that overrides data the Next.js server renders (the answer behind a `getStaticProps` or `getServerSideProps`), or global mock data that other tests share, carries `@serial-server`, in its `test.describe` or `test` `tag` option, with a comment at the tag saying why. Per-test overrides of the browser's requests through the helpers (`eventPinWorld`, `spiderWorld`, `holdMapData`) are keyed by test id and need no tag. A test that lacks the tag but needs it fails or makes other shots differ in the parallel pass.
  - **Cut shots:** a shot is at most `MAX_CONTENT_HEIGHT` high (in `test/browser/visual/helpers.ts`); a page with more content is cut there and the test carries a "cut off" annotation. The desktop shots of the event lists stay cut at the cap (the phone shots cover the full list). `run-visual.mjs` prints every cut shot, with the page's height, after both passes.
  - A hand-run `CM_VISUAL=1 npx playwright test <spec>` (no `CM_VISUAL_PASS`) runs every visual test serially on the dev server.
- Screenshots (`npm run test:visual`) are compared with baselines in `test/browser/__screenshots__/`. The owner approves the first set of baselines and every changed baseline; an agent never updates one on its own: `--update-snapshots` runs only for the specs of shots the owner approved on the review page. The owner reviews new or changed screenshots on the review page of `scripts/visual-review/` (`npm run visual:review`, `visual:review:new`, `visual:review:extract`; README there). The page does not need a fresh run: `node scripts/visual-review/build-page.mjs <dir> [out.html]` builds it from any folder of `<name>-expected.png` / `-actual.png` / `-diff.png` (for example images taken from git with `git show <rev>:<path>`), one sub-folder per comparison; the options are in the script's header.
- Change what the mock answers with `mock.override(key, spec)`; for order, hold an answer and `mock.release(key)` it, instead of waiting. `mock.requests(...)` and `mock.waitForRequest(...)` read what the app sent. A request the mock has no answer for fails the test at teardown.
- **Two passes:** the page tests run in two Playwright passes, one after the other (they share port 4501); both must pass, and both reports feed `check-bugs`. `CM_PAGE_PASS` selects the pass (`main` when unset).
  - **Worker count:** a change of the worker count is accepted after one clean run; a flake seen later goes into `docs/testing/flaky-tests.md` and can lower the count.
  - **main:** a production build (`next build` into `.next-pagetest`, then `next start`) and several workers in parallel (`workers`, `fullyParallel` in `playwright.config.ts`), for every folder of `test/browser/` except `smoke/`. The `world` scenario stays loaded for the whole pass. A production build prints no React development warnings.
  - **dev:** `next dev`, one worker, `smoke/` and the render check at `@desktop` (React's development warnings, such as hydration warnings, show only there). Its tests own the mock and may switch the scenario.
  - **Commands:** `npm run test:browser` runs both (`test:browser:main`, `test:browser:dev` one each). One file or pass: `CM_PAGE_PASS=dev npx playwright test test/browser/smoke --project=desktop`. `CM_PAGE_SERVER_SKIP_BUILD=1` reuses the last production build (a stale build serves old code and old world data). `test:all` and `test:bugs` run both passes.
  - **`smoke/`** runs on dev and holds no `[BUG]` test (the dev pass leaves `[BUG]` tests out; they run in the main pass). A spec that needs another scenario, an override of a request the Next.js server makes (`getStaticProps`, `getServerSideProps`) or the server's refusals (`guard.takeServerRefused`) belongs there.
  - **Isolation in the main pass:** the fixtures send a per-test id (header `x-cm-test-id`, only to the mock). The mock keys by it the map style, the answers of stateful handlers, the log (`mock.requests`, `mock.waitForRequest`, `mock.takeUnmatched` see only the test's own rows) and `mock.override`. The Next.js server sends no id: its unmatched requests and the server-side guard refusals go to a run-level list, and a global teardown fails the run and names them.
  - **Prefetch:** a production build prefetches the data of every linked page, which runs the target's `getStaticProps` on the server. The fixtures reject those requests (`purpose: prefetch`, `/_next/data/`) in the browser, so no test sees them, the mock is not asked for pages no test is about, and the render check keeps its strict console rule in both passes. A real navigation's data request goes through.
  - A new fixture or helper must not keep state at module level or in the mock that a second test could see; key it by the test id. A page file that is new needs no warm-up in the main pass; the dev pass warms one URL per page file (`WARM_ROUTES`), then repeats a browser pass until it asks for no `/_next/static/` script or style file that an earlier pass did not ask for (Turbopack makes no `hot-update` requests). The dev server's HMR socket is `/_next/hmr`.
- Guards and routes use `route.fallback()` only, never `route.continue()` or `route.abort()` in a test, so the network guard keeps seeing every request.
- Map: the **flat** style (default) loads no tiles and draws the app's own points; **real** (`mapStyle: "real"`) uses the style, tiles and glyphs of the `cm-map` container. Use real only where tiles matter.
- Map helpers (`test/browser/map/helpers.ts`):
  - `spiderfy(page, map, touch, at?, count?, legCount?)` brings the place to free canvas at zoom 18 and waits for the legs, which open by themselves (no click); `count` is the group's points, `legCount` the legs.
  - `spiderWorld(mock, count?)` adds 12 places at one address (`SPIDER_PLACE`, far from the recorded points) to the map's own data for one test, for the spiral layout, which starts at 12 legs; the shared world and its counts stay.
  - `withoutWebGL(context)` makes canvases give no `webgl`, `webgl2` or `experimental-webgl` context, before the page opens.
  - The visual spec `spiderfy.visual.spec.ts` shoots each spiderfy state (circle, spiral, popup) with the canvas; where the legs sit is pinned by the geometry tests in `spiderfy.spec.ts`.
- Clock: the pinned moment is `2030-03-28T10:37:00+01:00`. In the default mode it **flows** in the browser from that moment (timers and `lodash` `debounce` keep working); it is **fixed** only where a test or a screenshot needs a standing clock (`clock: "fixed"`; a debounced handler never fires then). `clock: "off"` uses the real time. Use `page.clock.runFor` to move flowing time.
- Errors and retries: provoke an API error with `mock.override`. The app's Apollo `RetryLink` (`services/apolloClient.ts`) makes at most 3 attempts in total per operation, with a delay that starts at 500 ms, grows exponentially up to 20 s and carries jitter. It retries a network error and an HTTP error status except 400, 403 and 404. GraphQL `errors` in a 200 answer are not retried. The delays are plain timers, so they run under every clock mode, including `fixed`; with the flowing clock, `page.clock.runFor` skips them. Count the requests the mock saw rather than assume one.
- Selectors (every layer): role and accessible name first, then label, then visible text with the language pinned, then an existing stable `id` or `name`. `data-testid` is a rare last resort.

## Recording the world

`test/fixtures/world/recorded/` holds what the seed API answered for every query the app sends, on the pinned day. It is recorded from `staging` of the monorepo. The default is `../cm-monorepo` on `staging`; a linked worktree works as well. The recorder refuses a checkout with uncommitted changes and one whose HEAD is not the commit of `staging`.


- Setup: in the checkout (`../cm-monorepo` on `staging`, or a worktree made with `git -C <monorepo> worktree add --detach <dir> staging`) run `npm ci`, `npm run package:core:build` and `npm run package:api:db:generate`.
- Record: `node scripts/test/record-world.mjs --monorepo <dir>`. The monorepo directory is a setting: `--monorepo`, else `CM_MONOREPO_DIR`, else `../cm-monorepo`. The recorder also refuses unless port 4599 is free, starts `e2e:serve-api` on the pinned clock, reaches only `127.0.0.1:4599` and stops it afterwards. `--plan` prints the record set without a network; `--check` records again and compares. `--attach` (an API you started yourself) writes only with `--out`, because the commit of that API is unknown. A run writes into a temporary folder and swaps it in after every answer has been validated; a list answer with ties in its sort keys is reported as a warning and listed in `_meta.json`.
- Discovery finds the slug of each record by title in the public lists (`locations`, `events`, `tours`, `pages`). The public `events` list answers only events whose last day is not over (events without dates not at all), so a record that is on purpose not in it but reachable by slug is marked `direct: true` in `test/fixtures/world/record-set.mjs` (today `Event: past`). The recorder then asks `event(slug)` for the seed's slug pattern (`<slugified title>-<lang>`) and stops when nothing answers or the title does not match, so a marked entry stays checked.
- Review the diff like a snapshot change. `node scripts/test/check-fixtures.mjs --strict` (also a Vitest file in the gate) checks every GraphQL document of the app against the recording.
- A page test that hits variables nobody recorded fails with "no recorded answer for variables ...". Add them to `record-set.mjs` with a label and record again; exact variables are replayed, so every new filter combination needs a record.

## Coverage

Coverage is collected per layer and merged into a total. None of it is part of the gate; each command runs alone (ports and `.next-pagecov` are shared with the page tests). The include set and the excluded paths, each with its reason, are in `docs/testing/coverage-exclusions.md`; one module, `test/support/coverage-include.mjs`, holds them for all layers, so every report counts the same files.

| Layer | Command | Measures | Report folder in `test-results/<id>/` |
|---|---|---|---|
| jsdom | `CM_TEST_RUN_ID=<id> npm run test:coverage` | the jsdom tests, Vitest's v8 provider (the figure the target is measured on) | `coverage/` |
| browser | `CM_TEST_RUN_ID=<id> npm run test:coverage:browser` | the page tests of the main pass, all of them including `[BUG]` tests, on a coverage build: client code through Playwright's JS coverage, server code (`getStaticProps`, API routes, server rendering) through V8 dumps of `next build` and `next start` | `coverage-browser/` |
| e2e | `CM_TEST_RUN_ID=<id> npm run test:coverage:e2e [-- --monorepo <dir>]` | the end-to-end tests (source mode; `--monorepo` is forwarded to `test:e2e`, same rules) on a production coverage build in `.next-e2ecov`, client code only | `coverage-e2e/` |
| total | `CM_TEST_RUN_ID=<id> npm run test:coverage:total` | the jsdom tests once more under the Monocart provider, merged with the raw data of the browser and e2e runs of the same id; stops when one of those raw folders is missing (`--without e2e` leaves one out) | `coverage-total/` |

Every folder holds `coverage-summary.json`, `coverage-final.json`, `lcov.info` and `index.html`; the browser and e2e folders also a `raw/` folder for the merge. `coverage-jsdom-raw/` (the jsdom run under the Monocart provider) holds only `raw/` and a `coverage-summary.json`; Vitest's own temporary files of that run are in `coverage-jsdom-vitest/`. `[BUG]` tests count. Without `CM_COVERAGE` set, nothing in the config, the fixtures or the build changes.

`node scripts/test/coverage-report.mjs <id> [--layer jsdom|browser|e2e|total] [--area <globs>] [--lowest <n>]` prints a markdown table per file (lines, branches, functions) and the total of the include set. Its self-check is `test/scripts/coverage-report.test.ts`.

How it works (read before changing it):
- **Tool:** `monocart-coverage-reports` (V8 data of the browser and of Node, sourcemaps, one shared cache across processes, Istanbul-style reports) and `vitest-monocart-coverage` (the same tool as a Vitest provider). Their options are built in `test/support/coverage-mcr.mjs`; the root `mcr.config.mjs` hands them to the provider.
- **Coverage build:** `CM_COVERAGE=1` selects the main pass on a build of its own, `.next-pagecov`, made with `CM_COVERAGE_BUILD=1`; the e2e coverage run does the same into `.next-e2ecov`, then `next start` on 4502. That variable makes `next.config.mjs` write server source maps and leave server and client code unminified (`serverSourceMaps`, `serverMinification: false`, `turbopackMinify: false`); it has no other effect. Next.js 16 builds with Turbopack: its sourcemaps name the repo's files `turbopack:///[project]/components/X.tsx`, and a client chunk has a hashed name under `/_next/static/chunks/`. `normalizeSourcePath` and `isClientEntry` in `test/support/coverage-mcr.mjs` know both bundlers' names (self-check: `test/scripts/coverage-mcr.test.ts`).
- **Client side:** the `page` fixture (`test/browser/fixtures/coverage.ts`) starts Playwright's JS coverage before the test and hands the scripts to Monocart after it; the sourcemaps are read from the build folder.
- **Server side:** `test/browser/coverage-preload.cjs` is loaded into the Next.js processes of a coverage run. It lets them write their V8 coverage when `next build` stops its workers or when Playwright stops the server; the global teardown also asks the server for it (SIGUSR2) before the report is made.
- **e2e:** like the browser layer, on a production build, client side only: the `page` fixture hands the chunks to Monocart and the maps are read from `.next-e2ecov`. Normal e2e runs stay on `next dev`, which Turbopack gives no per-module scripts to measure. Server code is not measured in the e2e layer.
- **Merge:** Vitest's v8 provider and Monocart count statements and branches differently (different maps), so they are not merged; the total uses Monocart's raw data for all layers. It joins the source maps of different builds (jsdom, the production builds of the page tests and of the e2e run), and where two builds map one function to different places the total counts it twice. So all four metrics of the total are not comparable with any single layer, and the total's lines are its headline figure. `run-coverage.mjs` warns for each file that has more lines in the total than in its largest layer. The target of the programme is measured on `test:coverage`.

Limits: the total merges whatever raw data of that run id is present and does not check that it comes from the same code (rerun all layers after a code change); tabs other than the test's own page (`context.newPage()`) are not measured; the dev pass of the page tests is not measured; server code is not measured under `next dev` (dev pass) or in the e2e layer; the build step of a coverage run is not reused between runs unless `CM_PAGE_SERVER_SKIP_BUILD=1` is set (the V8 dumps of the build are then missing).

## Limits

- jsdom has no WebGL, no real layout and no scrolling, and renders nothing through Next.js itself; `getStaticProps` and `getStaticPaths` can be called as functions with a stubbed Apollo answer. Such checks are page tests.
- `MapContextProvider` keeps one map object per module load: within a test file, every test after the first gets the router and translations of the first render inside the map object. Tests that depend on the map object's language or route go into their own file.
- The settings fixture is the recorded settings answer of the seed (real taxonomies and texts); a test that needs other settings builds them from it.
- Tests do not check the GraphQL documents against the API's schema; the monorepo's contract test does that (`docs/rules/contract.md`).

Page-test limits:
- One run at a time: the ports, the mock's global scenario state and the single `.next` folder allow only one `next dev`.
- `next dev` has no ISR: revalidation and `fallback` behaviour of a production build are not covered.
- The pinned clock reaches the server through a preload of the Next.js process. A direct test runs the preload in a child process, and the running server's clock is proven in both passes through the cookie of `/api/preview`, which is signed with the server's `Date.now()`: `test/browser/embed/preview-clock.spec.ts` on the production test server (main pass) and `test/browser/smoke/preview-clock.spec.ts` under `next dev` (dev pass). The event page renders its dates in the browser, so no date on a page proves the server clock.
- Page tests need Docker and the `cm-map` container.
