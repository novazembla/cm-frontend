# Handover: round `cluster-zoom`

Range: `f80d98b` (approved plan) to the handover's last commit, branch `fix/cluster-zoom`.
Kind: fix batch (map behaviour, FE-906, FE-909, and the backlog item "values from the API through safe sinks"). Plan and decisions: `planning/cluster-zoom/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/cluster-zoom`.

## 1. Result in one table
| | Baseline (before the round, `0bbe1a6`) | Now (the follow-up commit after the handover, the tree of the last gate) |
|---|---|---|
| Normal tests passed | 2022 | 2086 |
| `[BUG]` tests failing by assertion | 22 | 7 |
| Regressions | – | 0 (baseline: 1, FLAKE-6, passed alone) |
| `check-bugs --final` | – | ok, 0 errors, 0 warnings |
| `typecheck`, `lint` | clean, 34 warnings | clean, 34 warnings |
| `npm run test:build` | not run (fix round) | not run (fix round) |

Count check:
- `[BUG]`: 22 − 15 turned normal (FE-906 9, as M8-1 runs on three bands; FE-912 1; FE-909 1; FE-5501 1; FE-5502 2; FE-5503 1) + 0 new = 7. The 7 open: FE-2911 (2), FE-512, FE-513, FE-5201, FE-5601 (2).
- passed: 2022 + 15 turned normal + 1 (FLAKE-6, a jsdom test failing at the baseline) + 34 new page-test runs + 14 new jsdom tests net = 2086.
- per layer (passed + `[BUG]` + other): page tests main 420 + 12 = 432 → 464 + 2 = 466, +34 = ZC/AO/EG 28 runs + M8-10 and M8-11 on three bands each; no page test deleted (every title missing from the baseline's list is a rename that dropped `[BUG] FE-9xx` or M6-9's new title). jsdom 1525 + 10 + 1 = 1536 → 1545 + 5 = 1550, +14 net (new map-services, sanitiser and geometry cases). Dev pass 77 → 77.

Commits after the last full run, and what was re-run for them: none. The last gate (`verify:step`, `RESULT: OK`), `check-bugs --final`, `security-view --check` and a full `test:visual` (all shots equal to the approved baselines) ran on the tree of the follow-up commit; the earlier commits' baselines are the owner-approved shots, copied byte for byte.

## 2. Security
### Closed
- SEC-5501 (FE-5501): an editor's or a published suggestion's rich text can no longer run script, handlers, frames or objects, or carry `javascript:`/`data:` links, in a visitor's browser. Every API HTML goes through `SafeHtml`.
- SEC-5502 (FE-5502): the same for an event's free-text address, directions and organiser, and the event list card's address.
- SEC-5503 (FE-5503): a term's name and colour from the settings can no longer break out of the institution-type list on a content page.
### Open
Unchanged by the round; see `docs/known-security-issues.md` (generated).

## 3. Closed IDs and patterns
| ID | Step | How |
|---|---|---|
| FE-912 | WP2 | a group that never splits opens its legs on a click below 18 |
| FE-906 | WP5 | the fit eases to its camera, with a left padding that covers the drawer; no padding stays on the map |
| FE-909 | WP5b | the filtered ids are sent again after `setView`; the test worlds answer `locationIds` with their own points |
| FE-5501, FE-5502, FE-5503, pattern `api-html-unsanitised` | WP6 | `SafeHtml` / `SafeHtmlMultiLang`, in-house sanitiser, lint ban on other `dangerouslySetInnerHTML` |

## 4. Bugs found and fixed in steps
- The fit after a filter left places under the drawer from 992 px on (the left padding was 160/400 px against a drawer of two thirds of the width/725 px). Found by M8-1, which stayed red after the first fix; fixed in `CultureMap.getBoundsPadding`.
- An unfiltered `/karte` was fitted to every place (about zoom 11) instead of the first view (zoom 13, Q13): the reduced-visibility clause made every load count as a filter. Fixed in `locations.tsx` (fit only for a filter of the visitor); pinned by M8-10. The broken fit on `staging` had hidden it (it floored at 13), so M8-10 passes on `staging` on desktop and mobile.
- These two fixes were made by the orchestrator after the map package's review and reviewed afterwards by a fresh reviewer (sign-off, no blocker). Its should-fix items are done in the follow-up commit: the first view from 992 px to 1919 px now sits in the part the drawer leaves free (it took its offset from the old fit padding, which put it under the drawer at 992–1199 px; note in D12; the approved `karte`/`map-en` shots show it); and a cold filtered link that matches no place no longer holds back the first view (`CultureMap.fitToCurrentViewBounds` releases its flag when there is nothing to fit), pinned by M8-11.
- The owner's trial found a lag of about 2 s before the groups open at 18 (fixed: opening is driven by the map's render), and FE-909 on a cold filtered link (taken into the round, D14).

## 5. New IDs
None. FLAKE-6 (ics dialog guard) updated: seen 3 times, open.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| Plan | `f80d98b` | approved plan and decisions D1–D13 |
| WP2+WP4+WP5+WP5b (D15) | `9760096` | map package, its tests and rule text, 60 approved baselines |
| WP6 | `2c3286d` | safe sinks for API values, rule and code rule, security view |
| – | `6cc42c0` | backlog: missing style images on the map |
| Handover | `210e067` | handover |
| Late review | `f13c103` | a filter with no place keeps the first view (M8-11), comments, D12 note, handover counts |
| Close | the tagged commit | lessons into the orchestrator file, follow-ups into `planning/backlog/leads.md` |

## 7. Dependency versions
None changed (no change to `package.json` or the lockfile).

