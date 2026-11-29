# Plan: round `listrestore`

Status: approved by the owner on 2026-11-29
Kind: upgrade (fixes)
Branch: `staging` (commits per step, as in earlier rounds)
Decisions: `planning/listrestore/decisions.md`
Runbook: `docs/runbook.md`

## 1. Goal, non-goals, contract
- **Goal:** infinite scroll on both lists up to 500 items (D6, D7); going back (browser back or forward) to the event list (`/veranstaltungen`, `/en/events`, with or without a filter in the address) or the map's location list (`/karte`, `/en/map`, with or without a filter) shows every item that was loaded before the visitor left, and puts the item they clicked back where it was on the screen. Then re-record the test world from the monorepo's new dev seed (feature locations renamed to `AAA Location: …`), re-shoot every screenshot, and hand the changed ones to the owner.
- **Non-goals:** no visible page number in the address; a fresh visit, a reload or a filter change starts at page 1 (D4); no change of sort orders, default filters or GraphQL documents; tours (all tours load at build time, no "load more").
- **Contract that stays:** `docs/rules/contract.md`; the `events` and `locations` documents are unchanged. Only the variable values change on the way back: `pageIndex`/`pageSize` batches of at most 300 items. The API clamps `pageSize` at 500 (monorepo `maxPageSize`), so 300 is inside its range.
- **Monorepo:** its round changes the dev seed only (feature location titles). This round re-records from the `staging` commit it names. No contract change in either direction.

## 2. Facts that overrule earlier assumptions
| Assumption | What the code says | Consequence |
|---|---|---|
| Both lists load 50 per page | events 50 (`events.tsx › initialQueryState`), locations **20** (`locationsShared.ts › locationsInitialQueryState`) | the restore works in units of each list's own page size |
| Next's `scrollRestoration` handles the back scroll | the lists load on the client only (no list data in static props); Next restores against a page that is still short | the list restores its scroll itself, after the restored items are drawn |
| The page tests can answer any `pageSize` | the mock replays exact variables only (`test/fixtures/world/lookup.mjs`) | every restore request a test sends needs an entry in `record-set.mjs` and a recording |
| Event cards have an anchor | location cards have `data-id` (`CardLocation`), event cards (`ListedEvent`) have none | an anchor attribute is added to the event card |

## 3. Behaviour (rule, goes into `docs/rules/site.md`)
**Lists keep their place on the way back.** When the visitor leaves the event list or the map's location list and comes back with the browser's back or forward button, the list shows as many items as before and the item they last clicked stands where it stood, or, without a clicked item, the page stands at the same scroll position. The list loads these items again in requests of at most 300. A new visit, a link to the list or a changed filter starts with the first page.

