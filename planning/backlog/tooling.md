# Backlog: code tooling (Biome, fallow), build and coverage follow-ups

Status: backlog, not planned as a round. Split off the `next-16` round by the owner on 2026-11-26. It runs after `next-16`. The order relative to the maplibre round is open. At round start, re-measure every number below: they were measured on the chakra-3 working tree with Next 14 and ESLint 8.
Kind: upgrade (tooling).
Owner decisions that carry over from the earlier next-16 backlog plan (answered 2026-11-26; full text in the git history of `planning/backlog/next-16.md`): D1, D3, D4, D5, D6, D7. They become this round's decisions when it starts.
Runs after the `deps` round (`planning/deps/plan.md`), which already removes several unused packages and bumps `prettier`; re-measure fallow after it.

## 1. Biome lint replaces ESLint (D4, D5, D6)
- **Where lint stands:** after `next-16`, lint is ESLint 9 with a flat config (`eslint.config.mjs`).
  - It uses `eslint-config-next/core-web-vitals`, with the new React Compiler rules of `eslint-plugin-react-hooks` 7 switched off.
  - Its scope is `pages/` and `components/`.
- **Target:** `@biomejs/biome` at the monorepo's version.
  - Rules: the monorepo's `apps/backend` set for all app code and tests, its scripts set for `scripts/` and root files, plus Biome's Next rules that replace `core-web-vitals`.
  - Scope: everything, `test/` and `scripts/` included; recorded fixtures are excluded.
  - Strictness: `--error-on-warnings`, 0 errors and 0 warnings.
  - ESLint, `eslint-config-next` and `eslint.config.mjs` are removed.
- **Size, measured with the monorepo config:**
  - 737 findings: 303 errors and 434 warnings.
  - By folder: test 254, components 222, services 102, pages 59, provider 45.
  - Safe fixes clear 130; about 330 remain after unsafe fixes and need review.
- **`useExhaustiveDependencies` (69 findings):** each is fixed with a reason, or ignored with `biome-ignore` and a reason. No blanket `--unsafe`, because the fix can change when an effect runs.
- **Overrides:** only where Next requires a shape a rule forbids, each with a reason. Examples:
  - `useComponentExportOnlyModules` on `pages/**`, which export `getStaticProps`;
  - `noCommonJs` on `next.config.js` and `next-i18next.config.js`, unless those files move to ESM.
- **Must ask the owner first:** whether to turn on the React Compiler rules that were switched off in `next-16`, or their Biome equivalents.
- **Docs:** `docs/architecture.md`, `docs/runbook.md` (the silencing grep covers `biome-ignore` and `fallow-ignore`), `CLAUDE.md`, `.claude/agents/{worker,reviewer,orchestrator}.md`.

## 2. fallow and dead code (D4)
- `fallow` at the monorepo's version, a `.fallowrc.json` with the monorepo's rules, a `fallow:dead-code` script, and `.fallow/` ignored. Target: 0 issues.
- **Measured: 258 issues.**
  - 10 unused files, among them `_middleware.ts`, `start-next-on-passenger.js` (D1: delete it, no host uses it), `hooks/useLocalStorage.tsx`, `components/forms/FieldHiddenShow.tsx` and `components/app/MapCustomSpiderify.ts`.
  - 87 unused exports.
  - 112 unused class members in `services/`.
  - Unused packages: re-measure. `postcss` and `autoprefixer` leave in `next-16`; `@svgr/webpack`, `nth-check`, `patch-package`, `@babel/plugin-syntax-import-assertions` and `@types/detect-it` leave in `deps`. Left from the first measurement: `maplibregl-spiderfier` and `vitest-monocart-coverage` (each checked for a load by name), and `prettier`, which goes with item 3.
  - 2 unlisted packages, `esbuild` and `graphql`, which become explicit dependencies.
  - 4 cycles.
- **Code that stays despite a report** carries `/** @public */` or `// fallow-ignore-file <rule>` with a one-line reason.
- **A deleted export that a test imports** means the test pinned dead code. The owner decides per test.

## 3. Biome format replaces Prettier (D4)
- Biome's formatter with the monorepo's settings (double quotes, 80 columns). One `biome format --write` commit holds nothing but the reformat, and its hash goes into `.git-blame-ignore-revs`.
- **Measured:** 354 of 421 files change.
- `prettierrc.json` is removed. It was never read, because the file name has no leading dot.
- `format`, `format:check`, and `lint` also runs `format:check`.
- A `.githooks/pre-commit` running `biome check --staged`, and a `prepare` script that sets `core.hooksPath`, as in the monorepo.
- **Order inside the round:** lint, then fallow, then format, so dead code is not reformatted and the lint diffs stay readable.

## 4. Monorepo deploy script (D3)
- **Change:** `scripts/cm_frontend_deploy.sh` in `../cm-monorepo` builds through `NODE_ENV=production npm run build` instead of `npx next build`, so the frontend's own build flags reach production. The success and failure messages follow.
- **Why it can wait:** with Next 16, plain `next build` is a Turbopack build, and `npm run build` has no flags. The change becomes necessary as soon as the build script gets a flag.
- **How:** a branch `chore/frontend-deploy-npm-build` from the monorepo's `staging`, in a separate worktree. The orchestrator makes the change (an owner-approved exception); the owner pushes and merges it.

## 5. Coverage on Turbopack (D7)
- **e2e coverage** (`test:coverage:e2e`) moves to a production Turbopack build, client only, like the browser layer. Turbopack dev has no `webpack-internal:` modules. Files: `scripts/test/run-coverage.mjs`, `scripts/test/run-e2e.mjs`, `test/e2e/playwright.config.ts`.
- **Path filters** accept `turbopack:///[project]/` next to `webpack://`: `test/support/coverage-mcr.mjs`, `mcr.config.mjs`, `test/browser/coverage-preload.cjs`.
- **Coverage build:** check that `experimental.serverSourceMaps` works under Turbopack, and that `experimental.turbopackMinify: false` (set in `next-16`) leaves the coverage readable. If it doesn't, also turn off scope hoisting and export mangling.
- **Gate:** `test:coverage:browser`, `test:coverage:e2e` and `test:coverage:total` produce reports, and the browser layer's summary is close to the last one on Next 14.
- `docs/testing/README.md` changes with it.
