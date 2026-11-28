# Handover: round `event-place` (website side)

Status: **done, waiting for the owner's acceptance.** All screenshots are approved by the owner (2026-11-28) and committed as baselines (`9739a4e`, `bf96a77` and the earlier step commits).
Range: `b2cc9ae` to the last handover commit, branch `chore/upgrade`. The round `bugs-1` ran in between (from `b92887e` to `c2f3843`); this round's commits are listed in §6.
Kind: upgrade (feature), partner of the monorepo round `event-place` (its handover: `../cm-monorepo/planning/event-place/handover.md`). Plan and decisions: `planning/event-place/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/event-place`.

## 0. WP5: the world re-recorded with own-place events (owner request after the first handover)
The monorepo dev seed got named records (monorepo WP7, `ef27b66e`); the world is re-recorded from monorepo `007054c1`, and W3/W4 are reversed. The records, all `… (DE)` / `… (EN)`:
- `Location: hosts own-place events`: the venue of the three host events.
- `Event: own place, host 1` (directions, a place term), `Event: own place, host 2` (no directions), `Event: own place, host 3` (three dates): own place, linked to the host location.
- `Event: own place, no venue`: own place, no venue.
- `Event: own place and venue`: own place, linked to the regular venue Kulturhaus Karlshorst.
- `Event: accessibility from venue`: no accessibility terms of its own; its venue `Location: complete` has all nine, and the event page shows them.

Links to all of them on a local install: `docs/review-content.md` (type, name, link).

