# Tests

The test rig is deliberately small: Vitest with jsdom and Testing Library, no browser, no e2e suite, no network. It proves that the app shell mounts with a real page in both languages, and it carries the bug policy (`[BUG]` tests checked against `docs/known-bugs/`). Grow it with the rounds that need it.

## Commands

| Command | What it does |
|---|---|
| `npm test` | every normal test; `[BUG]` tests are skipped. Fast check while working |
| `npm run test:all` | every test including `[BUG]` tests, then `check-bugs`. Ends `RESULT: OK` when no normal test fails and every `[BUG]` test fails by assertion as its entry says. Reports go to `test-results/<run id>/` (`CM_TEST_RUN_ID`, default `all`) |
| `npm run test:bugs` | only `[BUG]` tests, then `check-bugs`; `-- --wp WPn` or `-- --scope <name>` narrow the run and the check; `-- --module <name>` and `-- --only FE-1` narrow only the check |
| `npm run typecheck` | `tsc --noEmit` over the app and the test files |
| `npm run verify` | `typecheck`, `lint`, `test:all`: the gate for a step |
| `npx vitest run <file or dir>` | a targeted run while working |
| `node scripts/test/check-bugs.mjs [--strict \| --final] [--summary] --run-id <id>` | the bug-list check on the reports of a run; `--summary` prints counts |
| `node scripts/test/security-view.mjs [--check]` | regenerates (or checks) `docs/known-security-issues.md` |

`npm run build` is not part of the gate: it renders pages against the API named in the environment (`docs/runbook.md` §12).

## Layout

| Path | What |
|---|---|
| `vitest.config.mts` | jsdom, the `~/` alias, automatic JSX, the loopback `NEXT_PUBLIC_*` values the config module reads at import time |
| `test/setup.ts` | `matchMedia` for jsdom (every query answers "no match", the mobile layout); `fetch` replaced by one that throws, so a test that would reach the network fails; cleanup and un-stubbing after each test |
| `test/support/renderApp.tsx` | `renderApp({ Component, locale, pageProps, router })` renders a page inside the real `pages/_app.tsx` with real translations from `public/locales`, the settings fixture and a stand-in router; `createTestRouter(locale, overrides)` |
| `test/fixtures/` | data the API would send (`frontendSettings.ts`) |
| `test/smoke/` | the app shell mounts |
| `test/server-routes/` | `pages/api/*` handlers, called with a fake request and response |
| `scripts/test/` | `run-suite.mjs` (`test:all`, `test:bugs`), `check-bugs.mjs`, `security-view.mjs`, `known-bugs-files.mjs`, `bug-scopes.mjs` (modules, round scopes, ID blocks). Taken over from the monorepo; only the ID form, the module list and the single runner differ |

New tests go into a folder per module name (`test/<module>/`, module names in bug policy §3.5), named `*.test.ts` or `*.test.tsx`.

## Writing a test

- **A page:** `await renderApp({ Component: MyPage, locale: "de" })`, then find elements with `screen.getByRole(…)`. Pass the page's data as `pageProps`, shaped like the API's answer (a fixture in `test/fixtures/`).
- **Layouts with the map:** `LayoutFull` draws the map, which needs WebGL; jsdom has none. Render the page without its `getLayout` (wrap it: `const P = () => <MyPage {...props} />`) or stub the map component in that test. Map behaviour itself needs a browser rig, which does not exist yet (`pending – needs a browser test rig`).
- **Apollo queries in the browser:** the app's client would call the network, and the setup turns that into a failure. Stub the request for the test (`vi.stubGlobal("fetch", …)` returning a GraphQL answer) or render the component with Apollo's `MockedProvider`.
- **Language:** pin it per test (`locale: "de"` or `"en"`) and assert the text of that language.
- **Environment:** `vi.stubEnv(name, value)` per test; the setup removes it afterwards. Never read the real `.env*` files.
- **Dates:** `npm test` and `test:all` run with `TZ=Europe/Berlin`; set it yourself for a direct `npx vitest` run of date tests.

## Limits

- No browser: no WebGL map, no real layout or scrolling, no visual checks.
- No server: `getStaticProps` and `getStaticPaths` can be called as functions with a stubbed Apollo answer, but nothing renders through Next.js itself.
- `MapContextProvider` keeps one map object per module load: within a test file, every test after the first gets the router and translations of the first render inside the map object. Tests that depend on the map object's language or route go into their own file.
- The settings fixture is minimal (no taxonomies); pages that need taxonomies or terms need a richer fixture.
- Tests do not check the GraphQL documents against the API's schema; the monorepo's contract test does that (constitution, "Contract with the API").
