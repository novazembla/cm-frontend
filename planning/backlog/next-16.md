# Plan draft: Biome and fallow, then Next.js 14 → 15 → 16 on Turbopack

Status: draft for the owner. All questions answered 2026-11-26 (D1–D7 below); defaults by analogy stand. Not yet approved as a round plan. It becomes `planning/next-16/plan.md` (from `docs/templates/plan.md`) and the decisions move to `planning/next-16/decisions.md` when the round starts.
Kind: upgrade
Branch: `chore/next-16` from `staging`.
**Runs after** the `chakra-3` round (open, with uncommitted changes in `next.config.js`, `tsconfig.json`, `package.json` and the lockfile) **and before** the maplibre round (`planning/backlog/maplibre-upgrade.md`). At round start, re-check every version with `npm view`, the Chakra-dependent facts (`optimizePackageImports`, `moduleResolution: bundler`) against the chakra-3 handover, and the Biome/fallow numbers below (they were measured on the chakra-3 working tree).

## 1. Goal, non-goals, contract
- **Goal:**
  1. The frontend gets the monorepo's code tooling (D4): Biome for lint and format, fallow for dead code, the same rules, no warnings, dead code removed. ESLint, `eslint-config-next` and Prettier go.
  2. Next.js from 14.2.33 to the latest 15.x, then to the latest 16.x, which builds and serves dev with **Turbopack** (D2).
  Each step leaves the gate green; the site looks the same (`test:visual`) apart from changes the owner approves. The pages router, i18n routing, ISR (`fallback: "blocking"`, `revalidate`, `notFound`) and preview mode stay.
- **Non-goals:** no React 19 (`framer-motion` 6 caps React at 18); no App Router; no upgrade of `next-i18next` 14 / `react-i18next` 13 / `i18next` 23 (they accept Next 15 and 16); no fixes to open bugs unless a step rewrites the code (bug policy).
- **Contract that stays:** `docs/rules/contract.md`. No GraphQL document changes. The preview flow and the sitemap proxy stay.
- **Monorepo:** one change (D3): `scripts/cm_frontend_deploy.sh` builds through `npm run build` instead of `npx next build`, so the frontend's own build flags reach production. Made by the orchestrator in WP0, on its own branch from the monorepo's `staging`, in a separate worktree; the owner pushes and merges. No API change.

## 2. Decisions taken
- **D1 (round):** `start-next-on-passenger.js` is deleted; no host uses it. Undo: restore from git.
- **D2 (rule):** Next 16 runs on Turbopack for `dev` and `build`. Every `webpack` hook goes: `next-images`, `@next/bundle-analyzer`, the coverage build's `webpack()` function. `docs/architecture.md` states the bundler. Undo: revert WP6.
- **D3 (round):** the orchestrator changes the monorepo deploy script (an owner-approved exception to "this repo never changes the monorepo").
- **D4 (rule + process):** Biome replaces ESLint and Prettier; fallow is added; the monorepo's rules apply; `--error-on-warnings`; dead code is deleted, and code that stays despite a report carries `/** @public */` or `// fallow-ignore-file <rule>` with a one-line reason (the monorepo's practice). `docs/architecture.md`, `docs/runbook.md` (the silencing grep: `biome-ignore`, `fallow-ignore`), `CLAUDE.md`, `.claude/agents/{worker,reviewer,orchestrator}.md` change with the step that introduces each tool.
- **D5 (rule):** Biome rules: the monorepo's `apps/backend` set for all app code and tests, its scripts set for `scripts/` and root files, plus the Biome Next rules that replace today's `core-web-vitals` checks. `docs/architecture.md` names the sets.
- **D6 (rule):** Biome lints everything, `test/` and `scripts/` included; recorded fixtures are excluded.
- **D7 (process):** e2e coverage measures a production Turbopack build (client only), like the browser layer. `docs/testing/README.md` changes in WP6.

