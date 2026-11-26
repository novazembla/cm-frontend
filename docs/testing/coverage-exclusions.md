# Coverage exclusions

Coverage measures four things over one include set: the jsdom tests, the page tests of the main pass, the e2e tests (client code) and a merged total; all tests count, including `[BUG]` tests, so it counts what the bug list pins. The target is 80–90 % of lines and branches of the include set, measured on the jsdom tests (`test:coverage`), at the end of the testing programme. This file lists every path that is **not** counted and why. The include and exclude lists live in one module, `test/support/coverage-include.mjs`, which `vitest.config.mts` and the Monocart options (`test/support/coverage-mcr.mjs`) both read, so every layer counts the same files and excluded files do not show up as 0 %. The total joins the source maps of different builds, so its four metrics are not comparable with any single layer; its lines are the headline figure (`docs/testing/README.md`, "Coverage").

Commands: `CM_TEST_RUN_ID=<id> npm run test:coverage` (jsdom) and `test:coverage:browser`, `test:coverage:e2e`, `test:coverage:total`; run each alone, never together with another long run (`docs/testing/README.md`, "Coverage"). Reports: `test-results/<id>/coverage/`, `coverage-browser/`, `coverage-e2e/`, `coverage-total/` (`coverage-summary.json`, `coverage-final.json`, `lcov.info`, `index.html`). Table per area: `node scripts/test/coverage-report.mjs <id> [--layer <layer>] [--area <globs>] [--lowest <n>]`.

**Include** (`test/support/coverage-include.mjs`): `*.{ts,tsx}` in `components/`, `pages/`, `hooks/`, `provider/`, `services/`, `utils/`, `config/`, `theme/` and `graphql/`. Outside the include on purpose: `types/` (type declarations only), `styles/` (SCSS), `next.config.js` and the other root config files, `scripts/` and `test/`.

**Rules for an exclusion:** only generated, type-only, never-run entry or dead code. A live file with a gap is a known gap, not an exclusion. Deleting a dead file makes its line here obsolete.

## Excluded paths

### Type declarations
- `**/*.d.ts` – declarations only, no statements.

### Dead code (no importer in the app or the tests)
- `components/app/MapCustomSpiderify.ts` – a copy of the spiderfier class; the app uses the `maplibregl-spiderfier` package through `services/MapSpiderfier.ts`.
- `components/forms/FieldHiddenShow.tsx` – no importer.
- `hooks/useLocalStorage.tsx` – no importer.

## Not excluded

- **Barrels** (`index.ts` that only re-export) – no statements in v8; they show "–" in the report.
- **Route files in `pages/`** – counted; the thin ones are exercised through the page tests of their modules.
- **Code only the page tests reach** (the real map in `services/`, layout effects) – counted; it is uncovered in the jsdom figure and covered in the browser layer and the total.

## What the layers do not see

- **Other tabs:** only the page of the test is measured; a tab opened with `context.newPage()` is not.
- **Dev pass of the page tests:** not measured (its tests are smoke tests and the render check, which the main pass covers on the same pages).
- **Server code under `next dev`** (the dev pass and the e2e tests): not measured. The dev server evaluates modules without files on disk and Next.js keeps its development source map setting, so only the client side of the e2e tests is measured.
- **Code the build step runs in a worker that ends without a signal handler:** the coverage preload handles SIGTERM and SIGINT; a process stopped with SIGKILL writes nothing.
