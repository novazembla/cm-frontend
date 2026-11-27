# Handover: round `deps`

Range: `1d7b0d3` (plan update) to `8d05abe` (WP3) plus this handover, branch `chore/upgrade`.
Kind: upgrade. Plan and decisions: `planning/deps/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/deps`.

The round ran overnight (2026-11-26/27) without the owner, under D9: every judgement call kept today's behaviour or was skipped, and each one is listed in §12 for the owner.

## 1. Result in one table
| | Baseline `deps-wp0b` (3e3cc06) | Now (`8d05abe`, run `deps-wp3b`) |
|---|---|---|
| Normal tests passed | 1279 | 1410 |
| `[BUG]` tests failing by assertion | 149 | 152 |
| Regressions | – | 0 |
| `check-bugs --final` | 0 errors | 0 errors, 107 entries proven; `security-view --check` up to date |
| `typecheck`, `lint` | 0 / 0 errors, 32 warnings | 0 / 0 errors, 32 warnings |
| `npm run test:build` | OK | OK |

After WP2 (`d90261e`, run `deps-wp2f`): 1402 passed, 155 `[BUG]`, 0 regressions; `test:visual` 128/128 (`deps-wp2e`), `test:build` OK.

Count check (whole round):
- `[BUG]`: 149 − 7 turned normal (FE-908 ×1, FE-1004 ×1, FE-1312 ×1, FE-1314 ×1, FE-2910 ×3) + 10 new (FE-2901 ×1, FE-2902 ×2, FE-2903 ×2, FE-2910 ×3, FE-2911 ×2) = 152.
- passed: 1279 + 7 turned normal + 124 new normal tests (WP1 117, WP2 review 2, WP3 5) = 1410.

Commits after the last full run: none (`deps-wp3b` ran on the tree committed as `8d05abe`); `test:build` re-run on `8d05abe`.

## 2. Security
### Closed
None.
### Open
Unchanged by the round; see `docs/known-security-issues.md` (generated).

## 3. Closed IDs and patterns
| ID | Step | How |
|---|---|---|
| FE-908 | WP2 piece 3 | react-i18next 18: the map's translation helper follows the language switch; M9-1 green 6/6 repeats |
| FE-1004 | WP2 piece 4 | D5: an event list answered with GraphQL errors shows the error text |
| FE-1312 | WP2 piece 4 | D5: same for the location list |
| FE-1314 | WP2 piece 4 | D5: same for the quick search |
| pattern `graphql-errors-ignored` | WP2 piece 4 | its last entries closed |
| FE-2910 | WP3 | D3: without WebGL2 a notice stands in the map area and the page works; variants NW-3…7 (notice de/en, en tour, embed, detail page) |

