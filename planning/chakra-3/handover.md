# Handover: round `chakra-3`

Range: `8295246` to `77a6766` (plus this handover), branch `chore/upgrade`.
Kind: upgrade (Chakra UI 2 → 3.38). Plan and decisions: `planning/chakra-3/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/chakra-3`.

## 1. Result in one table
| | Baseline (before the round) | Now (`ed8a2e2`, gate run `chakra-3-wp10`) |
|---|---|---|
| Normal tests passed | 1114 (jsdom 787, page main 261, page dev 66) | 1229 (jsdom 877, page main 285, page dev 67) |
| `[BUG]` tests failing by assertion | 152 | 149 |
| Regressions | – | 0 |
| `check-bugs --final` | – | 107 entries, 107 proven, 0 errors, 0 warnings |
| `typecheck`, `lint` | clean | clean |
| `npm run test:build` | BUILD: OK | BUILD: OK (on `77a6766`, monorepo staging `782829d`) |
| `test:visual` (all bands) | 90 passed | 116 passed, 0 failed (on `77a6766`) |

Count check:
- `[BUG]`: 152 − 8 turned normal (closed IDs below) + 5 new (FE-2001 ×1, FE-2301 ×2, FE-2401 ×2) = 149;
- passed: 1114 + 8 turned normal + about 107 new normal tests − 0 deleted = 1229.

Commits after the last full run, and what was re-run for them: `77a6766` changes only `docs/known-bugs/embed.md` (FE-2001's **Proven by** title written in the form check-bugs matches; the gate's `RESULT: FAILED` came from that mismatch alone, with 0 regressions). Re-run: `check-bugs` default and `--final` on the gate's reports (0 errors), `security-view --check`. `test:visual` and `test:build` ran on `77a6766`.

## 2. Security
### Closed
None.
### Open
Unchanged by the round; see `docs/known-security-issues.md` (generated).

## 3. Closed IDs and patterns
| ID | Step | How |
|---|---|---|
| FE-404 | WP7 | the phone menu is Chakra's Drawer; one id per menu |
| FE-405 | WP7 | the consent banner removes its route-change listener on unmount |
| FE-607 | WP6 | a cloned date row keeps its wall-clock times across the change to summer time |
| FE-609 | WP6, D19 | dates of an event row follow the page language |
| FE-807 | D12 | a text missing in the page language falls back to a language that has it |
| FE-1201 | WP6 | picking another day moves begin and end to that day |
| FE-1203 | WP5 | the place search asks the API once per pause, not per keystroke |
| FE-1501 | WP5 | the result list lines up with its input |

## 4. Bugs found and fixed in steps
- FE-1601 the place search field has an accessible name (`6b22c9c`, red first, D9).
- FE-1610, FE-1611 phone menu and quick-search focus and naming (WP7, red first).
- The upload zone was a tab stop without role or name: now a button named by the field label and described by its prompt (WP9 piece 3, red first, D9); Space and Enter on it no longer scroll the page.
- WP8b, found by the owner: the drawer chevron stayed grey after a mouse click; the homepage content dropped to the bottom on a width change (red-first page tests in `test/browser/shell/drawer.spec.ts`).

