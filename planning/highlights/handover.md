# Handover: round `highlights`

Range: `8464683` to `538d51c`, branch `staging`.
Kind: upgrade (fixes, one contract change with the monorepo). Plan and decisions: `planning/highlights/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/highlights`.

The owner asked for the round to run unattended. The owner's answers to Q1–Q5 count as approval of the plan. The orchestrator made the remaining calls, and they are listed in §9. At the first handover the owner answered Q6 and Q7 (both a); WP3 implements them. WP4 moved the tests to the monorepo's new dev seed. On 2026-11-30 the owner signed off the round, the items of §9 to confirm, and the 52 changed screenshots.

## 1. Result in one table
| | Baseline (`8464683`) | Now (`538d51c`) |
|---|---|---|
| Normal tests passed | 2435 | 2472 |
| `[BUG]` tests failing by assertion | 8 | 8 (the same) |
| Regressions | – | 0 |
| `check-bugs --final` | – | 0 errors, 0 warnings |
| `typecheck`, `lint` | clean | clean (0/0) |
| `npm run test:build` | not run (no dependency or build change) | not run |
| `npm run test:e2e` (monorepo `staging` `54f44854`) | – | 23 passed |
| `npm run test:visual` | – | 131 shots, 52 re-shot for the new seed and approved by the owner |

Count check:
- `[BUG]`: 8 − 0 + 0 = 8.
- Passed: 2435 + 0 + 37 new − 0 = 2472. The new tests are WP1 6 jsdom and 7 page, WP2 13 jsdom, WP3 10 page, WP4 1 page (counted per band).

Changes after the last full run (gate of WP4), and what was re-run for them:
- H2-7's setup was reworked after the WP4 review (see §9). Re-run: `home.spec.ts` on `mobile`, `mobile-landscape` and `desktop` (39 passed), `test/homepage` (47 passed); proven red against the WP1 bug.
- The text of FE-2911 in `docs/known-bugs/map.md` lost its stale pixel figures (no test change).
- The 52 approved baselines: `test:visual` re-run without update, all 131 shots green.
- No production code changed in WP4.

Earlier: after the WP3 gate, only the reason text of one `biome-ignore` comment in `pages/index.tsx` changed (lint re-run on the file, clean). After the WP2 gate, one sentence of `docs/rules/site.md` changed; a fresh reviewer checked it against the code.

The `[BUG]` tests are: FE-5702 ×2, FE-5601 ×2, FE-512, FE-513 (jsdom); FE-2911 PA-4, PA-5 (page). The bug report equals the baseline's in every step.

## 2. Security
### Closed
None.
### Open
Unchanged by the round; see `docs/known-security-issues.md`.

## 3. Closed IDs and patterns
None. The bugs below were found and fixed inside the step, without IDs.