What changed:
- `test/fixtures/world/record-set.mjs` records the new events, the host location and Kulturhaus Karlshorst. `check-fixtures --strict` OK.
- The world gained the six events and the location, five event pins in `/geojson`, a second event list page, and shifted ids, counts and tour content (the seed's random picks moved).
- New tests against the world: `test/events/event-place-page.test.tsx` (host 1 DE/EN, host 2, no venue DE/EN, own place and venue, accessibility from venue DE/EN), `test/events/event-place-list.test.tsx` (the host page DE/EN with three notes, the Kulturhaus page DE/EN with one), `test/map/world-event-pins.test.ts` (the five event features). Each was shown to fail by changing its expected value.
- Setup changes (no assertion change): `test/browser/map/helpers.ts` looks up the same-address pins by title (their ids moved) and gains `recordedEventPinIds`; `markers.spec.ts` uses it; `test/tours/tour-pages.test.tsx › a stop shows the credit of its own image` gives the stop a credit of its own (the recorded stop image now has the tour image's credit). `embed-code.spec.ts` X3-1 and `embedded-map.spec.ts` X2-1 allow the recorded event pins besides the filtered places, because the mock answers a filtered `/geojson` with the whole feed (to confirm by the owner).
- `[BUG] FE-2911 PA-4` passed on the new world (the spiderfied leg no longer reached the right edge); its setup now pans the legs to the right edge, and it fails by assertion again (419 against 390). Title and assertion unchanged.
- Screenshots: 72 shots retaken in one commit (`9739a4e`, for the owner's review), all from the new data: event pins and cluster numbers on every page with the map behind it, "98 Orte" and "103 Events" counts, the host location in quick search, a different tour stop photo, and `Location: complete` with its new event "Event: accessibility from venue". The 3 `location-complete` shots that differed before both rounds are among them; their older differences (e.g. the Bluesky link) are now in the baseline.
- Gates: `event-place-wp5` (before the shot update): 1925 passed, 0 regressions, the PA-4 `[BUG]` pass; `event-place-wp5b` (with the PA-4 fix and the new shots): 1923 passed, 16 `[BUG]`, 1 failure, the new FLAKE-6 (`ics-dialog.test.tsx`, passed 3 of 3 alone); `test:visual` 128 passed; `test:build` OK (in `event-place-wp5`).
- `docs/testing/flaky-tests.md` has two entries numbered FLAKE-4 (from `bugs-1`); the new one is FLAKE-6 to stay clear of both.

## 0a. WP6: screenshots in two passes (owner decision)
`npm run test:visual` (`scripts/test/run-visual.mjs`) runs the 125 visual tests without the tag `@serial-server` on the production build with 4 workers, then the 3 tagged tests (they override data the Next.js server renders or shares) on `next dev` with one worker; arguments go to both passes, an empty pass is skipped, the exit code covers both. Measured before the change: 9.2 min serial; after: about 3 min (173 s and 235 s in two runs, the second with another session's load), all 128 passing against the unchanged baselines in every run. Rules in `docs/testing/README.md` ("Screenshots, how they run"). A failing shot was checked to fail the run.

Of the 72 shots retaken in WP5 (`9739a4e`), the owner approved the three venue-page shots in the review of round `bugs-1`, and the other 69 on 2026-11-28.

## 0b. WP7: directions as HTML, the event place term in the filter (owner requests, monorepo D15–D17)
- **Commit `9606806`.** The world was re-recorded from monorepo `4ff47eec`. The seed now has the term "Veranstaltungsort", the setting `eventPlaceTermId`, and own-place events with HTML directions, place terms and accessibility terms.
- **Directions:** the event page draws them through an allow-list cleaner (`utils/sanitizeHtml.ts`, no DOM, same string on the server and in the browser). It keeps paragraphs, line breaks, bold, italics, and links with http, https or mailto. Old plain text keeps its line breaks.
  - **Review:** no path to a script, an event handler or an unsafe link was found.
  - **Fixed in the step:** two inputs took 8 s and 18 s (deep nesting, unterminated tags). The cleaner now caps nesting at 32 and treats broken tags in a single pass.
  - **FE-5501:** it can reuse the cleaner, with a wider allow-list.
- **Map filter:** the panel listed only terms carried by a location, so "Veranstaltungsort" never appeared. This was found and fixed in the step: the settings query asks for `eventPlaceTermId`, and the panel lists that term even without locations (`docs/rules/site.md`). The `[BUG]` tests became normal tests, and the entry was deleted.
- **New page tests:**
  - the filtered map in DE and EN shows the five own-place event pins and no location;
  - the filtered search embed shows the same pins;
  - the panel offers the event place term and no other term without locations.
- **Data-shift test updates:** term ids shifted by one, the directions are HTML, and host 2 now has directions.
- **`[BUG] FE-5601`:** the host and venue cases still fail by assertion (host 2 and "own place and venue" have no own accessibility terms).
- **Gate `ep7b-step2`:** RESULT OK, 0 regressions. After the last edit to the effect dependency in `locations.tsx`, `npm test` and the map, filter and embed page specs were run.
- **Screenshots:** reviewed together with WP10 (§0c) and approved; baselines in `bf96a77`.
  - **New:**
    - `karte-event-place-filtered`;
    - `map-event-place-filtered-en`;
    - `embedded-map-event-place`.
  - **Changed by the step:** `event-detail-own-place`, which now shows host 1 with HTML directions.
  - **Data shift:** the new term appears in the map filter, the search creator and the filtered map shots (since WP10 no longer in the location suggestion form).
- **Not built (owner's questions; embeds in `planning/backlog/embed-event-category.md`, section "Later: hand-picked events"):**
  - embedding hand-picked events;
  - the event page showing an event's place terms (the event query does not ask for them).
- **Observation for the owner:** on the filtered map the list says "0 Orte gefunden" while five event pins show, because the list counts locations only.

## 0c. WP10: the event place term only in the map filter (owner request, monorepo D21)
- The term is not on the location suggestion form and not among a location page's terms. The map filter (and the search embed creator, same panel) lists it only while the map data holds at least one event with an own place; a link that selects it keeps filtering.
- **Gate:** `verify:step` OK (2023 passed, 22 expected `[BUG]` failures, 0 regressions).
- **Shots:** 11 shots (8 changed, 3 new: `karte-event-place-filtered`, `map-event-place-filtered-en`, `embedded-map-event-place`) for WP7 and WP10 together, approved; baselines `bf96a77`. The location suggestion form is unchanged from its earlier baseline.
- **Commits:** `45ec8f6`, shots `bf96a77`.
- **Backlog from the owner's later requests:** `planning/backlog/embed-event-category.md` (an event embed for event categories with a listing mode, decided points and open questions; hand-picked events as a later step).

## 1. Result in one table
| | Baseline (`9e98214`, run `event-place-wp0`) | Now (`45ec8f6`, `verify:step` of WP10) |
|---|---|---|
| Normal tests passed | 1648 | 2023 |
| `[BUG]` tests failing by assertion | 133 | 22 |
| Regressions | – | 0 |
| `check-bugs` | – | ok (22 `[BUG]` tests, 11 entries in scope, all proven) |
| `typecheck`, `lint` | clean, warnings only | clean, warnings only (34, none new) |
| `test:visual` | 4 shots differ (before the round) | 131 passed against the approved baselines (at `bf96a77`), the 3 `location-complete` shots included |

Count check (IDs from the gate's `test-results/all/bug-report.md`): the `[BUG]` count fell mostly in `bugs-1` (130 → 16); this round closed FE-110 and FE-1003 (WP1) and added FE-5601 (2 tests); the close of `bugs-1` added FE-5501, FE-5502, FE-5503 (4 tests): 16 + 2 + 4 = 22. Passed rose by `bugs-1` (1652 → 1794 at its end) and by this round's new tests.

Gates per step (all `verify:step`, then the visual run):
- WP1 `event-place-wp1c`: RESULT OK, 1652 passed, 130 `[BUG]`, 0 regressions.
- WP2 `event-place-wp2`: RESULT OK, 1813 passed, 16 `[BUG]`, 0 regressions.
- WP3 `event-place-wp3`: RESULT OK, 1871 passed, 16 `[BUG]`, 0 regressions.
- WP4 `event-place-wp4`: RESULT OK, 1904 passed, 16 `[BUG]`, 0 regressions.
- Final of the first handover `event-place-final` (on `9723fd5`): 1909 passed, 16 `[BUG]`, 0 regressions.
- WP5 `event-place-wp5b`: 1923 passed, 16 `[BUG]`, 1 failure (the new FLAKE-6, passed alone).
- WP7 `ep7b-step2`: RESULT OK, 0 regressions.
- WP10: RESULT OK, 2023 passed, 22 `[BUG]`, 0 regressions.

Commits after a step's gate, and what was re-run for them: WP2 (a fallback text, formatting: jsdom suggestions, typecheck); WP3 (the popup link passes the event's point, a review blocker, with `test/map/popup-navigate.test.ts`: jsdom map and embed, typecheck); WP4 (the late colour lookup and its tests, doc wording: jsdom events, locations, map, typecheck). The final run covers all of them.

## 2. Security
### Closed
None.
### Open
Unchanged by the round; see `docs/known-security-issues.md` (generated). The event page still renders the free-text `address` as HTML (as before); the new full address is rendered as text, and the directions (HTML since WP7) go through the allow-list cleaner `utils/sanitizeHtml.ts` (reviewed, no way to script or unsafe links found). Other API HTML: FE-5501–FE-5503 (from `bugs-1`).

## 3. Closed IDs and patterns
| ID | Step | How |
|---|---|---|
| FE-110 | WP1 | the event and location lists end `orderBy` with `id` |
| FE-1003 | WP1 | closed by the same change (the look-ahead refetch keeps the title order) |
| FE-5602 | WP7 | found and fixed in the step: the map filter listed only terms carried by a location, so "Veranstaltungsort" never appeared; the `[BUG]` tests became normal tests, the entry was deleted |
Pattern row `order-without-tiebreaker` removed.

## 4. Bugs found and fixed in steps
- WP7: the directions cleaner took 8 s and 18 s on two crafted inputs (deep nesting, unterminated tags); now a nesting cap of 32 and a single pass (milliseconds), with tests in `test/events/sanitize-html.test.ts`.
- Monorepo (fixed there, WP2b `ba0a8bf5`): `Location.events` did not select `hasOwnPlace`, so the venue page's note could never show; normal test L-A17c, red first.
- Monorepo tooling (WP5 `992fe59c`): the documents recorder did not recognise `queryForBuild({…})` (introduced by `bugs-1`).

## 5. New IDs
- **FE-5601** (high, events; owner decision after the handover): an event with its own place and no accessibility terms of its own shows the accessibility terms of its linked location, which with an own place is the organising institution, not where the event happens. Proven on the recorded `Event: own place and venue` (Kulturhaus Karlshorst's 4 terms) and `Event: own place, host 1` ("Rollstuhlgerecht" of the host location), `test/events/event-place-page.test.tsx`. The rule in `docs/rules/site.md` now says such an event inherits none. Not fixed in this round; scope `event-place-wp7` (block 56) in `scripts/test/bug-scopes.mjs`.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | `b2cc9ae` | round switch, plan |
| WP1 | `6f65096`, `64f66c2` | FE-110, FE-1003; event list shots |
| WP2 | `f607663`, `91e948f` | event suggestion page: full address, directions; 8 form shots |
| WP3 | `304f8fc`, `757ab0d` | event pins on the map; event popup shot |
| WP4 | `975a19b`, `9723fd5` | event page, venue page, lists; own-place event page shot |
| Handover | `3a2503d`, `76ff5ca` | first handover; re-check note |
| WP5 | `ed98388`, `9739a4e`, `735db22`, `6aec927`, `65dacba` | world re-recorded with the seed's own-place events; 72 shots; `docs/review-content.md` |
| WP6 | `27910bf` | screenshots in two passes |
| FE-5601 | `6e56683` | recorded (high) |
| WP7 | `6c9b257`, `9606806`, `dd60cb1` | embed backlog; directions as cleaned HTML, the term in the map filter, world re-recorded; handover |
| Backlog | `5b7a275`, `2ece2cd`, `85b730d`, `610fd4a`, `793676b` | event category embed (owner's requirement and answers); hand-picked events merged in |
| WP10 | `45ec8f6`, `21bd3b9` | the term only in the map filter and only with own-place events; handover |
| Screenshots | `bf96a77` | the 11 approved shots of WP7 and WP10 |

`33b3987`, `85ee160`, `3842e41`, `cecc1ea`, `28f0afa` (round `bugs-1`), `be5809a` (orchestrator tooling) and `7f3cbb4` (another session's backlog entry) lie in the range but are not this round's.

## 7. Dependency versions
No dependency changed.

## 8. Rule decisions and contract
- **Suggestion page (WP2, D6, D8):** street, house number, post code and city replace the free-text address (the venue form's fields and rules, now one shared component `components/modules/suggest-address-fields.tsx`); optional directions, at most 2000 characters with the counter; the mutation sends `fullAddress` (with `co: ""`) and `directions` (`""` when empty), no `address`.
- **Map (WP3, D8, D9, W1, W2):** event pins in the colour the API sends; the popup says "Veranstaltung ansehen" / "View event" with the date or date range in Berlin time; a click on the pin, a spider leg or the popup link opens the event page and moves the map to the point. A filtered map asks `/geojson` with the list's filter logic for the event ids (text AND terms; two requests and their intersection for text with any term) and merges them with `locationIds`; a failed request draws the locations only. One route helper `utils/detailPath.ts`.
- **Event page, venue page, lists (WP4, W4):** the full address (else the free text), the directions and, with an own place, the highlight at the own point in the event pin's colour; the linked venue is headed "Veranstaltende Einrichtung" / "Organising institution". A venue's event card with an own place says "An einem anderen Ort" / "At another place". Lists show the full address, else the free text.
- **Directions (WP7):** drawn as cleaned HTML (paragraphs, line breaks, bold, italics, links with http, https or mailto); old plain text keeps its line breaks.
- **The event place term (WP7, WP10):** listed in the map filter (and the search creator) only while the map data holds an own-place event; never on the location suggestion form or a location page; a link that selects it keeps filtering.
- Rules: `docs/rules/site.md` (suggestion forms, the map, the event's place, the venue card note, the list address), `docs/rules/contract.md` (`/geojson` features and the event place fields), `docs/architecture.md` (the map's second `/geojson` request).
- **Contract:** documents changed: `frontendSettings+event`, `frontendSettings+location`, `events`; the suggestion mutation's variables. The monorepo re-recorded `documents.json` from `9723fd5` (WP5 there). The world is recorded from monorepo `ba0a8bf5`.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: `test/map/order-tiebreak.test.tsx` (FE-110), the FE-1003 test (WP1).
- Support, setup, fixtures: the recorded world (WP1 twice from `9190de72`, WP4 from `ba0a8bf5`; `test/fixtures/world/record-set.mjs` gained refetch and look-ahead intents per language in WP1); `test/map/graphqlStub.ts` (`fullAddress: {}` on the stub event); `test/browser/map/helpers.ts` (`eventPinWorld`, hand-written event features, W3); the fakes of `test/map/{list-errors,reset-button,order-tiebreak,filter-map-order}.test.tsx` and `test/app-shell/i18n-texts.test.tsx` gained `loadEventPinIds` (no assertion change).
- Changed assertions: `test/suggestions/event-form.test.tsx` (the payload: `address` → `fullAddress` and `directions`); `test/suggestions/field-limits.test.tsx` (two counters now: `queryByText(...).not.toBeNull()` → `queryAllByText(...).toHaveLength(2)`; the address rows of the 500-character test removed); `test/browser/forms/limits.spec.ts` (the address row removed). Fill steps gained the address fields in `event-dates-pick`, `uploads-timing`, `submit-real-mutation`, `validation-edge-cases`.
- New tests: `test/suggestions/event-address.test.tsx`; `test/map/{map-pins,event-pin-load,popup-navigate}.test.ts`, extensions of `locations-filter`, `embedded-map`, `map-point-navigate`; `test/browser/map/event-pins.spec.ts`; `test/events/event-place-{list,page}.test.tsx`; visual shots `karte-event-popup` (mobile, desktop), `event-detail-own-place` (desktop).
- Red first: WP2 and WP4 pasted red output; WP3's helper tests (`map-pins`, `event-pin-load`) were written after the code (the worker proved the merge and pan tests red by breaking the code; the popup test was proven red the same way).

Fixes made after a step's review (the popup link's point, the late colour lookup) were checked by one fresh reviewer after the final run: signed off, no blockers; its nit (the mouse popup navigates twice) is a lead.

- **WP5, WP7, WP10:** re-recorded worlds (WP5 from monorepo `007054c1`, WP7 from `4ff47eec`) with data-shift updates (term ids +1, HTML directions, the FE-5601 Proven-by separator, the routes test's `tet`); new tests `test/events/sanitize-html.test.ts`, `test/browser/map/event-place-term.spec.ts`, `test/browser/embed/event-place-term.spec.ts`, `test/map/event-place-term-panel.test.tsx` (rewritten in WP10 for the owner's D21: listed with event pins, not without, not while pending or failed); `test/suggestions/location-form-flow.test.tsx` (the term is not offered; the per-term test skips it, D21); three `hasEventPins` cases in `test/map/event-pin-load.test.ts`; `hasEventPins` added to the `CultureMap` mocks of six files (no assertion change).
- Baselines: all approved (WP1–WP4 step commits, `9739a4e`, `bf96a77`).

To confirm by the owner: W1–W4 (`planning/event-place/decisions.md`) and the test changes above.

## 10. Deploy notes for the owner
- **Deploy together with the monorepo's `staging` (D6):** the API refuses the old suggestion input (`address`), and this website sends the new one.
- Production needs the "Veranstaltungsort" term and the setting "Term for event locations" in the admin (monorepo `planning/backlog/todo-on-deploy.md`); without them the map filter has no event place term.
- The lockfile is unchanged in the round (no `npm ci`); no new environment variables.

## 11. Flakes and noise
- `test/suggestions/form-navigation-block.test.tsx` failed once in a worker's parallel jsdom run and passed next; not recorded as a flake.
- FE-802's `[BUG]` test passed once in `event-place-wp1b` (before `bugs-1` fixed FE-802).

## 12. Open points for the owner
### Q1 W1–W4 and the test changes
- **Context:** W1 (a filtered map shows event pins by the list's logic), W2 (the pin popup shows the dates) are orchestrator decisions; W3/W4 were reversed by WP5 (the world has own-place events). X3-1 and X2-1 allow the recorded event pins besides the filtered places (§0).
- **Options:** (a) accept, (b) name the ones to change.
- **Recommendation:** (a).
### Q2 Place terms on the event page
- **Context:** the event page does not show an event's place terms (Einrichtungsart, Trägerart, Zielgruppe) or the event place term; the event query does not ask for them.
- **Options:** (a) show them (a small website step and a re-record), (b) leave as is.
- **Recommendation:** decide with the event embed (backlog), which shows event details too.
### Q3 "0 Orte gefunden" on the map filtered by "Veranstaltungsort"
- **Context:** the list counts locations only, so it says 0 while five event pins show.
- **Options:** (a) keep, (b) change the wording or count events too.
- **Recommendation:** (b), wording only, in the next website step.
### Q4 Close and push
- **Context:** both handovers wait for acceptance; the close runs in both repos (`docs/runbook.md` §15), then `chore/upgrade` and the monorepo's `staging` are pushed together.

## 13. Leads for the next round
In `planning/backlog/leads.md`: `utils/ics.ts` and `eventIcsExport.tsx` still use the free-text `address`; the inline event links in `ListedEvent.tsx`, `CardEvent.tsx` and `QuickSearchItem.tsx` could use `utils/detailPath.ts`. Further:
- The event page takes the event pin's colour from the map's data once it is there; a page loaded without the map's data shows the venue colour until then.
- The spider leg of a mixed cluster flies to the cluster's point, not the leaf's own point.
- The map filter calls `cultureMap.hasEventPins()` directly: every `CultureMap` mock that renders the filter must provide it.

## 14. Not verified for this handover
- After the WP10 gate only handover files and the approved baselines (`bf96a77`) were committed; `test:visual` ran in full on `bf96a77` (131 passed).
- `npm run test:e2e` was not run in this round (`bugs-1` ran it against monorepo `921412ca`; no e2e test covers the event suggestion form or the event pins).
- Not looked at in a real browser beyond the screenshots: the event pins on a phone (tap, popup link, the map moving), the event page's late colour update, the term appearing in the filter once the map data arrives.
