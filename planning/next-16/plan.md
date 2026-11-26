# Plan: round `next-16` (quick path)

Status: draft, committed 2026-11-26 at the owner's request; the round is not open yet. It starts at the owner's go after `chakra-3` closes. Open: Q9–Q12 (§6). Decisions go to `planning/next-16/decisions.md` at go. Briefs and the breaking-change sweep: `work/next-16/`.
Kind: upgrade
Branch: per Q10 (recommended: `chore/next-16`, created by the owner from chakra-3's last commit or from `staging` once chakra-3 is merged).
Replaces: `planning/backlog/next-16.md` (seven steps) with two steps, at the owner's request ("quick path", 2026-11-26). What the backlog plan had and this plan drops is listed in §7; it moved to `planning/backlog/tooling.md` (Q8, answered). Followed by the `deps` round (`planning/deps/plan.md`), which builds on this round's choices (ESLint 9, ID blocks 26–28).

## 1. Goal, non-goals, contract
- **Goal:** Next.js 14.2.33 → 16.4.6 on Turbopack (dev and build), React 18 → 19, after a tests-first WP0, in two steps:
  - **WP1** gets the new stack to **compile and lint** (typecheck, lint, one production build). No test run.
  - **WP2** runs the tests on the new stack and fixes what is red, then every test layer: `verify:step`, `test:visual`, `test:e2e`, `test:build`. An upgrade round is verified by all tests (owner, Q8).
- **Non-goals** (to `planning/backlog/tooling.md`): Biome, fallow and the reformat (D4–D6); e2e coverage on Turbopack (D7); the monorepo deploy script (D3); App Router; React Compiler; i18n library upgrades; fixes to open bugs unless a step rewrites the code.
- **Contract that stays:** `docs/rules/contract.md`. No GraphQL document changes. Pages router, i18n routing, ISR (`fallback: "blocking"`, `revalidate`, `notFound`), preview mode and the sitemap rewrites stay.
- **Monorepo:** none. `scripts/cm_frontend_deploy.sh` runs `npx next build`; with 16 that is a Turbopack build too, and `npm run build` adds no flags. D3 can wait for the round that adds build flags.

## 2. Facts (re-checked at go with `npm view`)
- `next@16.4.6` and `next@15.5.29` peer on `react ^18.2.0 || ^19.0.0`; Node ≥ 20.9 (we run 24).
- React 19 (`react@19.3.x`): every direct dependency's peer range allows it (react-i18next 13, next-i18next 14, react-hook-form, react-icons, react-spinners, next-head-seo, Apollo 3.13, Emotion 11.14, Chakra 3.38, Testing Library 16.3). `framer-motion` (the old cap) leaves with chakra-3 WP8. The full tree is checked with `npm ls` after the install; no `--legacy-peer-deps`.
- React 19 code exposure (grep): global `JSX.*` namespace in a few files (moves to `React.JSX` under `@types/react` 19); `forwardRef` in a few UI files (still works in 19); one class component with `static defaultProps` (`components/forms/TimeField.tsx`, still supported for classes); no `propTypes`, `findDOMNode`, `react-dom/test-utils`, string refs.
- `next lint` is gone in 16. `eslint-config-next@16.4.6` needs ESLint ≥ 9 (flat config) and brings `eslint-plugin-react-hooks` ^7, whose new React Compiler rules would add findings that today's lint does not have.
- Turbopack fails the build on a `webpack()` hook: `next-images`, `@next/bundle-analyzer` and the coverage build's `webpack()` function go. `components/ui/SVG.tsx` imports 17 SVGs through `next-images`; under Next's own static import they become `StaticImageData` (`.src`).
- The rig passes `--no-lint` to `next build` (`playwright.config.ts`, `scripts/test/run-build.mjs`, `scripts/test/run-coverage.mjs`); 16's CLI rejects it, so the WP1 build check needs it gone.
- Three rig checks **fail silently** on 16 (they are not caught by a red test): the `<distDir>/trace` guards (`scripts/test/run-e2e.mjs`, `scripts/test/run-build.mjs`, `test/mock-api/preflight.mjs`; dev output moves to `<distDir>/dev`), the warm-up that counts `hot-update` requests (`test/browser/fixtures/global-setup.ts`; Turbopack makes none), and the HMR socket URL (`test/browser/smoke/network-guard.spec.ts`: `/_next/webpack-hmr` → `/_next/hmr`).
- jsdom tests import Next internals: `test/support/renderApp.tsx` (`next/dist/shared/lib/router-context.shared-runtime`), `test/app-shell/error-pages.test.tsx` (`…/head-manager-context.shared-runtime`). Typecheck in WP1 shows whether the paths still exist.
- chakra-3 removes `sass` (its WP9), so no Sass check is needed. **Re-check at go** against chakra-3's final `package.json`, `next.config.js`, `tsconfig.json`.
- Breaking-change sweep of the 15 and 16 guides against our code: `work/next-16/sweep.md`. Preview mode, ISR, the API routes, `next/link`, `next/head` and the remaining config keys need no change; only the `webpack()` hooks, `next-images`, `images.domains`, lint and the dev output folder do.

## 3. Dependency map
- `next` 14.2.33 → 16.4.6 (exact). WP1.
- `react`, `react-dom` ^18 → 19.x latest (exact). WP1.
- `@types/react`, `@types/react-dom` ^18 → 19.x latest (exact). WP1.
- `eslint` 8 → 9.x latest (`maintenance` tag; exact), `eslint-config-next` 14 → 16.4.6 (exact); `.eslintrc.json` → `eslint.config.mjs`. WP1 (Q9).
- `next-images`, `@next/bundle-analyzer`: removed. WP1.
- `postcss` (owner, 2026-11-26): the `overrides.postcss` pin 8.4.31 is removed (it matched Next 14; today it already forces Vite's `^8.5.3` down, `npm ls` shows "overridden"; `next@16.4.6` pins 8.5.23). The direct devDependencies `postcss` and `autoprefixer` are removed: the repo has no PostCSS config and no file imports either; Next and Vite bring their own. After the install `npm ls postcss` shows one 8.5.x, not overridden. If it shows a split that breaks the build, fall back to `overrides.postcss: "^8.5.23"` and report. WP1.
- Nothing else moves. The lockfile diff of WP1 shows only these packages and their own dependencies.

## 4. Steps

### WP0 Baseline and tests first, on Next 14 (alone)
- **Baseline** (Q11): chakra-3's final verification counts and bug report stand if `HEAD` is its verified commit, else one `verify:step` first. `npm ls next react react-dom @types/react eslint eslint-config-next next-images @next/bundle-analyzer postcss` → `work/next-16-baseline/`.
- **Scopes:** `CURRENT_ROUND = "next-16"`, scopes `next-16-wp0…wp2` in `scripts/test/bug-scopes.mjs`; ID blocks WP0 `block(26)`, WP1 `block(27)`, WP2 `block(28)` (chakra-3 uses up to 25; re-checked at go).
- **Tests written first** (green on 14; brief `work/next-16/brief-WP0.md`): config rewrites, CORS header and `robots.txt`; real `<head>` tags de/en; route list de/en; SVG icons and logos; locale redirect and `/en` links; build outputs (`BUILD_ID`, client source maps); preview through real Next. Existing tests are not duplicated. Budget: ≤ ~60 s more page-test time.
- **Owns:** new test files and additions to `test/browser/fixtures/`, `test/support/`; `scripts/test/bug-scopes.mjs`.
- **Gate:** `CM_TEST_RUN_ID=next-16-wp0 npm run verify:step` RESULT OK; passed = baseline + the new tests; bug report = baseline. If the baseline was not reused, this run is the only extra full run.

### WP1 Next 16 + React 19: compile and lint
- **Kind:** implementing. Runs alone (install).
- **Changes:** the dependency map; `next.config.js` (no `next-images`, no analyzer, no `webpack()`, no `images.domains`; coverage build: `experimental.turbopackMinify: false` instead of the webpack minimize switch; config keys moved or renamed per `sweep.md`); `components/ui/SVG.tsx` and every use of its values (`.src` where a string is needed); React 19 type fixes; `eslint.config.mjs` (today's `next/core-web-vitals`, today's scope `pages/` and `components/`, the new react-hooks 7 compiler rules **off**, each listed); `lint` = `eslint pages components`; `build:analyze` → Next 16's analyzer command, or removed if it has none; `--no-lint` dropped in the three rig files; Next's own edits to `next-env.d.ts` / `tsconfig.json`.
- **Owns:** `package.json`, `package-lock.json`, `next.config.js`, `.eslintrc.json` (deleted), `eslint.config.mjs` (new), `next-env.d.ts`, `tsconfig.json`, `components/ui/SVG.tsx` and its users, the files typecheck or lint names, `playwright.config.ts`, `scripts/test/run-build.mjs`, `scripts/test/run-coverage.mjs`, `test/support/renderApp.tsx` and `test/app-shell/error-pages.test.tsx` only if an internal import path moved.
- **Behaviour:** none changes on purpose. No test file other than the two import paths is touched in WP1.
- **Gate (Q11, round decision):** `npm run typecheck` 0 errors; `npm run lint` 0 errors, 0 warnings; one production build against the mock API through the page-test main pass with a single smoke file (`CM_TEST_RUN_ID=next-16-wp1 npm run test:browser:main -- test/browser/smoke/content.spec.ts`), which builds and serves every page type at build time. Lockfile diff: only the planned packages. **jsdom and the rest of the page tests are not run**; the commit message says so.
- **Undo:** `git revert` (WP1 and WP2 together if WP2 is committed).

### WP2 Tests green on 16
- **Kind:** implementing. Runs alone.
- **Changes:**
  - Run `verify:step` (`CM_TEST_RUN_ID=next-16-wp2`) and fix what is red. Runbook §10 holds: a red normal test is a regression of the upgrade, fixed in production code, unless the cause is the rig or a Next/React internal the test relies on (classified per test).
  - The three silent rig items, whether red or not: guards check the port / Next's lockfile instead of `<distDir>/trace`; the warm-up gets a settle signal that does not count `hot-update` requests; the HMR URL `/_next/hmr`. Each with its smoke test (§5).
  - Docs: `docs/architecture.md` (Next 16, Turbopack, React 19, ESLint flat config), `docs/testing/README.md` (HMR path, warm-up, guards), `.claude/agents/orchestrator.md` (traps that changed: `next lint` gone, dev output under `<distDir>/dev`, `--no-lint` gone).
- **Gate:** `verify:step` RESULT OK, 0 regressions against the WP0 bug report (the WP0 tests green unchanged); then `test:visual` (+ `visual:review`; owner approves any difference: SVG URLs, Turbopack CSS order); then `test:e2e` against a `staging` checkout of the monorepo (`--monorepo <path>`; the e2e dev-server guard is one of the fixed rig items); then `test:build` (alone, under the locks).

## 5. Harness changes and smoke tests
- `playwright.config.ts`, `scripts/test/run-build.mjs`, `scripts/test/run-coverage.mjs`: `--no-lint` dropped. WP1. Smoke: the WP1 build check runs.
- `scripts/test/run-e2e.mjs`, `scripts/test/run-build.mjs`, `test/mock-api/preflight.mjs`: guard by port / lockfile. WP2. Smoke: start `next dev` (under the locks), run the guard, it refuses.
- `test/browser/fixtures/global-setup.ts`: new warm-up signal. WP2. Smoke: the dev pass has no first-load timeouts.
- `test/browser/smoke/network-guard.spec.ts`: `/_next/hmr`. WP2. Smoke: the dev pass.

## 6. Owner questions
Full text in `work/next-16-questions.md` (the file wins). Defaults by analogy: the quick-path block at the top of its second part.
- **Q8 what the quick path drops:** answered 2026-11-26: Biome, fallow, format, the deploy script and e2e coverage to `planning/backlog/tooling.md`; the tests-first pins stay (WP0); the round is verified by every test layer, `test:e2e` included.
- **Q9 lint on 16:** recommended ESLint 9 flat config, today's rules and scope, the new react-hooks compiler rules off. Open.
- **Q10 branch:** `chore/next-16` from chakra-3's last commit, from `staging` after the merge, or `chore/upgrade`. Open. (The `deps` plan, D8, assumes the rounds follow each other on `chore/upgrade`.)
- **Q11 gates and baseline:** recommended WP1 committed after typecheck, lint and one build only; baseline reused from chakra-3's final verification if `HEAD` is unchanged. Open.
- **Q12 14 → 16 directly:** recommended. Open.
- **postcss (owner, 2026-11-26):** the override pin and the direct `postcss` / `autoprefixer` devDependencies go in WP1.

## 7. What the backlog plan had and this round drops (Q8, answered: to `planning/backlog/tooling.md`)
Biome lint, fallow and dead code, Biome format (D4–D6; backlog WP1–WP3); the monorepo deploy script (D3); e2e coverage on a production Turbopack build (D7); the `test:coverage:*` runs, and with them the coverage path filters for `turbopack:///[project]/` (`test/support/coverage-mcr.mjs`, `mcr.config.mjs`, `test/browser/coverage-preload.cjs`) and whether `serverSourceMaps` works under Turbopack. The tests-first pins stay (WP0). They are in `planning/backlog/tooling.md`.

## 8. Orchestration
- WP0 → WP1 → WP2, one after the other, each alone. WP0's worker can start right at go; WP1's install waits for WP0's commit. One `worker` per step (Sonnet); one `reviewer` per step (Opus) on the diff; `runner` for gates and screenshot differences.
- Locks: `/tmp/cm-test-rig.lock` and `/tmp/fe-test-rig-pw.lock` for the install, every build and every Playwright run.
- Time budget: WP1 one install, one build, a few typecheck/lint loops; WP2 one or two `verify:step` runs, one `test:visual`, one `test:build`.

## 9. Definition of done
- `npm ls next` one 16.4.6, `npm ls react react-dom` one 19.x; no `next-images`, `@next/bundle-analyzer`, `next lint`, `--no-lint`, `webpack(` in `next.config.js` (grep).
- `verify:step` RESULT OK, 0 regressions; bug report = baseline; `check-bugs --final`, `security-view --check`; `test:visual` differences approved; `test:e2e` OK; `test:build` OK.
- Every test change classified (runbook §10); handover with "Not verified" (§7 items, plus the pages to look at in a browser).