## 4. Bugs found and fixed in steps
1. **Scrolling the homepage highlights sent the map to Baitz** (WP1).
   - **Cause:** the highlight "AAA Location: two paragraph description" has no coordinates in the dev seed. The homepage still built a map place for it, and `CultureMap.panTo` let `null` through (`isNaN(null)` is false). maplibre then aimed at 0,0 and clamped the view to the south-west corner of the map's bounds, near Baitz. The highlight layer also drew a pin at 0,0.
   - The event card the owner suspected was not the cause: it already left the map alone.
   - **Red first:**
     - `home.test.tsx` got `[81, 111, 81, 59]`, expected `[81, 81, 59]`;
     - the CultureMap unit tests (the map's `panTo` called 3 times);
     - H2-6 and H3-3 (the map moved about 0.9° on card 2).
2. **On phones, card 1 never moved the map back after a card without a point** (WP1; it was hidden before, because card 2 had moved the map to Baitz). The carousel's active index started at 0, while the desktop one starts at −1. It now starts at −1.
   - Red first: H2-7, "Expected > 0.0001, Received: 0", on `mobile` and `mobile-landscape`.

## 5. New IDs
None.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | `8464683` | plan, decisions, scopes `highlights-wp1/2` |
| WP1 | `bd29771` | a highlight without a point is neither drawn nor panned to; the map functions ignore a missing point for every caller; phone index −1; rule "Homepage highlights on the map" |
| WP2 | `b8f4bc0` | an event highlight at its own place, in its own pin colour (late colour without a move); helpers shared with the event page; contract and rule text |
| (plan) | `87b3bed` | WP3 planned, D6, D7 |
| WP3 | `08bd662` | a re-centring keeps the last card's place (D6); outside every card the map stays (D7); one active-card index for both layouts; a language switch opens on the first view (D8) |
| (plan) | `068a788` | WP4 planned |
| WP4 | `538d51c` | the world recorded from the monorepo's new seed; tests follow it; H3-8 (own-place card in the browser); PA-4's setup; 52 screenshot baselines |

## 7. Dependency versions
None changed.

## 8. Rule decisions and contract
- **`docs/rules/site.md` › "Homepage highlights on the map" (new):**
  - Every shown highlight with a point is drawn at once. A location counts by its point, an event by its own place first and else its venue, a tour by its first stop.
  - A highlight without a point is not drawn and never moves the map.
  - A card with a point moves the map when the visitor scrolls to it, unless it moved the map last.
  - The page opens on the first view.
  - The own-place pin takes its colour as on the event page.
  - A re-centring (mission statement opened or closed below 720 px, the 720 px line crossed) keeps the place a card last moved the map to (D6); a scroll position outside every card leaves the map as it is (D7); a language switch opens the page again on the first view (D8).
- **Shared map code (D1, owner Q5):** `panTo`, `moveTo` and `panOrMoveTo` ignore a non-finite point for every page. `setHighlights` draws no entry without a point.
- **Contract (D4), `docs/rules/contract.md` › "Event place fields":** the homepage reads `hasOwnPlace`, `lat` and `lng` of the event entries in `homepage.highlights`.
  - **What the monorepo must do:** add these three fields to the event entries in `packages/api/src/schema/homepage.ts`. No GraphQL document changes.
  - The monorepo made the change in its round `highlight-place`, on its local `staging` (`54f44854`, recorded and e2e-tested from there). Its owner decided: while `hasOwnPlace` is true, top-level `lat`/`lng` are the own point; while it is false they are the point of the entry's `location`, or null. The homepage reads the top-level point only when `hasOwnPlace` is true, so this needs no change here.
  - The website reads the fields only when present, so either side can be deployed first.
  - Its new seed gives location 111 a point and "Event: homepage highlight" (97) an own place, and adds "Event: no location (address only)" (93), a highlight without any point.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: none.
- support, setup, fixtures or config: `test/homepage/home.test.tsx`. The mock of `~/services/CultureMap` became a recorder subclass with a settable `baseData`/`geoJsonAllData`, copied from `test/events/event-place-page.test.tsx`. No existing assertion changed.
- setup changes with unchanged intent: `test/browser/content/home.spec.ts` › H2-5. Its swipe used to start at card 1 and land on card 2, which now rightly does not move the map. It now starts on the card before the tour card. Its scroll check is measured from that start (`scrollLeft - startLeft > 100` instead of `scrollLeft > 100`). The map assertion is unchanged. A reviewer confirmed the intent is kept.
- owner-decided behaviour changes: `test/homepage/home.test.tsx` › "shows the highlights on the map…", ids `[81, 111, 81, 59]` → `[81, 81, 59]` (D1, owner Q1).
- new tests:
  - `test/map/culture-map-missing-point.test.ts` (4);
  - `test/homepage/home.test.tsx` (2 in WP1, 13 in WP2);
  - `test/browser/content/home.spec.ts`: H2-6, H2-7, H2-8 (phone bands); H3-3, H3-4, H3-5 (bands from 720 px); H3-6, H3-7 (`@desktop`).
- setup change in WP3 (assertion unchanged): `test/homepage/home.test.tsx` › "scrolling to its card moves the map to the own point" gives the card a layout on the scroll line (D7 no longer counts "no card in view" as card 1), and restores the jsdom property descriptors afterwards.

WP4 (the world from the new seed; no production code):
- seed values (expected values follow the recording):
  - `test/map/world-event-pins.test.ts` › "holds exactly the five own-place events as event features" → "holds exactly the six own-place events as event features": the list gains "Event: homepage highlight (DE)"; the slug check `/^event-own-place-/` → `/^event-(own-place|homepage-highlight)-/`.
  - `test/homepage/home.test.tsx` › "shows the highlights on the map: … an event by its venue" → "… an event by its own place or its venue": ids `[81, 81, 59]` → `[81, 111, 97, 81, 59]`, the tour entry checked at index 4 instead of 2.
- setup changes with unchanged intent:
  - `test/homepage/home.test.tsx`: the two venue tests build on event 93 instead of 97 (97 now has an own place).
  - `test/homepage/home-cards.test.tsx`: highlights are found by id instead of by position; one assertion is new (the point-less event 93 does not move the map).
  - `test/browser/content/helpers.ts` › `homeCards`: an event's spot is its own place first (feature `evt-<id>`), as on the page. H1-5 depended on it.
  - `test/browser/content/home.spec.ts` › H2-7 (title unchanged): card 1 → the first card without a point (map stays) → card 1 (map moves). Proven red against the WP1 bug.
  - `test/browser/map/popup-anchor.spec.ts` › `[BUG] FE-2911 PA-4`: on the new seed the tap no longer opened a popup (timeout). It now taps the right-most leg, panned to 15 px from the right edge. It fails by assertion again (right edge 429 vs ≤ 390; 411 before). The assertion is unchanged (runbook §8).
- new: `home.spec.ts` › H3-8 (`@desktop`): the own-place card moves the map to the own point, not the venue, and the highlight layer holds `evt-97`.
- screenshots: 52 of 131 changed, all by the seed (43 map pins, 4 homepage cards, 3 event lists, 2 quick search; no layout or style change). Approved by the owner.

Confirmed by the owner on 2026-11-30 (decided by the orchestrator while the owner was away):
- the H2-5 change above;
- D5: the phone carousel's first card moves the map like the desktop list (`pages/index.tsx` index −1, test H2-7);
- D8: a language switch opens the homepage again on the first view (from the WP3 review);
- the wording of the rule paragraph "Homepage highlights on the map".

## 10. Deploy notes for the owner
- No `npm ci` needed (lockfile unchanged). No new environment variables.
- The frontend can go before or after the monorepo's API change. The own-place highlight appears once the API sends the fields.

## 11. Flakes and noise
- The first baseline run in the Dropbox folder stalled. Some `[mobile]` page tests ran for 6 to 53 minutes while Dropbox and fseventsd used about 140 % and 77 % CPU (load 24). It was stopped after an hour.
- The same specs then passed in 31 s in a worktree outside Dropbox. Every later gate ran there (`/Users/fluxed/cm-gate/fe-highlights`, about 7 minutes each) with no stall or flake.
- No FLAKE entry was written: no test failed in a repeatable run, and the cause was the machine.
- **Recommendation:** exclude `.next-pagetest*`, `test-results/` and `work/` from Dropbox sync, or run gates outside Dropbox.
- The aborted run's `test-results/highlights-wp0/` held trace `.ts` files that broke `tsc` and the page-test build's typecheck (`tsconfig` includes `**/*.ts`). It was deleted.

## 12. Open points for the owner
None open. Q6 and Q7 were answered (a) at the first handover and are implemented in WP3 (D6, D7). The owner signed off the round on 2026-11-30.

## 13. Leads for the next round
- In the dev seed the tour's first stop is location 81, the same place as card 1, so the homepage shows four rings for five highlights with a point. The owner accepted this as the rule ("a tour by its first stop"). A seed tour starting elsewhere, or another way to show a tour, would make five; neither is planned.
- The monorepo's `highlight-place` is on its local `staging`; once it is pushed and deployed, the own-place ring appears on the live site.
- On a language switch the homepage's centring effect runs twice (first with the remembered place, then the first view), because the new page props arrive one render before the language changes. The end state is right and nothing visible was seen. Keying the reset on `router.locale` would make it one run.
- `tsconfig.json` includes `**/*.ts`, so the leftovers of an aborted run in `test-results/` break the typecheck. Consider excluding `test-results`.

## 14. Not verified for this handover
- `test:build`: not run (no dependency or build change).
- Old stored settings: the guard now rejects coordinates that are numeric strings. The admin saves numbers (`parseFloat`, a required-number rule), but a `centerOfGravity` stored as text by an older admin would no longer move the homepage map. Not checked against live data.
- Clicking the own-place ring opens `/veranstaltung/<slug>` (the click path follows the pin's type); no test clicks it.
- **Pages to look at in a browser** (`/` and `/en`, desktop and phone):
  - scroll through the highlights: the map never leaves the area. Card 3 (no point) leaves it where it is; scrolling back to an earlier card moves it there;
  - card 4: the ring sits at the event's own place, in the "Veranstaltungsort" colour;
  - close the mission statement (phone) after scrolling to a card: the map stays at that card's place;
  - desktop: scroll to the footer: the map stays; switch the language: the map goes to the first view; make the window narrower than 720 px and wider again: the map stays at the last card's place.
