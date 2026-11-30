# Plan: round `highlights`

Status: approved by the owner on 2026-11-29 (answers in the question file; the owner asked the round to run unattended)
Kind: upgrade (fixes; one contract change with the monorepo)
Branch: `staging`
Decisions: `planning/highlights/decisions.md`
Runbook: `docs/runbook.md`

## 1. Goal, non-goals, contract
- **Goal:** the homepage's highlights never move the map to a place that is not there. A card without a point (a location without coordinates, an event with no venue and no own place, a tour whose first stop has none) is not drawn on the map and does not move it. While such a card is active, the map stays on the previous card's place. The map functions that move it (`panTo`, `moveTo`) and the highlight layer ignore a missing point for every caller. An event with its own place is highlighted at that place, in the colour of its own pin. Without an own place it uses its venue, as the event page does.
- **Non-goals:**
  - no change to where the map switches between cards (D2);
  - every highlight with a point stays drawn at once (D3);
  - no change to the cards themselves.
- **Contract that stays:** `docs/rules/contract.md`; the GraphQL documents stay as they are. `homepage.highlights` is a JSON value. WP2 reads three more fields of its event entries: `hasOwnPlace`, `lat`, `lng`. This is a payload change with the monorepo (D4).
- **Monorepo:** partner change in `packages/api/src/schema/homepage.ts`: the event entries of `highlights` also carry `hasOwnPlace`, `lat` and `lng`. WP2 reads them only when they are there, so the two sides can be deployed in either order. Seed: the monorepo decides whether "Event: homepage highlight" gets an own place. Reported to it: in the dev seed, the location "AAA Location: two paragraph description" has no coordinates, although the owner says locations always have one.

## 2. Facts that overrule earlier assumptions
- **Assumed:** the event card without a place moves the map to Baitz.
  - **What the code does:** the event card already gets no place and leaves the map where it is. The location card before it has `lat`/`lng` = `null`. The homepage builds a place for it anyway. `CultureMap.panTo` lets `null` through (`isNaN(null)` is false). maplibre then goes to 0,0, which `maxBounds` clamps to the south-west corner of the map's bounds, near Baitz.
  - **Consequence:** WP1 fixes the homepage and the shared guard.
- **Assumed:** only two of five highlights are drawn, which looks like a bug.
  - **What the code does:** in the recorded seed, the tour's first stop is location 81, the same place as card 1. Card 2 has no coordinates, and the event has neither a venue nor an own place. That leaves two points: 81 and Friedrichsfelde Palace. The off-screen pin at 0,0 is removed in WP1.
  - **Consequence:** no further change. With WP2 and a seeded own place, the event becomes a third point.

## 4. Steps

### WP0 Baseline
- **Changes:** none in production. `CURRENT_ROUND = "highlights"`; scopes `highlights-wp1: block(87)` and `highlights-wp2: block(88)` in `scripts/test/bug-scopes.mjs`.
- **Baseline:** `CM_TEST_RUN_ID=highlights-wp0 npm run verify:step` → counts and bug report into `work/highlights-baseline/`.

### WP1 No map move to a missing point
- **Kind:** implementing
- **Changes:**
  - `pages/index.tsx`: a highlight counts as a place only with finite `lat` and `lng`, in all three branches (location, event venue, tour first stop). Otherwise its `placeByCard` entry is `null` and it goes to no `setHighlights` entry. Both scroll paths (the desktop `onScroll` and the phone carousel) keep skipping `null`.
  - `services/CultureMap.ts`: `panTo` and `moveTo` return without moving for a non-finite `lng`/`lat`. `panOrMoveTo` therefore does the same, and its first-call flag stays unset until a real move happens. `setHighlights` drops a highlight without finite coordinates instead of drawing it at 0,0.