## 8. Rule decisions and contract
- Map (`docs/rules/site.md`, map section): hard stop at 18; click rules; groups open by themselves at 18 (bubble #333) and close below; leg click closes and marks its group; the view after a filter, a reset leaves the view (D2–D8, D12, D16).
- "Values from the API are drawn safely" replaces "HTML from the API is made safe before it is drawn": kept are paragraphs, line breaks, bold, italics, lists, block quotes, headings h2–h6 and safe links (site pages, http, https, mailto, tel); `h1` is unwrapped; absolute http(s) links open in a new tab (D17, D18). The code rule is in `docs/architecture.md`.
- Contract: no GraphQL document changed. Nothing for the monorepo.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: `test/browser/map/markers.spec.ts` (FE-912), `test/browser/map/filters.spec.ts` (M8-1), `test/browser/map/gestures.spec.ts` (M6-8), `test/browser/embed/embedded-map.spec.ts`, `test/browser/embed/embed-code.spec.ts` (FE-906), `test/map/filter-map-order.test.tsx` (FE-909), the three `api-html-safety.test.tsx` files (FE-5501–5503).
- support, setup, fixtures or config: `test/browser/map/helpers.ts` (`REST_ZOOM` 18, `spiderfy()` waits for the legs that open by themselves, new helpers), `test/mock-api/scenarios/smoke.mjs` (`locationsIds` answer), M5-1 one setup line, PA-5 `REST_ZOOM`.
- selector or setup changes with unchanged assertions: `test/events/api-html-safety.test.tsx` (the list-card check scoped to the address box: the card's own icon was flagged); `test/app-shell/multilang-*.test.tsx` (rename).
- rewritten at behaviour level: `test/map/map-services.test.ts` (per-group spiderfiers), `test/app-shell/multilang-html.test.tsx` (external link: new-tab target instead of `window.open`; mailto/tel without target).
- owner-decided behaviour changes: M6-9 rests at 18 (D2); the FE-912 test (D9); `test/app-shell/culture-map-geometry.test.ts` padding (D12, FE-906); `test/events/sanitize-html.test.ts` (rule widened, D17, D18).
- new tests: M8-11 in `filters.spec.ts` (a cold filtered link with no place keeps the first view; red without the fix by reasoning, on the wide bands), `test/browser/map/zoom-cap.spec.ts` (ZC-1..4), `test/browser/map/spiderfy-auto.spec.ts` (AO-1..10, AO-4b, AO-6b, AO-6c), `test/browser/embed/embed-groups.spec.ts` (EG-1), M8-10 in `filters.spec.ts`, sanitiser unit tests. All except M8-10 proven red on `staging` (AO and EG at "legs open by themselves", the behaviour under test).

To confirm by the owner: the external-link test now checks the mechanism of the new tab (target) rather than a `window.open` call; D17 (§12).

## 10. Deploy notes for the owner
- No `npm ci` needed, no new environment variable, no deploy together with the API.

## 11. Flakes and noise
- FLAKE-6 at the baseline (passed alone); not seen in the final gate.
- Workers once ran jsdom and page tests at the same time; the overlapped runs were discarded and every band re-run alone.
- Lessons for the orchestrator file at close: (1) one test command at a time on the machine, no jsdom run beside a page-test run, written into every brief; (2) `Agent` with `isolation: "worktree"` bases the worktree on `main`, not `staging`: create worktrees by hand from `staging` and name them in the brief; (3) the production build of the page tests type-checks the jsdom tests too, so a red proof on `staging` swaps in `staging`'s copy of a jsdom test that calls code `staging` lacks.

## 12. Open points for the owner
### D17 Links and headings in rich text from the API (rule text committed; the owner accepted the handover without a separate answer)
- **Context:** the backlog's rule named http, https, mailto and tel links and "headings". Taken in the step: links to the site's own pages (`/…`, not `//`) stay links and go through the router; absolute http(s) links get a new-tab target (`rel="noopener noreferrer nofollow"`); mailto and tel get no target; `h2`–`h6` are kept and an editor's `h1` is unwrapped to its text. Committed in `docs/rules/site.md` and `utils/sanitizeHtml.ts`.
- **Options:** (a) confirm as committed; (b) change a part (name it): e.g. keep `h1`, or no new-tab target for links to the site's own host.
- **Recommendation:** (a).
### Backlog: missing style images (`planning/backlog/map-missing-style-images.md`)
- **Options:** placeholder empty or a dot; the names reported only in the dev console, or also checked in the page tests.
- The map repo's own entry (`../map/planning/backlog/map-style-icons.md`) is uncommitted there.
### `planning/backlog/tooling.md`
- Changed in the working tree by someone outside this round (17:35); not committed by the round.

## 13. Leads for the next round
- `SafeHtmlMultiLang` repeats the hook's missing-translation condition; move it into `hooks/useAppTranslations.ts` (return the notice apart).
- The sanitiser drops a void `<embed>`/`<frame>` with everything after it (old behaviour, now on every description); unit-test or fix.
- Absolute links to the site's own host get `target=_blank`; the click handler routes them in the page, but before hydration and for crawlers they open a new tab.
- FE-2911 (popups past the right edge on a phone) is still open; the spiral spiderfy on mobile runs past the left edge in its shot (approved as is).

## 14. Not verified for this handover
- `npm run test:build` (a build against the seed's real texts) was not run: not required in a fix round. It would render lists and block quotes from real data.
- The HTML cleaning has no screenshot: the shot fixtures hold no list, block quote or heading. Look at a location or content page with a block quote or list in a browser.
- Pages to look at in a browser: `/karte` at 18 with several groups, a leg click on `/karte` and `/en/map`, a filtered `/karte` on a screen 1000–1300 px wide, a filter reset.
