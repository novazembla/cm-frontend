# Handover: round `biome-recommended`

Range: `9a99bfa` to `30d3bdd`, branch `staging`.
Kind: upgrade (lint and type configuration, with the code fixes it requires; no contract change), plus WP2: fixes the owner asked for while reviewing the handover. Plan and decisions: `planning/biome-recommended/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained and cites nothing in `work/`. After the round closes, read it from the tag `round/biome-recommended`.

The owner answered Q1–Q6 (D1–D6) and approved the trimmed rule listing. This round ran in parallel with monorepo round `cm-monorepo-6c`, which made the same change there. The two sessions took turns on the shared test-rig lock.

## 1. Result in one table
| | Baseline (`9a99bfa`) | WP1 (`7a2cacd`) | WP2 (`30d3bdd`) |
|---|---|---|---|
| Normal tests passed | 2511 (jsdom 1876, page main 557, page dev 78) | 2515 (jsdom 1880, page main 557, page dev 78) | 2530 (jsdom 1895, page main 557, page dev 78) |
| `[BUG]` tests | 0 | 0 | 0 |
| Regressions | – | 0 | 0 |
| `check-bugs --final` | 0 errors, 0 warnings | 0 errors, 0 warnings | 0 errors, 0 warnings |
| `typecheck` | clean (without `noImplicitAny`) | clean with `noImplicitAny` | clean |
| `lint` | 0/0 under the old rules (about 1,440 findings under the target rules) | 0/0 under the new rules | 0/0 |
| `test:visual` | – | no differing shot | no differing shot |
| `npm run test:build` | not run (the only monorepo checkout was dirty) | `BUILD: OK` against a clean monorepo `staging` worktree at `057f1199` | not run (no build config or document change) |
| `security-view --check` | up to date | up to date | up to date |

Count check: 2511 + 4 new jsdom tests = 2515. The four new tests are:
- `test/app-shell/images.test.tsx`: 1 test;
- `test/map/tour-stops-bounds.test.ts`: 3 tests.

WP2: 1880 + 15 new jsdom tests = 1895. The new tests are:
- `test/embed/absolute-address.test.tsx`: 10 tests;
- `test/server-routes/preview-secret.test.ts`: 5 tests.

No test was removed. The renames are the share-icon selectors, which changed from a link to a button (D4).

Each commit came after its full gate run. After the WP2 gate, one word was added to a rule text ("Messenger", `docs/rules/site.md`); the code did not change. Before the gate, the monorepo's `record-frontend-documents --check` reported "15 documents match the fixture" on the gate tree.

## 2. Security
None recorded. WP2 closed one hole before it was recorded: the preview link without a secret (§4 item 4). `.env.example` held a concrete `PREVIEW_SECRET`, and the README told people to rename the file. The example now holds a placeholder. **Any environment that still uses the old example value should change it, in the API too.**

## 3. Closed IDs and patterns
None.

## 4. Bugs found and fixed in the step
1. **The MapTour out-of-bounds warning named no stop.** It logged an empty id instead of the tour stop that lies outside the map's bounds. The fix includes a red-first test.
2. **Images rendered a fragment without a key**, and it threw on `null` or `undefined` images. Now each item has a key, and a missing list renders nothing. The fix includes a red-first test.

3. **WP2, reported by the owner: shared addresses were relative.** "Copy link" copied `/en/location/blo-studios/`. The share links, the iframe address of the three embed codes and the calendar links were built on `NEXT_PUBLIC_URL`, so they were relative when it was empty. A new helper, `utils/absoluteUrl.ts`, puts the browser's origin in front of a path, and passes an absolute address on exactly as written. The share row and the embed codes render the given text on the server and in the first client render, then fill in the origin after mount, so hydration still matches. It is proven by red-first tests, in `test/embed/absolute-address.test.tsx`.
4. **WP2, found by the orchestrator, fixed on the owner's request: the preview link opened without a secret** when `PREVIEW_SECRET` was unset or empty, because both sides were `undefined`. `pages/api/preview.ts` now refuses an unset or empty secret, a missing one and one that is not a single string, and compares in constant time. The two holes were proven red first, in `test/server-routes/preview-secret.test.ts`. Impact: preview mode only forwards the token, and the API still checks it.

A third suspected bug in WP1 was withdrawn: a map-registry dashed layer that was not live at the baseline. Its regression tests stayed, and they are green on both the old and the new code.

## 5. New IDs
None.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | `9a99bfa` | plan and decisions |
| WP1 | `7a2cacd` | Biome recommended plus the project rules, promise rules and bug guards; `noImplicitAny`; hand-written API types, props types and JSON readers; D4 share button; D5 iframe titles; the two fixes above |
| WP2 | `30d3bdd` | absolute share and embed addresses; preview secret hardened; rule "Shared and embedded addresses are absolute"; `.env.example` and README environment and test sections |

## 7. Dependency versions
None changed. `types/api.ts` imports `GeoJSON` as a type only, from `@types/geojson`. That package is installed but not declared in `package.json`. `noUndeclaredDependencies` is not configured. If the transitive package ever drops it, declare it.

## 8. Configuration as it stands
- **Rules:**
  - Preset `recommended`, with the domains `react`, `next` and `test` at recommended.
  - Nursery `noFloatingPromises` and `noMisusedPromises` at error.
  - The bug guards `useThrowOnlyError`, `noUnusedExpressions`, `noLoopFunc` and `noExtendNative` at error, for every linted file.
  - The three React/Next rules that were tuned to warn (`noNextAsyncClientComponent`, `noBeforeInteractiveScriptOutsideDocument`, `noNestedComponentDefinitions`) are now at error (D2).
- **Listing:** `biome.json` lists only three kinds of rule:
  - rules outside the preset;
  - rules with options;
  - rules raised from `info`.

  Before the trim, the full listing and the trimmed one gave identical diagnostics on the unchanged tree.
- **Overrides, each with its reason** (also in `docs/architecture.md`):
  - `noComponentHookFactories` off for `test/**` (D3). Test harnesses build hooks inside factories on purpose.
  - `noThenProperty` off for the two `suggest-*.schema.ts`. Yup's conditional schema uses `then`.
  - `noConstructorReturn` off for the four Proxy-mock tests. Their mock classes return a Proxy.
  - `noImportantStyles` off for `test/browser/visual/*.css`. The visual masks must win over every page style.
  - `useDomNodeTextContent` off for these files:
    - `TrimmedTextWithBottomEdge.tsx`, which measures the rendered text;
    - its test, which mirrors that measurement;
    - `test/browser/map/helpers.ts` and `test/e2e/helpers.ts`, which use Playwright's `Locator.innerText()`, not the DOM property.
  - Kept from before: d.ts `noNamespace`, `test/**` `useComponentExportOnlyModules`, the `pages/**` allowExportNames, the React Compiler group, `next-i18next.config.js` `noCommonJs`, `SafeHtml.tsx` `noDangerouslySetInnerHtml`.
- **Line ignores added (3):**
  - `useReactCompiler` on `Date.now()` in the submit handlers of `suggest-event.tsx` and `suggest-location.tsx`. It runs in the handler, not during render.
  - `useThrowOnlyError` in `FormNavigationBlock`. It throws a string to cancel the route change, and a test expects that string.
- **TypeScript:** `noImplicitAny`.
  - The API types are written by hand in `types/api.ts`, and the props in `types/props.ts`.
  - The JSON fields are read through `utils/apiJson.ts` readers.
  - Production code may cast API data with `as` only after a guard.
  - The documents are typed with `TypedDocumentNode` annotations, and their text is unchanged.
  - Test support has exactly three `as unknown as` / `as never` casts: `fakeCultureMap`, `renderApp`'s `MyApp`, and `worldApollo`.

## 9. Behaviour changes and calls the orchestrator made
- **D4 and D5:**
  - The share copy control is a `chakra.button`, and the screenshots are unchanged.
  - The embed previews have the titles `locations.embed.previewTitle` and `tours.embed.previewTitle`, in DE and EN.
  - The rules are in `docs/rules/site.md`.
- **Upload settings:** the suggestion forms read `imageRequired`, `minFileSize`, `maxFileSize` and `sizes` from the frontend settings. The settings document never queried these fields, and the monorepo confirmed they were never in the API. The reads were dead and are now literals with the values they produced. This is not a bug and not a contract change.
- **Malformed data reads as empty instead of throwing:** values the contract excludes now read as empty, and real data keeps its order and values. Cases:
  - a `null` highlight;
  - `reducedVisibilityTermIds` missing;
  - the page term colour;
  - the `FieldAutocomplete` group;
  - a non-string `t()` result in `TextErrorMessage`.
- **`parseInt` radix 10 in `parseSettings`:** it differs from before only for hex-prefixed id strings, which the contract excludes.
- **Map clicks:** the cluster click and settle promises now end in `.catch`, so a rejection is silent instead of unhandled. A `for…of` loop replaced a `forEach`, and `MapPopup` uses `textContent`.
- **Preview reads:** `utils/previewRead.ts` holds only the typed token read. The `Bearer` header stays inline in the six preview `queryForBuild` calls, because the monorepo's document check scans for it there.
- **WP2, assertion change (for the owner's OK):** 19 existing tests asserted the relative address, so they pinned the bug. Only their expected values changed, from the path to `${site}/path` with `site = appConfig.baseUrl || window.location.origin`; their setup did not change. The files and the changed expectation lines are:
  - `test/embed/embed-code.test.tsx` (9);
  - `test/embed/search-creator.test.tsx` (6);
  - `test/embed/embed-code-english.test.tsx` (3);
  - `test/embed/copy-button.test.tsx` (2);
  - `test/embed/tour-creator-select.test.tsx` (2);
  - `test/embed/location-search.test.tsx` (2);
  - `test/locations/location-share.test.tsx` (2).
- **WP2, one more effect:** when `NEXT_PUBLIC_URL` is empty, the embed creator's preview iframe first renders the relative address and then the absolute one, so it loads twice. With `NEXT_PUBLIC_URL` set, nothing changes.
- **WP2, open on purpose:** the canonical links, the social media image and the logo link are written on the server and still need `NEXT_PUBLIC_URL`. Moving the preview link from GET to POST was raised. The owner will pick it up separately; it is a contract change with the monorepo's admin app.
- **Not done:** `ListWhere` was not widened. `locations.tsx` builds its `AND` clause as a local record.

## 10. For the monorepo
The monorepo keeps the four bug guards only in its server-package override (`packages/core/src`, `packages/api/src`, `apps/api/src`). The frontend applies them to every linted file. Both repos list only the rules they add to the preset.

## 11. Not verified
- Unhandled-rejection behaviour of the map clicks in a real browser beyond the page tests. The `.catch` makes a failure silent by design.
- `test:e2e` was not run, because it is not part of the gate. The only e2e change is a type change in `test/e2e/fixtures.ts`:
  - the `harness: void` fixture became `undefined`;
  - `use()` became `use(undefined)`.

  `tsc` covers this change. The runtime is the same.
- Whether the deployed environments set `NEXT_PUBLIC_URL`, and which `PREVIEW_SECRET` they use. The orchestrator may not read `.env*` files; the owner checks this.

## 12. Lessons for the process
- Workers need two explicit rules, or Claude Code asks the owner for permission:
  - Scratch stays in `work/`, and only the lock directories live in `/tmp`.
  - Commands stay plain: no zsh arrays, no `${(f)…}`, no `rm` in a compound command.

  They are now in `.claude/agents/worker.md`, and the orchestrator file has them as a trap.
- A helper that moves the `Bearer` header out of a `.query`/`queryForBuild` block fails the monorepo's document check. Run that check before the gate whenever the preview reads change. This is now in the orchestrator's traps.
- A fix can turn normal tests red because they assert the buggy value. Approve only the expected-value change, and list it for the owner. This is now in the orchestrator's traps.
