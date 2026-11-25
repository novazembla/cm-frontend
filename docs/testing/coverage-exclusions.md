# Coverage exclusions

Coverage measures the jsdom tests (all of them, including `[BUG]` tests, so it counts what the bug list pins). Page tests and e2e tests are not measured yet. The target is 80–90 % of lines and branches of the include set, measured on the jsdom tests, at the end of the testing programme. This file lists every path that is **not** counted and why. The same list is `test.coverage.exclude` in `vitest.config.mts`, so excluded files do not show up as 0 %.

Command: `CM_TEST_RUN_ID=<id> npm run test:coverage` (run it alone, never together with another long run). Reports: `test-results/<id>/coverage/` (`coverage-summary.json`, `coverage-final.json`, `lcov.info`, `index.html`). Table per area: `node scripts/test/coverage-report.mjs <id> [--area <globs>] [--lowest <n>]`.

**Include** (`vitest.config.mts`): `*.{ts,tsx}` in `components/`, `pages/`, `hooks/`, `provider/`, `services/`, `utils/`, `config/`, `theme/` and `graphql/`. Outside the include on purpose: `types/` (type declarations only), `styles/` (SCSS), `next.config.js` and the other root config files, `scripts/` and `test/`.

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
- **Code only the page tests reach** (the real map in `services/`, layout effects) – counted, so it shows as uncovered until the owner decides on Playwright coverage.