Mechanics (detailed in the WP2 design note):
- per history entry (Next's `history.state.key`), in `sessionStorage`: the number of loaded items, the clicked item's id and its distance from the top of the viewport, and `scrollY` as a fallback;
- on the way back: requests cover `[0, n)` with the greedy rule "at offset p take the largest size s ≤ min(300, n − p), a multiple of the page size, with p divisible by s", so `pageIndex = p / s` is exact and nothing beyond `n` is loaded (n = loaded count rounded up to whole pages; the last page may be short);
- the list is drawn and scrolled after every batch has answered; "load more" goes on from there with the normal page size;
- on the way back, the filter effect skips only its `refetch` of page 0; the rest of its block (in the locations list: the map's ids, event pins, the filtered view) runs as before, so the map comes back filtered;
- "load more" always sends its `pageSize` explicitly (`fetchMore` otherwise reuses the query's current variables, which after a restore could be `pageSize 150` and leave a gap);
- the Apollo cache keeps merged lists across client navigation (keyed by `where` and `orderBy`), so a mount **without** going back trims or evicts the field and starts at page 1;
- the design note picks the request path (`fetchMore`, or `client.query` with `network-only`), and the WP1 request assertions follow that choice;
- on `@mobile`, the drawer (`MainContent`, keyed by `asPath`) must be open when the anchor is scrolled to.

## 4. Steps

### WP0 Baseline and scopes
- **Kind:** groundwork, no production change
- **Owns:** `scripts/test/bug-scopes.mjs` (`CURRENT_ROUND = "listrestore"`, scopes `listrestore-wp1` = `block(84)`, `-wp2` = `block(85)`, `-wp3` = `block(86)`)
- **Baseline:** `CM_TEST_RUN_ID=listrestore-wp0 npm run verify:step` and `npm run test:build` → `work/listrestore-baseline/`

### WP1 Red tests for going back (tests first)
- **Kind:** implementing (tests and recording only)
- **Changes:** none in production
- **Owns:** a new page-test spec `test/browser/lists/back-restore.spec.ts`; `test/fixtures/world/record-set.mjs` (restore entries: events first load `pageIndex 0, pageSize 150` de/en; locations map page `pageIndex 0, pageSize 60` and `pageSize 100` de/en; one filtered list of each kind); `test/fixtures/world/recorded/*` (recorded from the current `staging`); `docs/known-bugs/events.md`, `docs/known-bugs/locations.md`
- **First, a finding run on `staging` (report only):** going back on each list: how many cards, which requests are sent, the scroll position, the drawer state on `@mobile`. The tests below are classified (red `[BUG]` or green normal) from this run, not from a guess.
- **Tests pick cards by position and `data-id`, never by title** (the seed change renames and reorders feature locations).
- **Tests (page tests: real routing and the window scroll across a client-side navigation are browser-only):**
  - events, German, `@desktop` and `@mobile`: load more twice (103 items), open the 70th event, go back → 103 cards, that card in view at its old offset (± a few pixels), the restore requests sent as one `pageSize 150` request;
  - locations, German, `@desktop` and `@mobile`: load more twice on `/karte` (60), open the 45th, go back → 60 cards, card in place;
  - one filtered address of each (`/veranstaltungen/<filter>`, `/karte/<filter>`);
  - English route twins once each (`/en/events`, `/en/map`);
  - a fresh visit (a link to the list) after loading more shows one page; a changed filter after going back starts at page 1 (classified by the finding run);
  - `@mobile`: the drawer is open after going back;
  - a reload after loading more starts at page 1 (D4).
- **Bugs:** `[BUG] FE-8401` (events) and `[BUG] FE-8402` (locations), with a `**Pattern:**` bullet (the copied listing code), red by assertion
- **Rig:** the recording takes the test-rig locks and port 4599 (`record-world.mjs`) from a clean `staging` worktree; the monorepo session is told before and after.

### WP2 Restore the lists (design note first)
- **Kind:** groundwork (design note), then implementing
- **Changes:** a shared hook (e.g. `hooks/useListRestore.ts`) for saving and restoring per history entry, the batch planner as a pure function, the use in `components/modules/events.tsx` and `components/modules/locations.tsx` (listing only, not `type="embed"`), an anchor attribute on `components/ui/ListedEvent.tsx`, and the filter effects not refetching over a restored list; rule text in `docs/rules/site.md`
- **Owns:** the files above, jsdom tests (`test/lists/`): the batch planner; a list of about 1000 items sends its batches in order, the merge has no gaps, the list is drawn after the last batch; restore then "load more" continues without a gap; the WP1 spec (renames only)
- **Keeps, added:** a map test that the filtered map (ids, event pins) is back after going back to a filtered `/karte/<filter>`
- **Closes:** FE-8401, FE-8402 and the pattern row
- **Keeps:** `test/events/*`, `test/map/locations-filter.test.tsx`, `test/locations/*`, `test/browser/events/*`, `test/browser/map/*`, `test/browser/content/back-links.spec.ts` (the tours' own restore)
- **Contract impact:** none (same documents, other `pageSize`/`pageIndex` values)
- **Gate:** `npm run verify:step`; `test:visual` of the event list and the map

### WP3 Infinite scroll (D6, D7)
- **Kind:** implementing (the WP2 design note covers it)
- **Changes:** in both listings, the next page loads when the end of the list comes near the viewport (an `IntersectionObserver` on a marker after the last card, not the page end: the footer is tall), up to 500 items; the "load more" button is visually hidden while that works, stays for screen readers, shows on keyboard focus, without `IntersectionObserver` and from 500 on; a live region announces "<n> of <total> shown"; `pageSize` always explicit; the restore (WP2) works with lists up to and beyond 500 (batches 300 + 200 …); rule text in `docs/rules/site.md`
- **Owns:** `components/modules/events.tsx`, `components/modules/locations.tsx`, the WP2 hook or a sibling, jsdom tests (`test/lists/`: the observer triggers one request at a time, stops at 500, the button's states), page tests in `test/browser/lists/` (scrolling to the list end loads the next page on `@desktop` and `@mobile`, the footer stays reachable after 500)
- **Keeps:** the load-more tests in `test/events/events-filter.test.tsx` and `test/map/locations-filter.test.tsx` (the button stays in the accessibility tree; a test that needs it visible is reported)
- **Contract impact:** none
- **Gate:** `npm run verify:step`; `test:visual` of the event list and the map

### WP4 New seed: re-record, re-shoot (monorepo seed commit `8920ded0`, once on `staging`)
- **Kind:** implementing (fixtures, tests that name seed titles or count seed events, screenshots); the restore entries of WP1 are recorded here, before the WP2 gate if the seed is on `staging` by then
- **Changes:** none in production
- **Owns:** `test/fixtures/world/recorded/*`, test files that assert renamed location titles (found by the step), e2e helpers that name them, `test/browser/__screenshots__/**` (only after the owner's yes)
- **Steps:** record from the named commit; `check-fixtures --strict`; gate; `npm run test:e2e` against that commit; `npm run test:visual` (all 131 shots plus any new ones); a review page of every changed shot → owner; approved shots copied in, the specs run once more.
- **Gate:** `npm run verify:step`, `test:e2e`, `test:visual` green after the approved updates; `npm run test:build`

## 5. Harness changes and seams
| File | Change | Why | Smoke test |
|---|---|---|---|
| `test/fixtures/world/record-set.mjs` | restore entries (see WP1) | exact-variable replay | WP1 specs reach the mock without "no recorded answer" |

No production seam.

## 6. Owner questions
Answered on 2026-11-29 (D1–D5): option A batched at ≤ 300 items; history only; fix now; re-record and re-shoot after the seed change; only back and forward restore (a reload and a fresh visit start at page 1).

Defaults by analogy (applied unless the owner objects):
- the anchor is the last clicked item; without one, the old `scrollY`;
- while the batches load, the list shows the normal loading state, then everything at once;
- if a restore request fails, the list falls back to the first page and the normal error handling.

## 7. Orchestration
- The monorepo session is told before the baseline and every recording, gate or `test:visual` takes the locks (its Testcontainers run checks the lock folders).
- Order (owner, 2026-11-29: WP1, WP2 and WP3 run as one step with one gate and one commit, D8): WP0 → WP4's recording (seed `8920ded0`, with the restore entries the design note names; the tests the new seed breaks are fixed with it) → WP1+2+3 (the WP1 red tests, proven red on the old code by the worker's runs, then the restore and infinite scroll; one `verify:step`) → WP4's re-shoot (`test:visual`, owner review).
- One working agent at a time; recordings, gates and `test:visual` run alone and under the rig locks, announced to the monorepo session.

## 8. Definition of done
- [ ] every step committed, each with its closed IDs
- [ ] `npm run verify:step` RESULT OK, 0 regressions; bug report = baseline (FE-8401/8402 opened and closed)
- [ ] `check-bugs --final`, `security-view --check`, `npm run test:build`, `test:e2e`
- [ ] every changed screenshot approved by the owner on the review page
- [ ] the rule in `docs/rules/site.md`
- [ ] handover written
