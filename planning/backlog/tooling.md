# Backlog: code tooling (Biome, fallow), build and coverage follow-ups

Status: backlog, not planned as a round. Split off the `next-16` round by the owner on 2026-11-26. It runs after `next-16`. The order relative to the maplibre round is open. At round start, re-measure every number below: they were measured on the chakra-3 working tree with Next 14 and ESLint 8.
Kind: upgrade (tooling).
Owner decisions that carry over from the earlier next-16 backlog plan (answered 2026-11-26; full text in the git history of `planning/backlog/next-16.md`): D1, D3, D4, D5, D6, D7. They become this round's decisions when it starts.
Runs after the `deps` round (`planning/deps/plan.md`), which already removes several unused packages and bumps `prettier`; re-measure fallow after it.

## 1. Biome lint: the monorepo's rule set (D4, D5, D6)
- **Where lint stands after `next-16` (D-Q13 of `next-16`, under its tag):** Biome already replaced ESLint, with a rule set equal to the old `next/core-web-vitals` checks, scoped to `pages/` and `components/`. Biome's formatter is configured with the monorepo's settings but not run. ESLint, `eslint-config-next` and `.eslintrc.json` are gone. The checks Biome has no rule for are listed in `leads.md`.
- **Target:** the monorepo's rules: its `apps/backend` set for all app code and tests, its scripts set for `scripts/` and root files, plus the Next rules already on.
  - Scope: everything, `test/` and `scripts/` included; recorded fixtures are excluded.
  - Strictness: `--error-on-warnings`, 0 errors and 0 warnings.
- **Size, measured with the monorepo config before `next-16`:**
  - 737 findings: 303 errors and 434 warnings.
  - By folder: test 254, components 222, services 102, pages 59, provider 45.
  - Safe fixes clear 130; about 330 remain after unsafe fixes and need review.
- **`useExhaustiveDependencies` (69 findings):** each is fixed with a reason, or ignored with `biome-ignore` and a reason. No blanket `--unsafe`, because the fix can change when an effect runs.
- **Owner decision (2026-11-28, answered outside a round; it becomes a round decision at round start):** be strict.
  - 0 errors and 0 warnings, enforced with `--error-on-warnings`.
  - Exceptions are allowed only for Next.js and for specific app exceptions, as few as possible, each with a reason (widened by the owner on 2026-11-28 from "Next.js only").
    - A Next.js exception is a place where Next.js requires a shape that a rule forbids.
    - A specific app exception is one named place where the app's design needs the forbidden shape. Each one is listed under "Exceptions" below, and the owner approves it.
  - An exception narrows a rule's options before it turns the rule off. It covers named files, not folders, where it can.
  - Everything else is fixed, or gets a `biome-ignore` with a reason on the one line.
- **Exceptions, minimal form:**
  - `useComponentExportOnlyModules` on `pages/**` stays on. Its `allowExportNames` lists only the Next.js data exports the pages use (`getStaticProps`, `getStaticPaths`; add `getServerSideProps` or `config` only when a page uses them). The rule is not turned off.
  - `noCommonJs`:
    - `next.config.js` moves to ESM (`next.config.mjs` or `.ts`), so it needs no exception.
    - `next-i18next.config.js` gets a file-scoped exception only if next-i18next still has to `require` it; check this at round start.
  - The CommonJS preloads (`test/browser/*-preload.cjs`, `scripts/test/record-clock-preload.cjs`) move to ESM (`--import`). A preload that has to stay CommonJS becomes a specific app exception, with its reason.
  - **Specific app exceptions:**
    - `noDangerouslySetInnerHtml` in `components/ui/SafeHtml.tsx`, the one place that draws cleaned HTML (in `biome.json` since `cluster-zoom`).
      - Owner decision (2026-11-28): it stays a rule in `biome.json`, the file-scoped override, not a `biome-ignore` in the code. The reason goes into the docs (`docs/architecture.md` already names the override).
- **React Compiler checks: on (owner decision of 2026-11-28).**
  - The rules: Biome's `nursery/useReactCompiler`, which runs React Compiler in lint mode with `compilationMode: "infer"`, plus `noNestedComponentDefinitions`, `noComponentHookFactories`, `noReactPropAssignments` and `noReactForwardRef`.
  - Scope: the app code, not `test/`.
  - Level: warn. The compiler rule defaults to info, which `--error-on-warnings` would let pass.
  - Status: the compiler rule is a nursery rule that Biome calls unfinished. A finding that is plainly wrong gets a `biome-ignore` with a reason that names the Biome issue.
  - Turning the compiler itself on for the build (`reactCompiler` in `next.config`) is a separate decision.
- **Probe:** `work/tooling-lint-probe/run.mjs` (README next to it) measures all of this on a snapshot without touching the tree. Its results replace the numbers above at round start.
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
- Biome's formatter (configured in `next-16`, not yet run). One `biome format --write` commit holds nothing but the reformat, and its hash goes into `.git-blame-ignore-revs`.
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
