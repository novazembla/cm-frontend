# Plan: round `lint`

Status: started on the owner's instruction of 2026-11-28 ("run your plan now"; scope "all in planning/backlog/tooling.md, 1 to 4", then "i also want you to look at the coverage issue" (§5), and "you can update dependencies if you need to" (Biome patch)). **The owner has not reviewed this plan**: it was written for an unattended overnight run, with no owner questions during the round. Open points go into the handover.
Kind: upgrade (tooling)
Branch: `fix/linting` (from `staging`)
Decisions: `planning/lint/decisions.md`
Runbook: `docs/runbook.md`
Source: `planning/backlog/tooling.md` §1–§5.

## 1. Goal, non-goals, contract
- **Goal:** the repo lints with the monorepo's rule sets plus the React Compiler checks, everywhere (app code, `test/`, `scripts/`, root config files; recorded fixtures excluded), with `--error-on-warnings` at 0 errors and 0 warnings; the React Compiler findings are fixed with React 19 patterns; fallow runs at 0 issues; Biome formats the repo instead of Prettier; the monorepo's deploy script builds through `npm run build`.
- **Non-goals:** turning on `reactCompiler` in the build; any behaviour change a visitor can see.
- **Contract that stays:** `docs/rules/contract.md`; no GraphQL document changes. Every route, text, role, accessible name and API variable stays.
- **Monorepo:** only `scripts/cm_frontend_deploy.sh` on a branch `chore/frontend-deploy-npm-build` (WP11), no contract change.

## 2. Facts (measured 2026-11-28 with `work/tooling-lint-probe`, HEAD 15a7e20)
- Target config, pass 1: 773 findings (311 errors, 462 warnings) in 202 files. By folder: test 342, components 209, services 119, provider 46, pages 17, utils 14, root 7, config 7, hooks 6, scripts 6.
- Main rules: `noNonNullAssertion` 260 (test 257), `noEmptyBlockStatements` 121, `noUselessThisAlias` 76 (services, safe fix), React Compiler 54, `useComponentExportOnlyModules` 46, `noUnusedImports` 46, `useExhaustiveDependencies` 35, `useConst` 26, `noBannedTypes` 22, `noUnusedVariables` 20, `noVar` 14, `noInferrableTypes` 14, `noExtraBooleanCast` 11, `noControlCharactersInRegex` 10, `noCommonJs` 6.
- React Compiler findings by group: `work/tooling-lint-probe/react-compiler.txt` (21 effect-sets-state, 16 ref-in-render, 6 JSX in try/catch, 5 `watch()`, 3 `forwardRef`, 2 memo deps, 1 module variable in `MapContextProvider`).
- The checker for every step: `node work/lint/check.mjs <paths>` (target rule set on a snapshot of the tree; exits 1 on any finding).

