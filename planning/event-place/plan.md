# Plan: round `event-place` (website side)

Status: approved by the owner on 2026-11-27, together with the monorepo's round of the same name (decisions D1–D10 there)
Kind: upgrade (feature)
Branch: `chore/upgrade`
Partner round: `event-place` in `../cm-monorepo` on `staging`. Its plan, design and decisions are in `planning/event-place/` there. The orchestrator of that round runs this one too (owner decision D4 there; the mirror of `joint-1`).
Decisions: `planning/event-place/decisions.md`
Runbook: `docs/runbook.md`

## 1. Goal, non-goals, contract
- **Goal:** the website shows an event's full address and its own place.
  - The event suggestion page sends the full address and directions instead of free text.
  - Event pins appear on the map in their own colour; a click opens the event and flies the map to it.
  - The event page centres on the own place and shows its directions.
  - First, FE-110 is closed: lists sort with a unique tie-breaker.
- **Non-goals:** design §2 item 13 of the monorepo; any change of the API or the admin app here.
- **Contract that stays:** `docs/rules/contract.md`, except the changes in the monorepo's `planning/backlog/planned-contract-changes.md` §2. These are new event fields, the suggestion input with `fullAddress` and `directions` and without `address`, `/geojson` event features with `properties.type`, and `frontendSettings.eventPlaceTermId`.
- **Monorepo:** the API changes land there in WP1 to WP3. The documents fixture there is re-recorded after this round's last document change. API and website deploy together (D6 there).

## 2. Facts that overrule earlier documents
| Assumption | What the code says | Consequence |
|---|---|---|
| FE-110 needs an API change | the API already allows `id` in a public `orderBy` (monorepo `dao/allowlist.ts`, event and location columns) | website-only fix |
| changing `orderBy` is a document change | `orderBy` is a variable of the list queries | no fixture change for FE-110 |

## 3. Dependency map
No dependency changes.

## 4. Steps
ID blocks: WP0 `block(39)` … WP4 `block(43)`.

### WP0 Baseline
- **Kind:** groundwork
- **Changes:** none in production
- **Owns:** `scripts/test/bug-scopes.mjs` (`CURRENT_ROUND = "event-place"`, scopes `event-place-wp0…wp4`) and its repo check, if one pins the round.
- **Baseline:** `npm run verify:step` and `npm run test:visual` on `9e98214` → `work/event-place-baseline/`.

### WP1 FE-110: lists sort with a unique tie-breaker (D7 there)
- **Kind:** implementing
- **Changes:** the event list orders by `firstEventDate`, then `title_<lang>`, then `id`; the location list by `title_<lang>`, then `id`. This applies to every request of both lists: the default view and every filter.
- **Owns:** `components/modules/events.tsx`, `components/modules/locations.tsx`, `test/map/order-tiebreak.test.tsx` (the `[BUG] FE-110 ` prefix removed), `docs/known-bugs/cross-cutting.md` (entry deleted), `docs/known-bugs/README.md` (pattern row `order-without-tiebreaker` deleted), the visual baselines of the lists that change.
- **Closes:** FE-110 (pattern `order-without-tiebreaker`)
- **Test changes expected:** list screenshots, once. They are checked by the orchestrator and committed separately for the owner's later review (D10 there).
- **Contract impact:** none
- **Gate:** `npm run verify:step`, visual run
- **Undo:** `git revert`

### WP2 Event suggestion page (after the monorepo's WP1)
- **Kind:** implementing
- **Changes:** `components/modules/suggest-event.tsx`:
  - the free-text address is replaced by the address fields and rules of `suggest-location.tsx`: street, house number, postcode and city required, the postcode sent as a string;
  - a new optional directions field, at most 2000 characters;
  - the mutation sends `fullAddress` and `directions`, and no `address`;
  - de/en texts.
- **Owns:** `components/modules/suggest-event.tsx`, its locale keys, its tests and screenshots; `docs/rules/site.md` (suggestion forms), `docs/rules/contract.md`.
- **Gate:** `npm run verify:step`, visual run

### WP3 Map: event pins (after the monorepo's WP3)
- **Kind:** groundwork (design note first: how the map's sources, clustering, popups and the side panel handle a second feature type)
- **Changes:**
  - `/geojson` features with `properties.type: "event"` get their own colour (from the API: the "Veranstaltungsort" term's colour, else the API's event pin colour, D9 there);
  - a click opens the event and flies the map to the point;
  - the filters work unchanged (the API filters).
- **Owns:** the map components (named in the design note), their tests and screenshots, the mock API's geojson fixture.
- **Gate:** `npm run verify:step`, visual run

### WP4 Event page, venue page, lists (after the monorepo's WP2)
- **Kind:** implementing
- **Changes:**
  - **Event page:** with an own place, it centres on the own point and shows the full address and the directions; the venue, when linked, is shown as the organising institution.
  - **Venue page:** lists the event as today, with a note "at another place".
  - **Lists:** show the formatted `fullAddress` when set, else `address`.
  - These are new fields in the event documents: a document change, recorded in the monorepo's fixture afterwards.
- **Owns:** the event and venue page components and both route twins, `components/modules/events.tsx`, the documents they use, tests, screenshots, `docs/rules/site.md`.
- **Gate:** `npm run verify:step`, visual run

## 5. Harness changes and seams
None planned. The mock API's recorded world gains events with `fullAddress` and an own place in WP3 and WP4.

## 6. Owner questions
None open. The owner answered them in the monorepo round: D1–D10 there.

## 7. Orchestration
- **Order:**
  - WP0 and WP1 run now, before the monorepo's WP1;
  - WP2 runs after the monorepo's WP1;
  - WP4 runs after the monorepo's WP2;
  - WP3 runs after the monorepo's WP3.
- **Runs:** the test-rig lock serialises the gates of both repos.
- **Agents:** `worker`, `design-note` (WP3), `reviewer`, `runner`, as in `.claude/agents/`.

## 8. Definition of done
- [ ] every step committed
- [ ] `verify:step` RESULT OK; FE-110 closed
- [ ] screenshots committed and listed for the owner's review
- [ ] the monorepo's documents fixture re-recorded from the last commit
- [ ] handover written
