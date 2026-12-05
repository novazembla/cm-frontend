# Plan: round `biome-recommended`

Status: approved by the owner on 2026-12-05
Kind: upgrade (tooling)
Branch: `staging`
Decisions: `planning/biome-recommended/decisions.md`
Runbook: `docs/runbook.md`
Partner: the monorepo runs round `lint-recommended` at the same time (session `cm-monorepo-6c`); both repos get the same rule set where they share code style. Neither session touches the other repo.

## 1. Goal, non-goals, contract
- **Goal:** Biome lints with its `recommended` preset, the `react`, `next` and `test` domains at `recommended`, and the nursery rules `noFloatingPromises` and `noMisusedPromises` at error, on every file it lints today. Every project rule stays at its level on top of the preset (D2), plus the four bug guards the monorepo also runs (`useThrowOnlyError`, `noUnusedExpressions`, `noLoopFunc`, `noExtendNative`). TypeScript checks with `noImplicitAny` on (D6), so no `any` remains implicit either. `npm run lint` stays at 0 errors and 0 warnings: every finding is fixed, or the rule is off for a named file or group with a reason in `biome.json`, or a single line carries a `biome-ignore` with a reason (third-party type gaps and rule false positives only).
- **Non-goals:** codegen for the API types; any change a visitor sees beyond the accessibility fixes in Q4 and Q5; dependency changes (Biome stays 2.6.10).
- **Contract that stays:** `docs/rules/contract.md`. No GraphQL document text changes: annotating a `gql` constant with a type changes no document. Check after the step: the owner (or the monorepo session) runs `record-frontend-documents.mjs --check` once.
- **Monorepo:** no contract change; rule set aligned (§7).

## 2. Facts (measured 2026-12-05 on a scratch copy, Biome 2.6.10)
- Target config: 1,439 findings (206 errors, 1,124 warnings, 109 infos). The `test` domain adds none.
- `noExplicitAny` 873: tests 413, components 214, services 156, pages 39, provider/hooks/utils/config/types 51.
- They spread from a few sources, not from the `CultureMap` class (its context is already typed): the settings context (~100), API entities passed as props in modules, cards and pages (~110), `queryForBuild` and `TypedDocumentNode<any, any>`, `useAppTranslations`, map pin features and layer events (~65), the test page wrappers with `renderApp`'s `ComponentType<any>` (~89), the world fixture and test transport stubs (~35). The map classes' `any`s (`MapSpiderfier`, `MapPopup`, the `run` load jobs in `CultureMap`) stay inside their files.
- **`tsconfig.json` has `noImplicitAny: false`:** deleting `: any` passes lint while the value stays `any`. Every removed `any` gets a real type, a narrower one, or `unknown` plus a check.
- `noComponentHookFactories` 80, all in `test/**` (components declared inside `it`/`describe`): false positives.
- Safe auto-fixes (`--write`) fix 111 (`useImportType` 107 and 4 others). Unsafe fixes are not run in bulk: `useDomNodeTextContent` breaks `TrimmedTextWithBottomEdge` and Playwright helpers, `noImportantStyles` strips the screenshot-hiding CSS, `noGlobalIsNan` and `useOptionalChain` differ on strings and falsy values.
- Bug-pattern rules: no confirmed behaviour bug. Mechanical: the `parseInt` radix, `useIterableCallbackReturn`, `noImplicitAnyLet`, most floating promises (`void` on `run()` in `CultureMap`). Behaviour-near: `CultureMap › process` (`forEach(async …)`), the cluster click in `MapViewClustered`, `MapPopup › show` (`innerText` → `textContent`). False positives: `noThenProperty` (Yup `then`), `noConstructorReturn` (Proxy mocks in tests), `noImportantStyles` (`test/browser/visual/*.css`), `noUnsafeOptionalChaining` in `CardLocation` and `locationColors`.
- Found outside the rules: `components/forms/FieldImageUploader.tsx › onUploadProgress` stores a wrong `percent` (`(ev.loaded ?? 0 / ev.total) * 100`) that nothing reads (the shown number comes from `loaded`/`total`): fixed as typing work, no visible change. `components/ui/Images.tsx` returns a keyless fragment for an image without an id (React key warning): fixed in WP1, test first.
- `tsconfig.json` does not set `noPropertyAccessFromIndexSignature`, so the `useLiteralKeys` fixes do not fight `tsc`.
- With every project rule kept (D2), `noComponentHookFactories` off for tests (D3) and the four bug guards: about 1,365 findings.
- `tsc` with `noImplicitAny` on today: 13 errors (8 in `components/ui/ListedEvent.tsx`, 3 in `components/forms/TextErrorMessage.tsx`, 1 each in `pages/index.tsx` and `hooks/useSSRSaveMediaQuery.ts`). It grows where a worker removes `: any`, which is the point: such a removal must bring a type.
- Scratch configs and counts: `work/biome-rec/`.