## 3. Facts that overrule assumptions
| Assumption | What the code / release notes / registry say | Consequence |
|---|---|---|
| Next 15/16 need React 19 | `next@15.5.29` and `next@16.4.6` peer on `react ^18.2.0 \|\| ^19.0.0`; the "React 19 minimum" applies to the App Router | React stays on 18. **Not proven on 16:** WP6 starts with a spike; if React 18 fails, stop and ask |
| next-i18next must move | 14.0.3 peers `next >=12`, needs `i18next ^23`, `react-i18next ^13` | No i18n step |
| Lint must follow Next | `next lint` is deprecated in 15.5 and removed in 16; `--no-lint` is gone from the 16 CLI | With Biome (WP1) `next lint` and `eslint-config-next` leave before any Next step. The rig drops `--no-lint` in WP6 |
| `next lint` lints the whole repo | It lints only `pages/` and `components/` | Biome lints everything, `test/` and `scripts/` included (D6) |
| Today's lint rules carry over | Monorepo Biome: `preset: none`, rules opt-in per area; the React admin app (`apps/backend`) has ~45 rules, mostly errors; all domains (react, next) off | The `apps/backend` set is the template for the frontend, plus the Next rules (D5). The `@next/next` and `jsx-a11y` checks of `core-web-vitals` have partial Biome equivalents (`noImgElement`, `noHeadElement`, `noSyncScripts`, …; no `noHtmlLinkForPages`) |
| The tooling move is small | Measured with the monorepo config on today's tree: **737 lint findings** (303 errors, 434 warnings; test 254, components 222, services 102, pages 59, provider 45). Safe fixes clear 130; ~330 remain after unsafe fixes, which need review. **354 of 421 files** change under `biome format` (today: single quotes, 120 columns; monorepo: double quotes, 80). fallow (defaults): **258 issues**: 10 unused files, 87 unused exports, 112 unused class members (`services/`), 8 unused packages, 4 cycles | The tooling is three steps of its own (WP1–WP3), larger than either Next step |
| `useExhaustiveDependencies` fixes are mechanical | 69 findings; the unsafe fix adds dependencies and can change when effects run | Fixed one by one with a reason, or `biome-ignore` with a reason; never by blanket `--unsafe` |
| `next-images` serves two logos | `components/ui/SVG.tsx` imports 17 SVGs through it; files under 8 KB become inline `data:` URIs | Removed on Next 14 (WP4): Next's own static import gives `/_next/static/media/<name>.<hash>.svg` files, `unoptimized` for SVG by default. Visible URL change, no visual change expected; `test:visual` proves it |
| The coverage build carries over | It turns minification off in a `webpack()` function. Turbopack has `experimental.turbopackMinify: false`; `productionBrowserSourceMaps` drives `turbopackSourceMaps`; source paths become `turbopack:///[project]/…`; client chunks get hashed names; Turbopack dev has no `webpack-internal:` modules | Path filters accept both forms on 14 (WP4); the switch in WP6. e2e coverage moves to a production build (D7) |
| The test rig is Next-neutral | 16: HMR is `/_next/hmr` (was `/_next/webpack-hmr`); `next dev` writes to `<distDir>/dev`, so the `lsof <distDir>/trace` guards (`run-e2e.mjs`, `run-build.mjs`, `test/mock-api/preflight.mjs`, which hard-codes `.next/trace`) stop firing silently; the dev warm-up counts `hot-update` requests, which Turbopack does not make; `/_next/data` prefetch is unchanged | Guards become a port / lockfile check on 14 (WP4); HMR path and warm-up signal change in WP6 |
| The bundle analyzer carries over | `@next/bundle-analyzer` is webpack-only; 16.1+ has `next analyze` (Turbopack) | Package removed in WP6; `build:analyze` → `next analyze` |
| `next/image` serves the API images | API images are plain `<img>` (`components/ui/ApiImage.tsx`) | `images.domains` has no effect; dropped |
| The Passenger script and `_middleware.ts` matter | Neither is loaded; fallow lists both as unused files | Both deleted in WP2 (D1, dead code) |
| The `postcss` override is harmless | Pinned 8.4.31 on 2024-11-30 ("fix build"); Next 16 depends on 8.5.x; fallow lists `postcss` as an unused devDependency | Override relaxed to `^8.4.31` in WP6 |
| Sass is fine | `sass` 1.49 has the modern API (≥1.45) that Turbopack's loader uses; `globals.scss` has no `~` imports and no `sassOptions` | Spike check in WP6; font URLs and CSS order checked by `test:visual` |

