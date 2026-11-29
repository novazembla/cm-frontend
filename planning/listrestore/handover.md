# Handover: round `listrestore`

Range: `bbf772f` to `5fbbddc`, branch `staging`.
Kind: fix round (behaviour change plus test data). Plan and decisions: `planning/listrestore/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/listrestore`.

## 1. Result in one table
| | Baseline (`84d9270`, run `listrestore-wp0`) | Now (`8c78410`, run `listrestore-wp2`) |
|---|---|---|
| Normal tests passed | 2311 | 2435 |
| `[BUG]` tests failing by assertion | 8 | 8 |
| Regressions | 1 (M9-1, did not reproduce; FLAKE-10) | 0 |
| `check-bugs --final` | – | ok (5 entries in scope, all proven) |
| `typecheck`, `lint` | clean | clean |
| `npm run test:build` | OK | OK (monorepo `staging` 186f3ef7, which holds the new seed 8920ded0) |
| `npm run test:e2e` | – | OK, 23 passed |

Count check:
- `[BUG]`: 8 − 0 turned normal + 0 new open `[BUG]` tests = 8. FE-8401 and FE-8402 were opened and closed inside the round, so they are net zero.
- passed: 2311 + 1 (the M9-1 flake) + the WP1 tests turned normal + the new tests = 2435. The new tests are the jsdom tests in `test/lists/` and the page tests in `test/browser/lists/`.

Commits after the last full run (`8c78410`):
- `5fbbddc`: screenshot baselines and one changed selector in `test/browser/visual/interactive.visual.spec.ts`. Re-run: `npm run test:visual`, 131 of 131 passed.

## 2. Security
### Closed
None.
### Open
Unchanged by the round.

## 3. Closed IDs and patterns
| ID | Step | How |
|---|---|---|
| FE-8401 (events: back to the list loses the loaded pages and the place) | WP1–3 (`8c78410`) | Restore on back/forward: batched reload, card put back in place |
| FE-8402 (map's location list: the same) | WP1–3 (`8c78410`) | The same hook; the map is filtered again |
| pattern `list-restore-on-back` | WP1–3 | Row removed with the two entries |

## 4. Bugs found and fixed in steps
- **A fresh visit could keep the old scroll position.** A footer link or `router.push` from a scrolled detail page left the list scrolled (D4: a new visit starts at the top). This was suspected in WP1; the worker could not reproduce it on the new world, so no code was added for it.
- **The reviewer found three defects in the step's own new code. All were fixed before the commit, each with a jsdom test proven red:**
  - a failed or empty automatic load retried without limit;
  - the saved place was dropped when a restore was interrupted;
  - the re-placement ignored scrollbar drags.

## 5. New IDs
None open. FE-8401 and FE-8402 were opened and closed in this round.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| Plan | `bbf772f` | Approved plan, decisions D1–D5, ID scopes |
| WP0 | `84d9270` | Baseline; D6, D7 (infinite scroll); FLAKE-10 |
| WP4a | `3a1321a` | World recorded from the monorepo's new dev seed (8920ded0), restore requests in the record set; tests that copied seed data follow it |
| WP1–3 (D8) | `8c78410` | Restore on back/forward, batches of at most 300, infinite scroll up to 500, `ListMore`, rules in `docs/rules/site.md`; closes FE-8401, FE-8402 |
| WP4 | `5fbbddc` | 46 screenshots re-shot and approved by the owner |

## 7. Dependency versions
None changed.

## 8. Rule decisions and contract
The four new paragraphs in `docs/rules/site.md`:
- **Lists keep their place on the way back (D1, D2):**
  - Back or forward to the event list or the map's location list loads the pages seen before again, in requests of at most 300 items.
  - The clicked card is put back where it stood, and the map is filtered again.
  - The saved place is used once.
  - For up to 6 seconds the card is held in place while images load. Scrolling, a key or a pointer press ends this.
- **A new visit starts at the first page (D4):** a reload, a link, a menu click or a filter change starts at page 1 and the top.
- **Lists load more when they are scrolled (D6):**
  - The next page loads by itself near the end of the list, not of the page (the footer is tall), up to 500 items.
  - A failed or empty automatic load pauses loading and shows the button.
- **"Load more" stays for keyboards and screen readers (D7):**
  - While automatic loading works, the button is visually hidden but stays in the accessibility tree, and it is visible on focus.
  - A live region announces "n von m angezeigt" / "n of m shown".

**Contract:** no GraphQL document changed.
- The restore sends the existing `events` and `locations` queries with larger `pageSize` values: 50–300 for events, 20–300 for locations, with `pageIndex` aligned to the size.
- The API must accept a `pageSize` of up to 300 on both queries.

## 9. Review list of test changes (runbook §10)
- **`[BUG] ID` removed on closure:** `test/browser/lists/back-restore.spec.ts` (FE-8401, FE-8402).
- **Support, setup, fixtures or config:**
  - `test/fixtures/world/record-set.mjs`, `test/fixtures/world/recorded/*`, `test/fixtures/world/index.ts` (`byTitle` reads titles without the `AAA ` prefix);
  - `test/browser/lists/helpers.ts`, `test/lists/support.ts`.
- **Selector or setup changes with unchanged assertions:**
  - `test/e2e/helpers.ts › seedCard` (presses the now hidden button with Enter);
  - `test/browser/map/helpers.ts › pinIdOf`, `test/browser/embed/embed-code.spec.ts` (X3-2) and `test/browser/visual/interactive.visual.spec.ts` ("place chosen"): the new `AAA ` title;
  - `test/e2e/seed.ts`.
- **Assertions changed to follow the new seed data:**
  - `test/homepage/home.test.tsx`, `test/homepage/home-cards.test.tsx`: highlights `[81,111,81,59]`, with values found by id;
  - `test/locations/location-detail.test.tsx`: the title is read from the world.
- **Owner-decided behaviour changes:** the hidden "load more" button (D7) changed the event list screenshots.
- **New tests:**
  - `test/lists/*.test.ts(x)` (6 files);
  - `test/browser/lists/back-restore.spec.ts`, `test/browser/lists/infinite-scroll.spec.ts`.

To confirm by the owner: the seed-data assertion changes in `test/homepage/*` and `test/locations/location-detail.test.tsx`.

## 10. Deploy notes for the owner
- No `npm ci` is needed (the lockfile did not change), and no new environment variables.
- The frontend works with the API as it is. The new seed is test data only.
- Before going live, check that the live API answers `pageSize` 300 for `events` and `locations` in good time: there are 1000+ locations.

## 11. Flakes and noise
- FLAKE-10 (`test/browser/map/markers.spec.ts` M9-1): one failure at the baseline that did not reproduce. It did not show again in this round.
- `test:visual`: the `/veranstaltungen` and `/en/events` shots are cut at the 6000 px height cap. This is informational; they pass.

## 12. Open points for the owner
None.

## 13. Leads for the next round
- The tours keep their own back restore (`provider/ScrollStateContext*`). They could move to `hooks/useListRestore.ts`.
- Other lists with "load more" (tours, search results) could use the same hook.
- `.claude/agents/worker.md` should state the rule never to wait with `pgrep -f`, because it matches its own shell. This goes in at the close.

## 14. Not verified for this handover
- `test:build` and `test:e2e` ran at `5fbbddc` against the monorepo's `staging` (186f3ef7), so nothing about them is unverified.
- Hard back with no client cache (back after a reload of another page): covered by reasoning and by the `_app` import; not run in a page test on both bands.
- The owner checked the lists by hand in a browser and found them working. Not checked by hand: the English twins (`/en/events`, `/en/map`), and a screen reader with the live region.
