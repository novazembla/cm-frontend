# Handover: round `event-place` (website side)

Range: `b2cc9ae` to the handover commit, branch `chore/upgrade`. The round `bugs-1` ran in between (from `b92887e` to `c2f3843`); this round's commits are listed in §6.
Kind: upgrade (feature), partner of the monorepo round `event-place` (its handover: `../cm-monorepo/planning/event-place/handover.md`). Plan and decisions: `planning/event-place/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/event-place`.

## 1. Result in one table
| | Baseline (`9e98214`, run `event-place-wp0`) | Now (`9723fd5`, run `event-place-final`) |
|---|---|---|
| Normal tests passed | 1648 | 1909 |
| `[BUG]` tests failing by assertion | 133 | 16 |
| Regressions | – | 0 |
| `check-bugs --final` | – | 0 errors, 0 warnings (16 `[BUG]` tests, 7 entries in scope); `security-view --check` up to date |
| `typecheck`, `lint` | clean, warnings only | clean, warnings only (34, none new in the files this round touched) |
| `npm run test:build` | – | OK (seeded API from monorepo `992fe59c`) |
| `test:visual` | 4 shots differ (before the round) | 125 passed; the 3 `location-complete` shots still differ (from before the round, `bugs-1` Q1) |

Count check: the `[BUG]` count fell mostly in `bugs-1` (130 → 16); this round closed FE-110 and FE-1003 (WP1) and added no `[BUG]` test. Passed rose by `bugs-1` (1652 → 1794 at its end) and by this round's new tests.

Gates per step (all `verify:step`, then the visual run):
- WP1 `event-place-wp1c`: RESULT OK, 1652 passed, 130 `[BUG]`, 0 regressions.
- WP2 `event-place-wp2`: RESULT OK, 1813 passed, 16 `[BUG]`, 0 regressions.
- WP3 `event-place-wp3`: RESULT OK, 1871 passed, 16 `[BUG]`, 0 regressions.
- WP4 `event-place-wp4`: RESULT OK, 1904 passed, 16 `[BUG]`, 0 regressions.

Commits after a step's gate, and what was re-run for them: WP2 (a fallback text, formatting: jsdom suggestions, typecheck); WP3 (the popup link passes the event's point, a review blocker, with `test/map/popup-navigate.test.ts`: jsdom map and embed, typecheck); WP4 (the late colour lookup and its tests, doc wording: jsdom events, locations, map, typecheck). The final run covers all of them.

## 2. Security
### Closed
None.
### Open
Unchanged by the round; see `docs/known-security-issues.md` (generated). The event page still renders the free-text `address` as HTML (as before); the new full address and the directions are rendered as text.

## 3. Closed IDs and patterns
| ID | Step | How |
|---|---|---|
| FE-110 | WP1 | the event and location lists end `orderBy` with `id` |
| FE-1003 | WP1 | closed by the same change (the look-ahead refetch keeps the title order) |
Pattern row `order-without-tiebreaker` removed.

## 4. Bugs found and fixed in steps
- Monorepo (fixed there, WP2b `ba0a8bf5`): `Location.events` did not select `hasOwnPlace`, so the venue page's note could never show; normal test L-A17c, red first.
- Monorepo tooling (WP5 `992fe59c`): the documents recorder did not recognise `queryForBuild({…})` (introduced by `bugs-1`).

## 5. New IDs
None.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | `b2cc9ae` | round switch, plan |
| WP1 | `6f65096`, `64f66c2` | FE-110, FE-1003; event list shots |
| WP2 | `f607663`, `91e948f` | event suggestion page: full address, directions; 8 form shots |
| WP3 | `304f8fc`, `757ab0d` | event pins on the map; event popup shot |
| WP4 | `975a19b`, `9723fd5` | event page, venue page, lists; own-place event page shot |

## 7. Dependency versions
No dependency changed.