## 4. Steps
One step is one commit (WP3 is a pure reformat commit, listed in `.git-blame-ignore-revs`).

### WP0 Baseline, tests first, monorepo deploy script
- **Kind:** groundwork
- **Baseline first, on the untouched tree:** `verify:step`, `test:build`, `test:visual`, `npm ls next react eslint eslint-config-next prettier @next/bundle-analyzer next-images postcss sass` → `work/next-16-baseline/`.
- **Tests written first** (green on 14; page tests in the production build unless noted):
  1. **Config pins:** `/sitemap.xml`, `/sitemap-x.xml`, `/sitemap/sitemap-x.xml` reach the sitemap handler through the rewrites; `access-control-allow-origin: *` on a page, an API route and an embed page; `/robots.txt` answers 200 with its content.
  2. **Real `<head>`:** title, meta description, canonical and the `og:` tags the site emits, on home, a place and a tour, de and en.
  3. **Route list:** every page type answers 200 and passes the render check's console rule in de and en, including English 404/500, `/touren` and `/en/tours`, `/en/page/<slug>`, the filter twins and the English embed create pages. `@desktop` only; existing render checks are not duplicated.
  4. **Images:** every icon of `SVG.tsx` that the footer and one detail page show loads (no failed request) and has a size; the two logos keep their size.
  5. **Locale:** today's answer of `/` with `Accept-Language: en` and with a `NEXT_LOCALE` cookie; links in cards and the footer keep `/en`.
  6. **Build outputs** (script test over the page-test build folder): `BUILD_ID` equals `git rev-parse HEAD`; client source maps exist.
  7. **Preview through real Next:** `/api/preview` with the mock's secret sets the preview cookies and redirects.
- **Monorepo (D3):** in a worktree of `../cm-monorepo` from `staging`, branch `chore/frontend-deploy-npm-build`: `NODE_ENV=production npx next build` → `NODE_ENV=production npm run build`; the success/failure messages follow. Committed there, not pushed; the owner merges it before WP6 is deployed. Neutral on 14, 15 and 16.
- **Budget:** page-test part of `verify:step` about five minutes; item 3 is triaged first.