## 4. Bugs found and fixed in steps
None. The WP2 review found two places where D5 changed behaviour beyond its text (the image status poll stopped on a GraphQL error, the embed builder's autocomplete opened on one); both were restored to today's behaviour with new red-first tests (`d90261e`).

## 5. New IDs
- FE-2901 (suggestions): a post code with a leading zero loses the zero (`01067` is sent as `1067`).
- FE-2902 (cross-cutting): the date picker's day buttons are named without the month ("Tag auswählen 2030 (Tag: 30)").
- FE-2903 (map): the location list says "0 Ort gefunden" for no result (twin of FE-1002 on the event list, pattern `count-zero-singular`).
- FE-2910 (map): without WebGL the map pages crashed with "Application error". Closed in WP3.
- FE-2911 (map): on a phone, popups near the right edge (spiderfy legs and pins) run past the map; the link arrow is cut off. Pattern `popup-touch-offset-fixed`.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| plan | 1d7b0d3, 31321a7 | TypeScript 7 as the target (D7), overnight rules (D9), D6 clarified |
| WP0 | 5391554 | round opened, scopes and ID blocks 29–31 |
| WP1 | ed0833e | tests first (Apollo, forms, i18n, map on maplibre 2); 12 spiderfy baselines |
| WP2 piece 1 | 2c3dc43 | TypeScript 7, vite 8, vitest, `@types/node` 24, minors, unused packages removed |
| WP2 piece 2 | 09a8a93 | react-hook-form, resolvers 7, yup 1 |
| WP2 piece 3 | 4994e41 | next-i18next 16, react-i18next 18, i18next 27, i18next-cli; closes FE-908 |
| WP2 piece 4 | d73d614 | Apollo Client 4, graphql 17, rxjs; closes FE-1004, FE-1312, FE-1314 |
| WP2 review | d90261e | image poll and embed autocomplete as before; explicit config import |
| WP3 | 8d05abe | maplibre-gl 6, spiderfier removed, notice without WebGL2 (D2, D3); closes FE-2910 |

## 7. Dependency versions
| Package | Before | After |
|---|---|---|
| `@apollo/client` | 3.13.9 | 4.3.8 |
| `graphql` | 16.11.0 (transitive) | 17.1.0 (direct) |
| `rxjs` | 7.8.2 (transitive) | 7.8.2 (direct) |
| `react-hook-form` | 7.65.0 | 7.92.0 |
| `@hookform/resolvers` | 2.8.8 | 7.0.9 |
| `yup` | 0.32.11 | 1.7.1 |
| `next-i18next` | 14.0.3 | 16.5.2 |
| `react-i18next` | 13.5.0 | 18.0.3 |
| `i18next` | 23.16.8 (transitive) | 27.2.2 (direct, the version `i18next-cli` pins) |
| `i18next-cli` | 1.24.20 | 1.95.3 |
| `typescript` | 5.9.3 | 7.0.2 |
| `vite` / `vitest` / `@vitest/coverage-v8` | 6.4.6 / 5.1.1 / 5.1.1 | 8.4.0 / 5.1.2 / 5.1.2 |
| `esbuild` | 0.25.12 (transitive) | 0.28.2 (direct) |
| `@types/node` (+ `overrides`) | 20.8.4 | 24.19.4 |
| `monocart-coverage-reports` | 3.2.1 | 3.3.0 |
| `prettier` | 2.5.1 | 3.10.1 (nothing runs it; no file reformatted) |
| `axios`, `js-cookie`, `lodash`, `react-spinners` | 1.12.2, 3.0.1, 4.17.21, 0.17.0 | 1.21.1, 3.0.8, 4.18.1, 0.17.1 |
| `react-icons` | 5.3.0 | **5.3.0, held** (5.7.0 redraws the X share icon, §12) |
| `@types/js-cookie`, `@types/lodash` | 3.0.1, 4.14.178 | 3.0.6, 4.17.27 |
| removed | `@svgr/webpack`, `nth-check`, `patch-package`, `@babel/plugin-syntax-import-assertions`, `@types/detect-it` | – |
| `maplibre-gl` | 2.1.9 | 6.19.0 |
| `maplibregl-spiderfier` | 1.0.11 | removed (with the dead `components/app/MapCustomSpiderify.ts`) |

## 8. Rule decisions and contract
- **D5 (visible):** lists and the quick search show the error text when the API answers with GraphQL errors (closes FE-1004, FE-1312, FE-1314). Elsewhere a GraphQL error answer behaves as before.
- **Build-time reads** (`client.query` in `getStaticProps`): network and server errors still reject, so a failing API keeps the old page; GraphQL errors resolve with the data that came back (Apollo 3's split, kept by a client subclass).
- **Forms:** the email check keeps the verdicts of yup 0.32 (yup 1 would accept a leading dot, `a..b` and a missing top-level domain, and refuse umlauts in the local part). URL verdicts did not change.
- **Request headers:** unchanged, `Accept: */*` included (pinned on the wire).
- **Contract:** no GraphQL document changed. The documents recorded from the trees before and after the Apollo piece are identical. For the monorepo (not this repo):
  - its committed fixture `packages/api/test/fixtures/frontend/documents.json` differs from both trees only by graphql 17's printing (no trailing newline, `{ id: "asc" }`); it needs re-recording since the monorepo moved to graphql 17;
  - `scripts/test/record-frontend-documents.mjs` walks build folders other than `.next` (`.next-e2e`, `.next-testbuild`, …) and fails on a minified chunk; its skip list should cover `.next*`;
  - it also fails on `test/pages/previewMatrix.ts` ("Bearer" without a `.query({…})` block), already before this round.
- **D2, D3 (rules, `docs/rules/site.md` › Browsers):** the browser floor is WebGL2 and ES2022; without WebGL2 the map is not drawn, a notice stands in the map area ("Die Karte kann in diesem Browser nicht angezeigt werden." / "The map can't be shown in this browser."), and the page works.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: `test/browser/map/markers.spec.ts` (FE-908 M9-1), `test/events/event-list.test.tsx` (FE-1004), `test/map/list-errors.test.tsx` (FE-1312, FE-1314), `test/browser/map/no-webgl.spec.ts` (FE-2910 NW-2)
- support, setup, fixtures or config:
  - `test/browser/map/helpers.ts` (WP1: `spiderfy()` and leg helpers moved from `markers.spec.ts`; `bandOf`/`isTouch` local for the visual projects);
  - `test/support/renderApp.tsx` (next-i18next/pages import; `initAsync: false`, because next-i18next 16 starts i18next on a timer in jsdom and fake-timer tests hung);
  - `test/map/map-services.test.ts` (`initImmediate` → `initAsync`);
  - `test/fixtures/world/recorded/locations__embedSearch.json` (`documentSha` only: graphql 17 prints `{ id: "asc" }`; formatting, D6);
  - `test/mock-api/scenarios/smoke.mjs` (point `title`/`slug` as objects, the maplibre 6 wire form);
  - `test/support/coverage-include.mjs` (the deleted spiderfy file's line removed);
  - five specs: `vi.mock("maplibre-gl")` factories with named exports and `setWorkerUrl` (`test/map/map-services.test.ts`, `test/app-shell/map-test-hook.test.ts`, `test/app-shell/map-context-missing-settings.test.tsx`, `test/app-shell/culture-map-geometry.test.ts`, `test/embed/map-point-navigate.test.ts`).
- selector or setup changes with unchanged assertions:
  - `test/browser/map/markers.spec.ts` (imports the moved helpers);
  - 12 specs: `vi.mock("@apollo/client")` → `@apollo/client/react` (11 under `test/suggestions/`, plus `test/app-shell/i18n-texts.test.tsx`);
  - `test/suggestions/form-controls.test.tsx`: three error-text checks wrapped in `waitFor` (Chakra links `aria-describedby` one effect after `aria-invalid`; timing under the new libraries; expected values unchanged).
- rewritten at behaviour level: none.
- owner-decided behaviour changes: D5 (lists and quick search show the error text).
- new tests: WP1's eight jsdom files and five page-test files, the spiderfy visual spec and its 12 baselines; two tests in `d90261e` (`image-status-poll`, `place-search-keys`); NW-3…7 in `test/browser/map/no-webgl.spec.ts`.

To confirm by the owner: the 12 spiderfy baselines (provisional, D9); the `form-controls` `waitFor` change; the 15 map screenshots that differ under maplibre 6 (Q4).

## 10. Deploy notes for the owner
- `npm ci`: the lockfile changed a lot (TypeScript 7 native binaries, vite 8 with rolldown, i18next-cli's new dependencies).
- npm warns that the install scripts of `esbuild` and `maplibre-gl` are not allowed (install-scripts policy); `esbuild` works without its script; `maplibre-gl` 6 needs none (its worker loads from the package through `setWorkerUrl`).
- Node ≥ 22 is required by react-i18next 18 and i18next 27 (the repo already requires Node 24).

## 11. Flakes and noise
- None seen in the gates.
- Noise: React's "key prop spread into JSX" warning from `FieldInput` (FE-806) in every page-test log; Biome's 32 warnings.
- New in WP3: maplibre 6 warns in the browser console, about a hundred times per run: `The maxzoom value "20" is expected to be greater than the clusterMaxZoom value "20"` (`services/MapViewClustered.ts`), see Q6.

## 12. Open points for the owner
### Q1 Spiderfy baselines (WP1)
- **Context:** 12 new screenshots (circle, spiral, popup; with and without canvas; desktop and mobile) were committed under D9 without your review. WP3 is measured against them.
- **Options:** (a) approve; (b) reject: re-shoot on maplibre 2 (`git checkout ed0833e`), then rerun WP3's comparison.
- **Recommendation:** (a); the orchestrator looked at each shot.
### Q2 react-icons 5.7
- **Context:** 5.7.0 redraws the X (Twitter) share icon by a few pixels on 12 detail-page shots; held at 5.3.0 to keep WP2 free of visible change.
- **Options:** (a) take 5.7.0 and update the 12 baselines; (b) keep 5.3.0.
- **Recommendation:** (a), in a small follow-up after you look at the icon.
### Q3 yup's email check
- **Context:** the app keeps yup 0.32's email pattern (one override next to `setLocale`). yup 1's own pattern accepts `.a@b.de`, `a..b@b.de`, `a.@b.de`, `a@b` and refuses `ä@b.de`, `a@b_c.de`.
- **Options:** (a) keep the old pattern; (b) switch to yup 1's (a behaviour change: the WP1 pins change).
- **Recommendation:** (a) until the API's own validation is compared.
### Q4 Map screenshots under maplibre 6
- **Context:** `test:visual` shows 15 differing shots, all pins and clusters (edge anti-aliasing of the new renderer): the spiderfy `circle` and `popup` shots with canvas (desktop, mobile), the location page (de, en), the event list (de, en) and the suggestion forms (map beside the form). No canvas-free shot and nothing outside the map area differs. Baselines were **not** updated (D9). The review page was built right after the run; re-run `npm run test:visual` then `npm run visual:review` to see it again.
- **Options:** (a) approve and update the 15 baselines (`npm run test:visual -- --update-snapshots` on the affected specs); (b) look into a specific shot first.
- **Recommendation:** (a).
### Q5 Text and place of the notice without WebGL2 (D3)
- **Context:** "Die Karte kann in diesem Browser nicht angezeigt werden." / "The map can't be shown in this browser." (key `map.unavailable`), in a small blurred box at the bottom centre of the map area, `role="status"`.
- **Options:** (a) keep; (b) other text or place.
- **Recommendation:** (a).
### Q6 Cluster zoom (`clusterMaxZoom`)
- **Context:** the cluster source uses `clusterMaxZoom` = `maxzoom` = the map's max zoom (20). maplibre 6 warns that `maxzoom` should be greater. Kept as it is (D9).
- **Options:** (a) keep and accept the warning; (b) `clusterMaxZoom` = max zoom − 1: pins un-cluster one zoom level earlier (a visible change; FE tests on spiderfy at zoom 19/20 must be checked).
- **Recommendation:** (b) in a small follow-up, with a look at the same-address spiderfy.
### Q7 TypeScript 7 and Biome
- **Context:** TypeScript 7.0.2 is in (D7); Next runs it as a CLI. `npm outdated` lists only deliberate pins: `@types/node` 26 (runtime is 24), `i18next` 27.2.9 (`i18next-cli` pins 27.2.2), `react-icons` 5.7.0 (Q2), and `@biomejs/biome` 2.6.9 (next-16's pin, a patch).
- **Options:** none needed; for information.

## 13. Leads for the next round
- The monorepo's contract script and fixture (§8).
- `services/apolloClient.ts`: the `CultureMapApolloClient` subclass and its casts could go if the pages checked `result.error` themselves (24 files).
- FE-1313 (the quick search's GraphQL-error variant) is still open.
- The FE-1312/FE-1314 closures added no route-twin variant test (the fix is in shared code).

## 14. Not verified for this handover
- A non-2xx API answer whose body holds both `data` and `errors` used to resolve; Apollo 4 makes it reject (`ServerError`), so a build keeps the old page. Only matters if the API answers that way.
- Pages to look at in a browser (`next start` of a build), all on maplibre 6:
  - `/karte` and `/en/map`: pins, clusters, a cluster click (zoom in), the same-address spiderfy and its leg popups (desktop and phone);
  - a tour (`/tour/…`, `/en/tour/…`): numbers on the stops, the route;
  - an embed map (`/embed/…`) inside another site;
  - both suggestion forms (`/ort-vorschlagen`, `/veranstaltung-vorschlagen`): validation messages, an email with a leading dot (refused), the thank-you text;
  - a list with load-more (`/veranstaltungen`) and the quick search;
  - the language switch on the map (popups follow the language: FE-908);
  - a browser with WebGL switched off: the notice.
- `test:e2e` against the monorepo's staging (graphql 17) passed 23/23 on `a29c90e` (run `deps-e2e`), the same as next-16's result.
- Not run after the last commit: the full `test:visual` (only the two map specs ran on `deps-wp3b`; the full run `deps-wp3` was before the review fixes, which change no visible map state when WebGL works).

## 15. Lessons for the close (into `.claude/agents/orchestrator.md` §6)
- **Gate worktree under Next 16 (Turbopack):** a `node_modules` symlink fails with "Could not find the Next.js package". Clone it instead (`cp -Rc`, APFS copy-on-write, seconds), and re-clone after every install.
- **Shared branch:** never commit while another session runs a gate on the same branch. Its build-id test compares against HEAD.
- **`record-frontend-documents.mjs --check`** (monorepo) fails on build folders other than `.next` and on `test/pages/previewMatrix.ts`. Until it is fixed, run it on a copy without `.next*` and `test/`.
- **Splitting a dependency step into pieces** (one install, gate and commit per library group) let a blocked group be held without losing the others. It also made each red test easy to attribute.
- **Apollo 4 with `errorPolicy: "all"`:** network errors go into `error` as well, and `query` no longer rejects. Check every `client.query` caller.