- **Owns:**
  - `pages/index.tsx` (no route twin; the English homepage is the same file);
  - `services/CultureMap.ts`;
  - `test/homepage/home.test.tsx`;
  - `test/app-shell/culture-map-geometry.test.ts` (or a new `test/map/culture-map-missing-point.test.ts`);
  - `test/browser/content/home.spec.ts`;
  - `docs/rules/site.md` (new rule "Homepage highlights on the map").
- **Tests (red first on today's code, by assertion):**
  - jsdom `home.test.tsx` › "shows the highlights on the map…": ids `[81, 111, 81, 59]` → `[81, 81, 59]`. This is an assertion change under D1.
  - jsdom: a tour whose first stop has no coordinates, and an event venue without coordinates, are left out.
  - jsdom (CultureMap unit): `panTo`, `moveTo` and `panOrMoveTo` with `null`/`NaN` do not call the map's `panTo`; `setHighlights` gets no feature for such an entry.
  - Page test, desktop band, German. Browser-only reason: scroll layout. Scroll to card 2, then card 3: the map centre stays at card 1's point (not the bounds corner). Then scroll to the tour card: the map moves to its first stop. Measure after the page stands still.
  - Page test, phone band: the same through the carousel.
- **Keeps:** H1-5, H2-2, H2-5, H3-2 and the rest of `home.spec.ts`, `home-cards.test.tsx`, the event, location and tour tests that pan (`test/events/`, `test/locations/`, `test/tours/`, `test/embed/map-point-navigate.test.ts`, `test/app-shell/map-geolocation.test.tsx`).
- **Test changes expected:** the one assertion above (D1). Nothing else.
- **Contract impact:** none.
- **Gate:** `CM_TEST_RUN_ID=highlights-wp1 npm run verify:step`.
- **Undo:** `git revert <commit>`.

### WP2 An event highlight at its own place
- **Kind:** implementing
- **Changes:**
  - `hasOwnPoint` and `getOwnPinColor` move from `components/modules/event.tsx` into a shared helper under `utils/`. The event page imports them, and its behaviour is unchanged.
  - `pages/index.tsx`: an event card whose entry has an own point (the same test as the event page: `hasOwnPlace` true, numeric `lat`/`lng`, not 0,0) is highlighted at that point with `type: "event"` and the event's id. Its colour is the event's own pin colour from the map's data. When the data arrives after the page (`cultureMap.baseData`), the colour is looked up again without moving the map. The fallback is the venue's colour, else the default. Without an own point, the venue rule of WP1 applies. The card's place in `placeByCard` is that point, so scrolling to it moves the map there.
- **Owns:**
  - `pages/index.tsx`, `components/modules/event.tsx` (import only), the new helper under `utils/`;
  - `test/homepage/home.test.tsx`;
  - `docs/rules/contract.md` (the highlights' event fields);
  - `docs/rules/site.md` (the rule from WP1 gets the own place).
- **Tests (jsdom, red first):**
  - own place first, venue ignored;
  - flag off with coordinates set → venue;
  - own pin colour from the map data;
  - colour taken after `baseData` resolves;
  - fallback to the venue colour, then the default colour;
  - scrolling state: `placeByCard` holds the own point.
  - The event page's own-place tests (`test/events/event-place-page.test.tsx`) stay green unchanged.
- **Keeps:** everything from WP1, `test/events/`.
- **Contract impact:** D4. The monorepo adds `hasOwnPlace`, `lat` and `lng` to the event entries of `highlights`. Both sides are deployed together. Until the monorepo ships, the site behaves as after WP1.
- **Gate:** `CM_TEST_RUN_ID=highlights-wp2 npm run verify:step`.
- **Undo:** `git revert <commit>`.

### WP3 Re-centring and the space outside the cards (follow-up, D6, D7)
- **Kind:** implementing
- **Changes:** `pages/index.tsx`:
  - (D6) the page remembers the place a card last moved the map to (both layouts). When the map effect centres the map again (the mission statement is closed or opened below 720 px, the window crosses a breakpoint), it goes to that place, with the offsets of the new state, instead of the first view. Before any card has moved the map, the first view stays (also on the first render and on the breakpoint flip at mount).
  - (D7) the desktop scroll handler keeps the last active card when no card is in its window, instead of taking card 1.
- **Owns:** `pages/index.tsx`, `test/browser/content/home.spec.ts`, `docs/rules/site.md` (the paragraph "Homepage highlights on the map").
- **Added after the review:** one active-card index for both layouts; a language switch resets the remembered card (D8); `test/homepage/home.test.tsx` owned for the setup of one test (layout for D7, descriptors restored).
- **Tests (page tests, red first; browser-only reason: layout, scrolling, the real map):**
  - phone: scroll the carousel to a card with a point other than card 1, then close the mission statement. The map stays at that card's place and does not go back to the first view;
  - desktop: scroll to the last card with a point, then to the end of the page (the footer). The map stays at that card's place;
  - desktop: the page opened near the top, before any card is in the window, does not move the map.
- **Keeps:** all of `home.spec.ts` (H1-2 closes the mission statement), `test/homepage/`.
- **Contract impact:** none.
- **Gate:** `CM_TEST_RUN_ID=highlights-wp3 npm run verify:step`.
- **Undo:** `git revert <commit>`.

### WP4 The world from the monorepo's new seed (follow-up, owner approved the timing)
- **Kind:** implementing (test data)
- **Changes:** none in production.
  - Re-record `test/fixtures/world/recorded/` from the monorepo's local `staging` (`highlight-place`: homepage highlight events carry `hasOwnPlace`/`lat`/`lng`; the seed's homepage highlights are: location 81, location 111 (now with a point), "Event: no location (address only)" (no point), "Event: homepage highlight" (own place), the tour, `filler-30`, the expired event).
  - Adapt the tests that read the seed: the homepage card helper learns the event's own place.
  - Add a page test for the own-place highlight.
  - Re-shoot the screenshots the new seed changes, for the owner's review.
- **Owns:** `test/fixtures/world/recorded/`, `test/fixtures/world/record-set.mjs` (only if a new variable set is needed), `test/browser/content/helpers.ts` (`homeCards`), `test/browser/content/home.spec.ts`, `test/homepage/`, any test file the new seed breaks (data-driven setup or expected seed values only, listed in the handover), screenshot baselines after the owner's approval.
- **Test changes expected:** seed-driven expected values (ids, counts, titles) follow the recording, like a snapshot update approved with the re-record; setup changes keep each test's intent. A failure that is not explained by the seed is a finding.
- **Gate:** `verify:step`; `test:visual` with the review page; `test:e2e` against the monorepo's local `staging`.
- **Undo:** `git revert <commit>`.

## 6. Owner questions
Answered in `work/highlights-questions.md`:
- Q1 (a): skip every card without a point.
- Q2 (b): the switching point stays as it is.
- Q3 (c): all highlights with a point stay drawn.
- Q4 (a): own place in this round, with the monorepo.
- Q5 (a): shared guard.
- Q6 (a) and Q7 (a), asked at the handover: WP3 (D6, D7).

## 7. Orchestration
- WP1, then WP2, one after the other (both own `pages/index.tsx`). One `worker` per step, one `reviewer` per step, gate alone.
- No screenshots change: the homepage shots do not show the moved map or a pin at 0,0. The pages to look at by hand go into the handover.
- `test:build` is not needed (no dependency or build change). `test:e2e` runs once at the end against the monorepo's `staging`, after its part has landed if it is there by then.

## 8. Definition of done
- [ ] WP1 and WP2 committed, each gate `RESULT: OK`, 0 regressions; bug report = baseline
- [ ] `check-bugs --final`, `security-view --check`
- [ ] the assertion change on the handover review list (D1)
- [ ] rules in `docs/rules/site.md` and `contract.md`
- [ ] handover with the monorepo request and the pages to check by hand
