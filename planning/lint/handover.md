# Handover: round `lint`

Range: `585b25e` to `8b11ddb`, branch `fix/linting` (from `staging`, not pushed).
Kind: tooling (lint, format, dead code, coverage). Plan and decisions: `planning/lint/` (D1–D14). Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/lint`.

The round ran overnight without the owner. The owner did not review the plan; the orchestrator took the defaults the owner accepted ("all your 1 to 4") and the owner's standing instructions (D1–D11).

## 1. Result in one table
| | Baseline (`585b25e`, run `lint-wp0`) | Now (`8b11ddb`, run `lint-final`) |
|---|---|---|
| Normal tests passed | jsdom 1546, page tests main 454 (+10 failed under load, D12), dev 77 | 2160 in total (jsdom, main and dev passes) |
| `[BUG]` tests failing by assertion | 7 | 7 |
| Regressions | – | 0 (`RESULT: OK`) |
| `check-bugs --final` | – | ok: 7 `[BUG]` tests, 5 entries proven, 0 errors, 0 warnings |
| `typecheck`, `lint` | typecheck ok; `biome lint` 773 findings in the new rule set | ok; 0 errors, 0 warnings with `--error-on-warnings`, format check clean |
| `fallow dead-code` | not installed | 0 issues |
| `npm run test:build` | not run at the baseline (D12) | `BUILD: OK` (throwaway API on port 4599, monorepo `staging` at `2197af8`) |
| `npm run test:e2e` | – | `RESULT: OK`, 23 passed |
| `npm run test:visual` | – | no shot differs (131 shots), no new baselines |

Count check:
- `[BUG]`: 7 − 0 turned normal + 0 new = 7.
- passed: the baseline's 10 map failures were load failures (the same specs passed 41 of 41 alone, D12); the rest of the growth is new tests: the jsdom suite went from 1546 to 1619 (new tests in WP1, WP2, WP3/4, WP12), plus new page tests in the main pass. No test was deleted except two unused test helpers (WP9) and tests of deleted dead code (none existed).

Commits after the last full run, and what was re-run for them: none. The final `verify:step` ran on `8b11ddb`, the last commit of the round.

## 2. Security
### Closed
None.
### Open
Unchanged by the round; see `docs/known-security-issues.md` (generated). `security-view --check`: up to date.

## 3. Closed IDs and patterns
None. The five open bug entries (FE-512, FE-513, FE-2911, FE-5201, FE-5601) are unchanged and still fail by assertion.

## 4. Bugs found and fixed in steps
Each with a normal test written red first:
- **Event card, unreadable date** (WP1): a card with a date that cannot be read showed "Invalid Date" instead of the "to be determined" text.
- **Trimmed text on resize** (WP2): on a window resize the trimmed text measured the text of its first render, not the text it shows.
- **Content page, institution types** (WP3/4): the content page sorted the settings' list of institution types in place, changing the shared settings object.
- **Event highlight on the map** (WP3/4): an address-only change with the same event cleared the event's highlight on the map and never set it again.

## 5. New IDs
- FLAKE-7 (`docs/testing/flaky-tests.md`): the suggestion form's navigation-block test under load; guarded (the test waits for the block's effect cleanup).
- FLAKE-8: a map popup's fade-out timer outlived its test file and met a stand-in without `getElement`; guarded (the stand-in has `getElement`).

No new bug IDs.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| plan | `585b25e` | round plan and decisions |
| – | `11dbea6` | "removes finished backlog entries": in the range, **not made by the round** (the owner's or another session's commit) |
| process | `0de8aff` | one test or lint run at a time (runbook §12, worker, orchestrator) |
| WP5 | `f6cb4c1` | monorepo rule set in `services/` |
| WP0 | `5164cf5` | round scopes, baseline facts (D12), short step checks (D8) |
| WP1 | `1ad165e` | React Compiler, mechanical groups (`useWatch`, `ref` prop, no JSX in try/catch); "Invalid Date" fixed; FLAKE-7 |
| WP2 | `0dfbae4` | React Compiler, refs and effects in the app shell (`useEffectEvent`, layout-effect refs); trimmed text fixed |
| WP0 | `4ecf142` | `@biomejs/biome` 2.6.8 → 2.6.9 |
| WP7a | `ff6a861` | monorepo rule set in `test/` and `scripts/` (`must()` helper) |
| WP7b | `2310ece` | the remaining test folders |
| WP12 | `804a05c` | page-test coverage on Turbopack |
| WP3/4 | `84da064` | React Compiler in modules, pages and providers; two bugs fixed |
| flake | `152cc95` | FLAKE-8 guarded |
| WP6 | `fd3fdf2` | monorepo rule set in the rest of the app code; `next.config.mjs` |
| WP8 | `062420f` | strict Biome lint over the whole repo |
| WP9 | `acd506b` | fallow at 0 issues; dead code removed |
| WP10 | `d939e3d` | Biome format over the repo (formatting only; in `.git-blame-ignore-revs`) |
| WP10 | `8b11ddb` | Biome format replaces Prettier; pre-commit hook added (not turned on) |
| WP11 | monorepo `a0295a43` | the monorepo's frontend deploy runs `npm run build`; branch `chore/frontend-deploy-npm-build` in the worktree `/tmp/cm-monorepo-deploy-npm-build`, **not pushed** |

Process slip: the reformat commit `d939e3d` was staged with `git add -u` instead of explicit paths. Every changed file in it belonged to the reformat (checked against the round's changed-file list; the tree had no foreign changes), but the rule was broken.

## 7. Dependency versions
| Package | Before | After |
|---|---|---|
| `@biomejs/biome` | 2.6.8 | 2.6.9 (the monorepo is still on 2.6.8) |
| `fallow` | – | 3.48.0 (the monorepo's version; 3.50.0 exists) |
| `prettier` | in devDependencies | removed |

The lockfile changed only in these packages and their platform packages. `npm ls`: `@biomejs/biome@2.6.9`, `fallow@3.48.0`, no prettier.

## 8. Rule decisions and contract
- No contract change: no GraphQL document changed.
- Code rules (`docs/architecture.md`): strict Biome lint with 0 warnings (D2), the React Compiler checks on app code at warn, the build option off (D3), Biome format replaces Prettier. The reasons for the `biome.json` overrides are in `docs/architecture.md`, because `biome.json` on 2.6.9 takes no comments.
- **Visible change on first paint** (same on server and client, no hydration mismatch): place meta and colours, the content page's institution types, the list filters' accordion and reset state, and the suggestion forms' term boxes now render with the page instead of one effect later. The server HTML of these pages is therefore more complete than before.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: none.
- support, setup, fixtures or config: `test/support/must.ts` (new); map stand-ins without empty blocks and with `getElement`; `scripts/test/` coverage path and entry rules for Turbopack (WP12); `test/fixtures/world/manual/errors.mjs` kept with a fallow-ignore (see §12).
- selector or setup changes with unchanged assertions: WP7 a and b across `test/` (non-null assertions replaced by `must()` or a guard, unused imports, renamed shadowed names). No assertion changed.
- rewritten at behaviour level: none.
- owner-decided behaviour changes: none.
- new tests: event card date label, tour embed code select, refs of Button, IconButton and ActiveLink (WP1); debounces, resize, loading bars, pan gesture, map start, quick search (WP2); the derived values, the institution-type order and the event highlight (WP3/4); the coverage path rules (WP12); FLAKE-7 and FLAKE-8 guards.

To confirm by the owner: the `biome-ignore` comments below, especially the React Compiler ones.

### `biome-ignore` for the React Compiler (`nursery/useReactCompiler`)
Each one is an effect that sets state for a reason no handler sees, or a false positive of the nursery rule:
- `components/app/LoadingBar.tsx` and `LoadingBarLight.tsx`: a page still loading when the bar mounts shows the bar at once.
- `components/app/MainContent.tsx`: false positive; a context function taken for a state setter.
- `components/app/Map.tsx`: the notice is the answer to the map failing to start.
- `components/app/QuickSearchForm.tsx`: the search resets when the panel opens or closes.
- `components/app/UserTracking.tsx`: cookie state after mount, so the first render equals the server's.
- `components/forms/FieldAutocomplete.tsx` (two): false positives; the ref is read only inside the timer.
- `components/modules/locations.tsx` (`setCurrentMapView`): the map's view follows the form's cluster switch, which the fields and the address also set. **This one needs the owner's approval** as an app exception (D4).

The shared map in `MapContextProvider` needed no ignore: a module-level getter creates it at the same moment as before.

### `biome-ignore` for `useExhaustiveDependencies`
- "Kept from the ESLint rule, the effect runs once on mount": `LayoutLight`, `LoadingBar`, `LoadingBarLight`, `UserTracking`, `locations.tsx`, `tour.tsx`, `pages/index.tsx`.
- "The map shows its current view again on every route change" (the route is the trigger, not a value read): `event.tsx`, `location.tsx` (two, one for the highlight), `locationEmbedCodeSelect.tsx`, `page.tsx`, `suggest-event.tsx`, `suggest-location.tsx`, `tours.tsx`, `toursEmbedCode.tsx`, `tour.tsx`, `tourIntroduction.tsx`, `tourStop.tsx`.
- Values read with `getValues`, so the effect runs when any of them changes: `events.tsx`, `locations.tsx`.
- Others: `MainContent.tsx` (two: the effect event reads the route; a new route registers again), `locations.tsx` (the map's view asks for the filtered places again), `TrimmedTextWithBottomEdge.tsx` (the listener is added once), `pages/index.tsx` (the map pans again on a breakpoint change).

### Other ignores and file exceptions
- `noImgElement`: `Footer.tsx` (fixed logo), `accessibilityInformation.tsx`.
- `noControlCharactersInRegex`: `pages/api/preview.ts`, `utils/ics.ts`, `utils/sanitizeHtml.ts`, `scripts/test/check-bugs.mjs`, `test/app-shell/html-safety-helpers.ts`.
- `noNamespace`: `services/apolloClient.ts` (Apollo's type extension point).
- `useComponentExportOnlyModules`: `pages/_app.tsx` (the default export is the translation wrapper).
- `noEmptyPattern`: `test/browser/fixtures/index.ts` (Playwright fixtures).
- File exceptions in `biome.json`: `pages/**` may export `getStaticProps`/`getStaticPaths`; `next-i18next.config.js` stays CommonJS; `components/ui/SafeHtml.tsx` is the one place with `dangerouslySetInnerHTML`.

## 10. Deploy notes for the owner
- `npm ci`: the lockfile changed (Biome, fallow, prettier removed).
- `next.config.js` is now `next.config.mjs` (same config object, checked key by key). A deploy script that names the file must follow.
- The monorepo's frontend deploy: push `chore/frontend-deploy-npm-build` (`a0295a43`) and merge it into the monorepo's `staging`.
- The pre-commit hook (`.githooks/pre-commit`, `biome check --staged`) is not active. Turn it on with `npm run prepare` (or `npm install`) when the other sessions are ready for it (D14).

## 11. Flakes and noise
- FLAKE-7 and FLAKE-8, guarded (§5).
- The real-tile map specs (real style, labels, spiderfy legs) fail under machine load; they pass alone and in the final gate. The baseline's 10 failures were of this kind (D12).
- `build-output.spec` fails on the coverage build only (`.next-e2ecov`, client-only build), not in the gate.

## 12. Open points for the owner
### Q1 The `setCurrentMapView` effect in `locations.tsx`
- **Context:** the place list's effect sets the map view from the form's cluster switch; the fields and the address set it too, so no single handler can do it. It carries a `biome-ignore` for the React Compiler rule.
- **Options:** (a) approve it as an app exception; (b) a later round moves every writer of the cluster switch into handlers.
- **Recommendation:** (a).

### Q2 `test/fixtures/world/manual/errors.mjs`
- **Context:** fallow reports the mock's error-answer vocabulary as unused; it is kept with a fallow-ignore because tests name the entries by string.
- **Options:** (a) keep it; (b) delete the unused entries.
- **Recommendation:** (a).

### Q3 The reformat and other open branches
- **Context:** `d939e3d` reformats about 500 files. Every other open branch from `staging` will conflict.
- **Options:** (a) merge this branch first and reformat the others with `npm run format` before they rebase; (b) hold this branch until they merge.
- **Recommendation:** (a); `.git-blame-ignore-revs` keeps `git blame` readable (`git config blame.ignoreRevsFile .git-blame-ignore-revs`).

## 13. Leads for the next round
- Bring the monorepo to Biome 2.6.9 and both repos to fallow 3.50.
- Turn the React Compiler on in the build (`reactCompiler` in `next.config.mjs`) once the remaining ignores are approved.
- Cluster switch in `locations.tsx` (Q1).

## 14. Not verified for this handover
- All checks of runbook §4 step 7 ran on `8b11ddb`, the last commit. Nothing was committed after them except this handover.
- No manual check in a browser. Pages to look at: the drawer and touch gestures on a phone; the quick search (typing, submit, panel open/close); the event and place lists' filters (accordion, reset, cluster switch); the tour pages and the embedded tour; the first paint of a place page and a content page.