## 4. Steps

### WP0 Baseline
- **Changes:** none in production. `CURRENT_ROUND = "biome-recommended"`, scope `biome-recommended-wp1` with `block(91)` in `scripts/test/bug-scopes.mjs`.
- **Baseline:** `npm run verify:step` and `npm run test:build` in a gate worktree, bug report and counts → `work/biome-recommended-baseline/`; `npm run lint` findings per rule with the target config.

### WP1 Biome recommended, in one step
- **Kind:** groundwork part first (design note), then implementing in parallel.
- **Changes, in this order inside the step:**
  1. **Config** (`biome.json`): preset `recommended`; domains react/next/test `recommended`; the two promise rules; every project rule kept at its level with its options (D2; tuned warns below the preset's error rise to error), plus the four bug guards; `noComponentHookFactories` off for `test/**` (Q2); named file overrides with a reason for the rule false positives (`noThenProperty` in the two Yup schemas, `noConstructorReturn` in the Proxy-mock tests, `noImportantStyles` in `test/browser/visual/*.css`, `useDomNodeTextContent` in `TrimmedTextWithBottomEdge.tsx`). Base: `work/biome-rec/proposed-biome.json` (it still has `test: "none"`; set it to `recommended`).
  1b. **`noImplicitAny: true`** in `tsconfig.json` and the 13 errors it raises today fixed, before any worker removes an `any`.
  2. **Safe auto-fixes** (`biome lint --write`, then `biome format --write`), no other change in the same pass.
  3. **Groundwork types** (one worker, after the design note): `types/api.ts` (hand-written from the documents in `components/modules/`, `graphql/settings.ts`, `pages/index.tsx`; JSON scalars as `unknown` with a narrowing reader), `ParsedSettings` in `provider/SettingsContext.ts`, `services/mapTypes.ts` (pin properties, features, load jobs, layer event registry, built on maplibre types), the public `CultureMap` signatures components call, the prop types of the shared entity components (cards, `ListedEvent`, the module page components and their `getStaticProps` results), so W2 does not change a signature that W3's tests use, `queryForBuild` and the `previewData` token helper in `utils/`, typed `useAppTranslations`, the `TypedDocumentNode` annotations; in tests `test/fixtures/world/types.ts` and typed `world` helpers, `test/pages/worldApollo.ts`, `worldFetch.ts`, generic `renderApp<P>`, `test/map/graphqlStub.ts`, `test/lists/support.ts`.
  4. **Three workers in parallel** on disjoint paths, the shared types frozen:
     - **W1 map:** `services/*.ts` except `queryForBuild.ts`, plus `test/map/**` except `graphqlStub.ts` (~210).
     - **W2 app:** `components/**`, `pages/**` (both route twins), `utils/**`, `hooks/**`, `config/**`, the providers not done in groundwork (~280), and the a11y and bug-rule fixes in those files.
     - **W3 tests:** `test/**` except `test/map/**` and the groundwork files; `scripts/**` (~320).
  5. **Residue:** typecheck breaks in tests caused by W2's typing (a test that passes a loose fixture to a now-typed prop) go to W3 after W2 reports; W3 starts with the files W2 cannot affect and runs its typecheck of shared-component tests last. Findings left between owned paths go to the orchestrator if tiny, else back to the owning worker. Then the full lint and typecheck.
- **Behaviour changes (owner-approved):** the share copy link becomes a button that looks the same (D4); titles for the three embed preview iframes, "Vorschau der eingebetteten Karte" / "Preview of the embedded map", tours "Vorschau der eingebetteten Tourenkarte" / "Preview of the embedded tour map" (D5).
- **Fixed inside the step, test first, no ID:** the keyless fragment in `Images`.
- **Floating promises:** `void` where the promise cannot reject or a catch is already there; `CultureMap › process` becomes a `for … of` loop with `void new Promise(f)` (same order and timing); the cluster click and `settle` in `MapViewClustered` get a catch that keeps today's silent handling. No `await` that changes timing without the owner.
- **Owns:** `biome.json`, `tsconfig.json`, `types/`, `services/`, `components/`, `pages/`, `provider/`, `hooks/`, `utils/`, `config/`, `test/`, `scripts/`, the two `public/locales/*/` files only for Q5's keys, `docs/architecture.md` (lint and TypeScript bullets), `docs/rules/site.md` (D4, D5), `docs/testing/README.md` if a test helper's use changes.
- **Closes:** none (no open bugs). New bugs found inside the step's scope are fixed red-first; outside it they get `FE-91xx`.
- **Keeps:** every test, unchanged in assertions. Allowed test changes: types, setup, `.innerText` → `.textContent` reads that follow `MapPopup` (§10 "setup"), `type="button"` on test helper buttons.
- **Contract impact:** none (document check once, §1).
- **Gate:** `npm run verify:step` (lint 0/0 under the new rules), `npm run test:visual` (the share icons and every page with a changed key or fragment), `npm run test:build`, the monorepo document check.
- **Undo:** `git revert <commit>`.

## 5. Harness changes and seams
None. Test helper types change (world, `renderApp`, stubs); no seam in production code.

## 6. Owner questions
In `work/biome-recommended-questions.md` (runbook §5 format).

## 7. Orchestration
- **One step, one commit** (D1). Inside it: config, `noImplicitAny` and auto-fix → design note (Opus, the type interfaces) → groundwork worker → W1, W2, W3 in parallel → residue → one reviewer (Opus) on the whole diff, reading the type modules and every behaviour-near change first, the auto-fix part only by sample → gate.
- **Run lock** for workers: `/tmp/biome-recommended-run.lock` for every vitest, typecheck and lint run; workers run only their own test files; no full `npm test` by a worker. Playwright, `test:build` and the gate also take `/tmp/cm-test-rig.lock` and `/tmp/fe-test-rig-pw.lock`, and the monorepo session is told before.
- **Gates** run in a gate worktree outside Dropbox (`/Users/fluxed/cm-gate/biome-recommended`).
- **At most** three working agents at a time.

## 8. Definition of done
- [ ] `npm run lint` 0 errors, 0 warnings with the new config; line `biome-ignore`s added: under 10, each a third-party type gap or an index key with its reason, listed in the handover; the named file overrides listed with their reasons
- [ ] `npm run verify:step` RESULT OK, 0 regressions; bug report = baseline
- [ ] `test:visual` green or every changed shot approved by the owner; `test:build` green; document check unchanged
- [ ] `check-bugs --final`, `security-view --check`
- [ ] `npm run typecheck` with `noImplicitAny` green; lint and TypeScript bullets in `docs/architecture.md`; backlog item `planning/backlog/biome-recommended.md` removed
- [ ] handover written