## 3. Dependency map
| Package | Now | Target | Step |
|---|---|---|---|
| `@biomejs/biome` | 2.6.8 | 2.6.9 (patch, owner's yes) | WP0 |
| `fallow` | – | 3.48.0 (dev, the monorepo's) | WP9 |
| `prettier` | 3.10.1 | removed | WP10 |

## 4. Steps
Every step: one commit, tree green, **short step check** (D8): typecheck, `TZ=Europe/Berlin npm test`, the step's own page-test specs where it changes browser-tested behaviour. Full gate only at the end. Three attempts per failure, then an Opus review (D9). `node work/lint/check.mjs <owned paths>` prints nothing for the rules the step owns. Behaviour stays; a normal test that fails is a regression of the step. Fixes that change *when* code runs (effects, refs) get a test that pins today's timing first, green on today's code.

### WP0 Baseline
- `CURRENT_ROUND = "lint"`, scopes `lint-wp0`…`lint-wp12` with `block(64)`…`block(76)` in `scripts/test/bug-scopes.mjs`.
- Baseline: `verify:step`, bug report, `test:build`, `npm ls @biomejs/biome prettier` → `work/lint-baseline/`.
- Then `@biomejs/biome` 2.6.8 → 2.6.9 (exact pin, install alone, lockfile diff checked), the probe re-run on it, and the gate. Its own commit.

### WP1 React Compiler: mechanical groups (try/catch JSX, `watch()`, `forwardRef`)
- **Owns:** `components/ui/ListedEvent.tsx`, `components/modules/{events,locations,suggest-event,suggest-location,toursEmbedCode}.tsx`, `components/ui/{ActiveLink,Button,IconButton}.tsx`, their tests.
- **Changes:** dates parsed in try, JSX built outside; `useWatch` instead of `watch()`; `ref` as a prop instead of `forwardRef`.
- **Tests first:** the date label of a listed event (before, during, after; invalid date), the embed code following the tour select, the list filters following the form, a ref reaching the DOM node of `Button`/`IconButton`/`ActiveLink`.

### WP2 React Compiler: refs and effects in the app shell
- **Owns:** `components/app/{MainContent,LoadingBar,LoadingBarLight,Map,QuickSearchForm,UserTracking}.tsx`, `components/forms/FieldAutocomplete.tsx`, `components/ui/TrimmedTextWithBottomEdge.tsx`, `hooks/{useIsMounted.tsx,usePanGesture.ts}` and their callers' use of `useIsMounted`, their tests.
- **Changes:** "latest value" refs → `useEffectEvent`; state set in effects → derived values or event-driven updates where the effect only mirrors props; `useExhaustiveDependencies` findings in these files fixed with a reason or `biome-ignore` with a reason.
- **Tests first:** what each change could alter in timing (loading bar shows and hides, quick-search open/close and results, autocomplete search and selection, main-content resize/vertical layout, consent tracking start).

### WP3 React Compiler: effects in modules and pages
- **Owns:** `components/modules/{event,location,locationsEmbed,page,tour,tourIntroduction,tourStop,tourEmbed,tours,locationEmbedCodeSelect}.tsx`, `pages/index.tsx`, `provider/MainContentContextProvider.tsx`, `components/forms/FieldImageUploader.tsx`, `useExhaustiveDependencies` leftovers in `components/modules/{events,locations,suggest-event,suggest-location,toursEmbedCode}.tsx`, their tests.
- **Changes and tests first:** as WP2.

### WP4 The shared map in `MapContextProvider`
- **Owns:** `provider/MapContextProvider.tsx` and its tests.
- **Changes:** one shared `CultureMap` stays (architecture), created outside render if that can be done without a behaviour change (lazy module getter or `useState` initialiser reading the module instance); otherwise a `biome-ignore` with the reason, listed for the owner's approval.

### WP5 Monorepo set: `services/`
- **Owns:** `services/**` and its tests. Runs in parallel with WP1–WP4 (disjoint paths), gated after them.
- **Changes:** safe fixes (`noUselessThisAlias`, `noInferrableTypes`), `noVar` checked for hoisting, empty blocks commented or handled, `noBannedTypes`, `noNamespace` (types files only), `useHookAtTopLevel`.

### WP6 Monorepo set: the rest of the app code and root files
- **Owns:** `components/`, `pages/`, `provider/`, `hooks/`, `utils/`, `config/`, `theme/`, `types/`, `graphql/`, root config files, `next.config.js` → `next.config.mjs`.
- **Changes:** `useComponentExportOnlyModules` (move non-component exports into sibling modules), unused imports/variables, `useConst`, `noBannedTypes`, empty blocks, `noControlCharactersInRegex` (rewrite or `biome-ignore` with reason), `noCommonJs` (ESM; `next-i18next.config.js` keeps CommonJS only if next-i18next must `require` it, then a file-scoped Next exception).
- **Gate:** plus `npm run test:build` (the build config moved).

### WP7 Monorepo set: `test/` and `scripts/`
- **Owns:** `test/**` (not recorded fixtures), `scripts/**`.
- **Changes:** `noNonNullAssertion` (typed helpers or narrowing, assertions untouched), empty blocks, `noCommonJs` (CJS preloads → ESM if the loader allows), the rest. Setup changes only (runbook §10).

### WP8 Config on, docs
- **Owns:** `biome.json`, `package.json` (scripts `lint`, `lint:fix`), `docs/architecture.md`, `docs/runbook.md` (silencing grep), `CLAUDE.md`, `.claude/agents/*.md`, `planning/backlog/tooling.md`.
- **Changes:** the target config becomes `biome.json` (scope everything, the monorepo sets, React Compiler checks at warn, the Next and app exceptions); `lint` = `biome lint --error-on-warnings`.

### WP9 fallow
- **Owns:** `package.json`, `package-lock.json`, `.fallowrc.json`, `.gitignore`, the dead code it finds.
- **Changes:** `fallow@3.48.0` (dev), `fallow:dead-code` script, config after the monorepo's; delete unused files, exports and members; `start-next-on-passenger.js` and `_middleware.ts` go; `esbuild`, `graphql` become explicit dependencies at their installed versions; kept code marked with `/** @public */` or `// fallow-ignore-file <rule>` and a reason. An export only a test imports: kept with `/** @public */` and listed for the owner (runbook: the owner decides per test).
- **Install alone;** lockfile diff checked.

### WP10 Biome format replaces Prettier
- **Owns:** every formatted file, `package.json`, `package-lock.json`, `prettierrc.json`, `.git-blame-ignore-revs`, `.githooks/pre-commit`.
- **Changes:** commit A: `biome format --write` over the lint scope, nothing else; commit B: its hash in `.git-blame-ignore-revs`, `prettier` and `prettierrc.json` removed, `format`, `format:check`, `lint` runs `format:check`, the pre-commit hook and `prepare`.

### WP11 Monorepo deploy script
- `../cm-monorepo` worktree at `staging` on `chore/frontend-deploy-npm-build`: `scripts/cm_frontend_deploy.sh` builds with `NODE_ENV=production npm run build`; messages follow. Committed there, not pushed.

### WP12 Coverage on Turbopack
- **Owns:** `scripts/test/run-coverage.mjs`, `scripts/test/run-e2e.mjs`, `test/e2e/playwright.config.ts`, `test/support/coverage-mcr.mjs`, `mcr.config.mjs`, `test/browser/coverage-preload.*`, `next.config.*` (coverage flags only), `docs/testing/README.md`.
- **Changes:** backlog §5: e2e coverage on a production Turbopack build, client only; path filters accept `turbopack:///[project]/`; the coverage build stays readable.
- **Gate:** `test:coverage:browser`, `test:coverage:e2e`, `test:coverage:total` produce reports (each alone, locks held), plus `verify:step`.

## 5. Harness changes and seams
| File | Change | Why | Smoke |
|---|---|---|---|
| `scripts/test/bug-scopes.mjs` | round scopes | runbook | `npm run test:bugs -- --wp WP1` lists no error |

## 6. Owner questions
None asked during the run (unattended). Defaults taken are decisions in `decisions.md`; the ones that need the owner are in the handover.

## 7. Orchestration
- **Order:** WP0 → WP1 → WP2 → WP3 → WP4 (WP5 worker in parallel with WP1–WP3) → WP6 → WP7 → WP8 → WP9 → WP10 → WP12; WP11 any time (separate repo).
- **Gates** run one at a time, in a gate worktree when a worker edits the main tree.
- **Agents:** `worker` (Sonnet) for every step; one `reviewer` per step except WP10 commit A (a pure reformat, checked by a diff with whitespace ignored and the gate).
- **Final verification:** `verify:step`, `test:build`, `test:visual` (differences built into a review page for the owner, not approved overnight), `check-bugs --final`, `security-view --check`, hygiene grep.

## 8. Definition of done
- [ ] every step committed, with its closed IDs in the message
- [ ] `npm run verify:step` RESULT OK, 0 regressions; bug report = baseline − closures + new bugs
- [ ] `npm run lint` (strict, whole repo) 0/0; `npm run fallow:dead-code` 0; `npm run format:check` clean
- [ ] `check-bugs --final`, `security-view --check`, `npm run test:build`
- [ ] every test change classified and on the handover review list
- [ ] handover written