### WP1 Biome lint replaces ESLint
- **Kind:** groundwork (design note first: the rule set per directory, from D5 and D6)
- **Changes:** `@biomejs/biome` (the monorepo's exact version) added; `biome.json` (linter only in this step; `formatter.enabled: false`), `eslint`, `eslint-config-next`, `.eslintrc.json` removed; `lint` = `biome lint --error-on-warnings <dirs>`, `lint:fix`. Every finding fixed or ignored with a reason, to **0 errors and 0 warnings**. Existing `eslint-disable` comments become `biome-ignore … : <reason>` or go. Overrides only where Next requires a shape the rule forbids (e.g. `useComponentExportOnlyModules` on `pages/**` exporting `getStaticProps`; `noCommonJs` on `next.config.js` and `next-i18next.config.js`, or those move to ESM), each with a reason in the design note.
- **Owns:** `package.json`, `package-lock.json`, `biome.json`, `.eslintrc.json`, and the files with findings (all directories); `docs/architecture.md` (lint), `docs/runbook.md` (silencing grep), `.claude/agents/*.md` (ESLint mentions).
- **Behaviour:** none changes. Every `useExhaustiveDependencies` and `noNonNullAssertion` change is listed with its reason; a fix that changes when an effect runs is either proven neutral by a test or left with `biome-ignore` and a reason. A finding that points at a bug follows the bug policy (`[BUG]` first, fixed only if trivial).
- **Keeps:** the whole suite unchanged.
- **Gate:** `verify:step`. No `test:visual` (no rendering change).
- **Size:** the largest step of the round. Split by directory across at most three workers, disjoint paths (`test/` and `scripts/` | `components/` and `pages/` | `services/`, `provider/`, `hooks/`, `utils/`, `config/`, `theme/`, root), one commit.

### WP2 fallow and dead code
- **Kind:** implementing
- **Changes:** `fallow` (monorepo's version), `.fallowrc.json` (the monorepo's rules; Next entry points are detected; `entry` / `ignoreDependencies` only with a reason), `fallow:dead-code` script, `.fallow/` ignored. Dead code removed to **0 issues**: unused files (incl. `_middleware.ts`, `start-next-on-passenger.js` (D1), `hooks/useLocalStorage.tsx`, `components/forms/FieldHiddenShow.tsx`, `components/app/MapCustomSpiderify.ts`), unused exports, unused class members in `services/`, unused packages (`@babel/plugin-syntax-import-assertions`, `maplibregl-spiderfier`, `nth-check`, `autoprefixer`, `patch-package`, `postcss`, `prettier`, `vitest-monocart-coverage`, each checked: loaded by name somewhere?), unlisted packages (`esbuild`, `graphql`) added as explicit dependencies. Cycles: removed or `off` as in the monorepo.
- **Owns:** as found; `docs/architecture.md`, `docs/runbook.md` (upgrade acceptance runs `fallow:dead-code`), `CLAUDE.md`.
- **Behaviour:** none changes. A deleted export that a test imports means the test pinned dead code: owner decision per test (runbook §10).
- **Gate:** `verify:step` + `npm run fallow:dead-code` 0 issues; lockfile diff: only removals and the two explicit additions.

### WP3 Biome format replaces Prettier
- **Kind:** implementing, mechanical
- **Changes:** `formatter` on with the monorepo's settings; `biome format --write` over the repo; `format`, `format:check`; `lint` also runs `format:check`; `prettierrc.json` removed; `.git-blame-ignore-revs` created with this commit; `.githooks/pre-commit` running `biome check --staged` and a `prepare` script setting `core.hooksPath` (as the monorepo). The commit holds nothing but the reformat and these config lines.
- **Gate:** `verify:step`; `git diff --stat` reviewed by a runner for non-whitespace changes (`git diff -w --ignore-blank-lines` shows only quote, comma and wrapping changes).

### WP4 Next-neutral preparation on Next 14
- **Kind:** implementing
- **Changes:**
  - `next-images` removed; the SVG imports go through Next's static image import (`StaticImageData`); no other markup change.
  - `images.domains` removed.
  - The dev-server guards (`scripts/test/run-e2e.mjs`, `run-build.mjs`, `test/mock-api/preflight.mjs`) check the port / Next's lockfile, not `<distDir>/trace`.
  - Coverage path filters (`test/support/coverage-mcr.mjs`, `mcr.config.mjs`, `test/browser/coverage-preload.cjs`) accept `turbopack:///[project]/` as well as `webpack://`.
- **Gate:** `verify:step`, `test:visual` (the SVG URLs change; the look must not), one `test:coverage:browser` run, and the guard smoke test (start `next dev`, run the guard, it refuses).

### WP5 Next.js 15
- **Kind:** implementing
- **Changes:** `next` and `@next/bundle-analyzer` → latest 15.5.x (exact). Next's own edits to `next-env.d.ts` / `tsconfig.json` committed on purpose. No codemod run blind (if used: `--skip-react-upgrade`, diff read line by line).
- **Breaking changes:** React 18 allowed for the pages router; `@next/font`, `swcMinify`, `bundlePagesExternals`, `experimental-edge` not used (grep confirms); App-router-only changes do not apply.
- **Gate:** `verify:step`, `test:build`, `test:visual`; lockfile diff: only `next`, the analyzer and their own dependencies.

### WP6 Next.js 16 on Turbopack
- **Kind:** implementing. **Spike first** in a throwaway worktree: install 16, `next build` (Turbopack), `next start`, home and one detail page on React 18; Sass; the server source maps and the `turbopack:///` source paths of the coverage build. If React 18 fails, stop and ask.
- **Changes:**
  - `next` → latest 16.x (exact); `@next/bundle-analyzer` removed, `build:analyze` → `next analyze`.
  - `next.config.js`: `webpack()` removed; coverage build sets `experimental.turbopackMinify: false` (plus scope hoisting / export mangling off if the spike shows unreadable coverage) instead of `serverMinification`.
  - Rig: `--no-lint` dropped (`playwright.config.ts`, `scripts/test/run-build.mjs`, `run-coverage.mjs`); HMR path `/_next/hmr` in `test/browser/smoke/network-guard.spec.ts`; the dev warm-up in `test/browser/fixtures/global-setup.ts` gets a settle signal that does not count `hot-update` requests; e2e coverage on a production Turbopack build, client only (D7; `scripts/test/run-coverage.mjs`, `run-e2e.mjs`, `test/e2e/playwright.config.ts`).
  - `postcss` override relaxed to `^8.4.31`.
- **Breaking changes and how each is handled:** Turbopack default → D2; `webpack` hook fails the build → removed; `next lint` / `--no-lint` removed → gone since WP1 / dropped; `images.domains` deprecated → gone since WP4; middleware → proxy → no middleware; `serverRuntimeConfig` removed → `next-images` gone; separate dev output → guards since WP4; HMR path → renamed; Node ≥20.9 → we run 24; CSS ordering follows import order under Turbopack → `test:visual`.
- **Gate:** `verify:step`, `test:build`, `test:visual`, `test:e2e` against a staging checkout, `test:coverage:browser` and `test:coverage:e2e` (D7). Lockfile diff as WP5 plus the planned removals.

## 5. Harness changes and seams
| File | Change | Step | Smoke test |
|---|---|---|---|
| `scripts/test/run-e2e.mjs`, `run-build.mjs`, `test/mock-api/preflight.mjs` | dev-server guard by port / lockfile | WP4 | start `next dev`, guard refuses |
| `test/support/coverage-mcr.mjs`, `mcr.config.mjs`, `test/browser/coverage-preload.cjs` | accept `turbopack:///[project]/` paths | WP4 | `test:coverage:browser` report unchanged on 14 |
| `playwright.config.ts`, `scripts/test/run-build.mjs`, `run-coverage.mjs` | drop `--no-lint` | WP6 | gate passes |
| `test/browser/smoke/network-guard.spec.ts` | `/_next/hmr` | WP6 | dev pass |
| `test/browser/fixtures/global-setup.ts` | new warm-up settle signal | WP6 | dev pass without first-load timeouts |
| WP0 tests | new files | WP0 | green on 14 |

No production seams.

## 6. Owner questions
All answered 2026-11-26: Q1 → D1, Q2 → D2, Q3 → D3, Q4 → D4, Q5 → D5, Q6 → D6, Q7 → D7 (full text in `work/next-16-questions.md`).

**Defaults by analogy** (applied unless the owner objects):
- exact pinned versions, re-checked at round start; Biome and fallow at the monorepo's versions;
- Biome formatter with the monorepo's settings (double quotes, 80 columns), one reformat commit in `.git-blame-ignore-revs`;
- the pre-commit hook and `prepare` script as in the monorepo;
- `useExhaustiveDependencies` findings fixed only where proven neutral, else `biome-ignore` with a reason;
- dead code deleted; code kept despite a report carries `/** @public */` or `fallow-ignore-file` with a reason;
- `postcss` override relaxed to `^8.4.31` in WP6; `images.domains` dropped;
- Next's own edits to `next-env.d.ts` / `tsconfig.json` committed with the step that causes them;
- `test:visual` in WP4, WP5, WP6; the owner approves differences on the review page.

## 7. Orchestration
- **Order:** WP0 → WP1 → WP2 → WP3 → WP4 → WP5 → WP6, one after the other. Tooling first (neutral to Next, removes `next lint` before 16 needs it); fallow before format so the dead code is not reformatted; format last of the tooling so WP1/WP2 diffs stay readable; Next-neutral preparation on 14 before the version steps.
- **Run alone:** WP1, WP2, WP5, WP6 (dependencies), WP3 (whole-repo rewrite). WP1 uses up to three workers on disjoint directories.
- **Agents:** `worker` per step, one `reviewer` per step (WP3: a runner checks the diff is whitespace/quotes only), `design-note` before WP1, `runner` for gates and screenshot differences.
- **`test:build`:** baseline, after WP5, after WP6.

## 8. Definition of done
As the template, plus: `npm ls next` shows one 16.x; `npm run lint` (Biome, `--error-on-warnings`, format check) and `npm run fallow:dead-code` at 0; no ESLint, Prettier, `next-images`, `@next/bundle-analyzer`, `next lint` or `--no-lint` left (grep); the monorepo deploy-script branch merged before WP6 is deployed.