## 5. New IDs
- FE-2001 the place search announces its result count in English on German pages (text comes from Chakra's Combobox).
- FE-2301 a perfectly horizontal right swipe leaves an open drawer open.
- FE-2401 two dropped files turn the upload zone red with no text.

All three are red by assertion.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | 8295246 | plan, decisions, baseline harness |
| WP1 | 3cf1007 | tests first on Chakra 2, new screenshot baselines |
| WP2 | 8494f95 | theme values as plain tokens |
| D9 | 06dcd88, 6b22c9c | small bugs fixed by the finder; FE-1601 |
| WP3 | 7dc8fae | changes that work on Chakra 2 and 3 |
| WP4 | 2cf8b22 | Chakra UI 3.38, system built from the Chakra 2 values |
| D12 | 7aadffa | language fallback for texts |
| tooling | e2e2faa | visual review page: one comment per shot and band |
| D16 | ef45296 | 13 owner-approved baselines |
| WP5 | dc2b506 | place search on Chakra's Combobox |
| WP6 | 535757c | calendar and date picker on Chakra's DatePicker |
| D19 | ff6a226 | English numeric dates DD/MM/YYYY |
| WP7 | 35f015e | phone menu and quick search on Drawer, consent banner as region |
| WP8 | 3344795 | the drawer without framer-motion |
| WP8b | 0f26cd1, 9192b67 | chevron and resize fixes; approved baselines |
| WP9 | c2c15ce, 74cb613, ed8a2e2 | loading bar, global styles (no Sass), uploader (no react-dropzone) |
| WP10 | 77a6766 | FE-2001 Proven-by title |

## 7. Dependency versions
| Package | Before | After |
|---|---|---|
| @chakra-ui/react | 2.10.9 | 3.38.0 |
| @emotion/react | indirect | 11.14.0 (direct) |
| @chakra-ui/icons | 1.1.7 | removed |
| framer-motion | 6.5.1 | removed |
| @floating-ui/react | 0.26.2 | removed |
| @h6s/calendar | 2.0.2 | removed |
| date-fns | present | removed |
| downshift | 6.1.7 | removed |
| react-dropzone | 11.5.1 | removed |
| react-focus-lock | 2.13.6 | removed |
| react-remove-scroll | 2.7.1 | removed |
| sass | 1.49.0 | removed |

`npm ls` shows none of the removed packages.

## 8. Rule decisions and contract
- D1 (look and behaviour stay), D14 (exact screenshots; the owner may clear shifts of about 3 px) and D19 (English numeric dates DD/MM/YYYY) are in `docs/rules/site.md`.
- D12: a text missing in the page language falls back to a language that has it.
- Role changes visitors with screen readers will notice: the place search is a combobox on its input; the calendar is a grid; the phone menu and quick search are dialogs (`aria-modal="false"`); the consent banner is a named region; the upload zone is a button.
- Contract: no GraphQL document changed. Nothing for the monorepo.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: `test/app-shell/mobile-nav.test.tsx`, `test/app-shell/user-tracking.test.tsx`, `test/browser/embed/combobox-align.spec.ts`, `test/browser/render/shell.spec.ts`, `test/embed/location-search.test.tsx`, `test/suggestions/event-dates-pick.test.tsx`, `test/suggestions/event-form.test.tsx`.
- support, setup, fixtures or config: `test/setup.ts`, `test/scripts/jsdom-stubs.test.ts`, `test/browser/fixtures/global-setup.ts`, `test/e2e/helpers.ts`, `test/browser/render/*.spec.ts` and `test/browser/visual/header.visual.spec.ts` (theme values read from the tokens).
- selector or setup changes with unchanged assertions: `test/embed/place-search-keys.test.tsx`, `test/browser/embed/creators.spec.ts`, `test/browser/shell/{menu,consent,quick-search}.spec.ts`, `test/events/calendar-state.test.tsx`, `test/events/events-filter-panels.test.tsx`, `test/suggestions/event-dates-open.test.tsx`, `test/browser/events/calendar.spec.ts`, `test/suggestions/uploads*.test.tsx` (`change` → `input`).
- rewritten at behaviour level: `test/app-shell/main-content-drawer.test.tsx`, `test/browser/shell/drawer.spec.ts` (framer-motion gone), `test/events/calendar-day.test.ts`.
- owner-decided behaviour changes: D12 (`test/app-shell/multilang-fallback.test.tsx`, `ui-helpers.test.tsx`, `test/map/filter-map-order.test.tsx`), D19 (`test/suggestions/event-form.test.tsx`, `event-form-en` baseline), WP8b (`drawer.spec.ts`, `drawer-closed-chevron` baselines), D16 (13 baselines).
- new tests: WP1's tests on Chakra 2 (calendar, filters, consent, menu, quick search, copy button, place-search keys, calendar state, filter controls, mission collapse, filter panels, event dates, form controls, visual forms/interactive/shell), WP8b's three drawer tests, WP9's upload tests.

To confirm by the owner: the provisional decisions D13, D17, D18, D20, D21, D22 and the role changes in §8.

## 10. Deploy notes for the owner
- `npm ci`: the lockfile changed (Chakra 3, removals above).
- No new environment variables; no deploy together with the API.

## 11. Flakes and noise
- FE-802 passed once under load and failed 3 of 3 on rerun; its entry stays.
- Screenshot runs copied while a run was in progress can fail once; re-run the single shot.

## 12. Open points for the owner
### Q1 Provisional decisions
- **Context:** D13 (animation gate), D17 (combobox), D18 (date picker), D20 (dialogs and banner region), D21 (drawer gestures), D22 (WP9) were taken while you asked for no blocking questions.
- **Options:** (a) accept all, (b) name the ones to revisit.
- **Recommendation:** (a).
### Q2 FE-2001, FE-2401 texts
- **Context:** both need new texts in German and English.
- **Options:** (a) a small text round, (b) leave open.
- **Recommendation:** (a), together.

## 13. Leads for the next round
- `postcss` and `autoprefixer` in `devDependencies` look unused (no PostCSS config); revisit in next-16 with the `postcss` pin.
- FE-2301 needs a gesture decision.
- Prettier config name (`prettierrc.json`) still not read by Prettier.

## 14. Not verified for this handover
- Firefox; Safari below 17.2 (the drawer's `linear()` curve falls back to `ease`).
- In a browser by hand: the loading bar during a page change; the cancel button's position during an upload; screen-reader output of the new roles.
- The blur behaviour of the place search after a pick.
- English slugs as a link fallback (D12) on real data.