## 8. Rule decisions and contract
- **Suggestion page (WP2, D6, D8):** street, house number, post code and city replace the free-text address (the venue form's fields and rules, now one shared component `components/modules/suggest-address-fields.tsx`); optional directions, at most 2000 characters with the counter; the mutation sends `fullAddress` (with `co: ""`) and `directions` (`""` when empty), no `address`.
- **Map (WP3, D8, D9, W1, W2):** event pins in the colour the API sends; the popup says "Veranstaltung ansehen" / "View event" with the date or date range in Berlin time; a click on the pin, a spider leg or the popup link opens the event page and moves the map to the point. A filtered map asks `/geojson` with the list's filter logic for the event ids (text AND terms; two requests and their intersection for text with any term) and merges them with `locationIds`; a failed request draws the locations only. One route helper `utils/detailPath.ts`.
- **Event page, venue page, lists (WP4, W4):** the full address (else the free text), the directions and, with an own place, the highlight at the own point in the event pin's colour; the linked venue is headed "Veranstaltende Einrichtung" / "Organising institution". A venue's event card with an own place says "An einem anderen Ort" / "At another place". Lists show the full address, else the free text.
- Rules: `docs/rules/site.md` (suggestion forms, the map, the event's place, the venue card note, the list address), `docs/rules/contract.md` (`/geojson` features and the event place fields), `docs/architecture.md` (the map's second `/geojson` request).
- **Contract:** documents changed: `frontendSettings+event`, `frontendSettings+location`, `events`; the suggestion mutation's variables. The monorepo re-recorded `documents.json` from `9723fd5` (WP5 there). The world is recorded from monorepo `ba0a8bf5`.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: `test/map/order-tiebreak.test.tsx` (FE-110), the FE-1003 test (WP1).
- Support, setup, fixtures: the recorded world (WP1 twice from `9190de72`, WP4 from `ba0a8bf5`; `test/fixtures/world/record-set.mjs` gained refetch and look-ahead intents per language in WP1); `test/map/graphqlStub.ts` (`fullAddress: {}` on the stub event); `test/browser/map/helpers.ts` (`eventPinWorld`, hand-written event features, W3); the fakes of `test/map/{list-errors,reset-button,order-tiebreak,filter-map-order}.test.tsx` and `test/app-shell/i18n-texts.test.tsx` gained `loadEventPinIds` (no assertion change).
- Changed assertions: `test/suggestions/event-form.test.tsx` (the payload: `address` → `fullAddress` and `directions`); `test/suggestions/field-limits.test.tsx` (two counters now: `queryByText(...).not.toBeNull()` → `queryAllByText(...).toHaveLength(2)`; the address rows of the 500-character test removed); `test/browser/forms/limits.spec.ts` (the address row removed). Fill steps gained the address fields in `event-dates-pick`, `uploads-timing`, `submit-real-mutation`, `validation-edge-cases`.
- New tests: `test/suggestions/event-address.test.tsx`; `test/map/{map-pins,event-pin-load,popup-navigate}.test.ts`, extensions of `locations-filter`, `embedded-map`, `map-point-navigate`; `test/browser/map/event-pins.spec.ts`; `test/events/event-place-{list,page}.test.tsx`; visual shots `karte-event-popup` (mobile, desktop), `event-detail-own-place` (desktop).
- Red first: WP2 and WP4 pasted red output; WP3's helper tests (`map-pins`, `event-pin-load`) were written after the code (the worker proved the merge and pan tests red by breaking the code; the popup test was proven red the same way).

Fixes made after a step's review (the popup link's point, the late colour lookup) were checked by one fresh reviewer after the final run: signed off, no blockers; its nit (the mouse popup navigates twice) is a lead.

To confirm by the owner: W1–W4 (`planning/event-place/decisions.md`) and the screenshots in §10.

## 10. Deploy notes for the owner
- **Deploy together with the monorepo's `staging` (D6):** the API refuses the old suggestion input (`address`), and this website sends the new one.
- Screenshots to review (D10): `64f66c2` (event list order), `91e948f` (event suggestion form, 8 shots: the address fields, the directions counter), `757ab0d` (event pin popup with dates), `9723fd5` (event page with an own place; the directions label is set smaller and in mixed case, unlike the other labels).
- No `npm ci`, no new environment variables.

## 11. Flakes and noise
- `test/suggestions/form-navigation-block.test.tsx` failed once in a worker's parallel jsdom run and passed next; not recorded as a flake.
- FE-802's `[BUG]` test passed once in `event-place-wp1b` (before `bugs-1` fixed FE-802).

## 12. Open points for the owner
- W1–W4 and the screenshots above.
- The 3 `location-complete` shots still differ from their baselines (from before both rounds; `bugs-1` Q1).
- No event in the monorepo's dev seed has an own place (W4), so the recorded world shows none; own-place cases are hand-written in tests.

## 13. Leads for the next round
In `planning/backlog/leads.md`: `utils/ics.ts` and `eventIcsExport.tsx` still use the free-text `address`; the inline event links in `ListedEvent.tsx`, `CardEvent.tsx` and `QuickSearchItem.tsx` could use `utils/detailPath.ts`. Further:
- An own-place event in the monorepo's dev seed, then a re-record (W4).
- The event page takes the event pin's colour from the map's data once it is there; a page loaded without the map's data shows the venue colour until then.
- The spider leg of a mixed cluster flies to the cluster's point, not the leaf's own point.

## 14. Not verified for this handover
- Commits after the final run `event-place-final` (on `9723fd5`): only this handover and two lead entries in `planning/backlog/leads.md`.
- `npm run test:e2e` was not run in this round (`bugs-1` ran it against monorepo `921412ca`; no e2e test covers the event suggestion form or the event pins).
- Not looked at in a real browser beyond the screenshots: the event pins on a phone (tap, popup link, the map moving), a filtered map with events (covered by `test/browser/map/event-pins.spec.ts` against the mock), the event page's late colour update.
- No own-place event exists in the recorded world (W4); the own-place screenshot uses a mock override.
