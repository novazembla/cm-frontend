# Handover: round `deps-2`

Range: `7af2444` to the closing commit, branch `chore/upgrade`.
Kind: upgrade (with owner-requested changes). Plan and decisions: `planning/deps-2/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/deps-2`.

## 1. Result in one table
| | First gate of the round (`deps-2-wp2`) | Now (`deps-2-wp1`, on `feff933`) |
|---|---|---|
| Normal tests passed | 1437 | 1444 |
| `[BUG]` tests failing by assertion | 150 | 150 |
| Regressions | 0 | 1 load timeout (FLAKE-4), see below |
| `check-bugs` | ok | ok (105 entries, all proven) |
| `typecheck`, `lint` | clean, no errors | clean, no errors |
| `npm run test:build` | not run in this round | not run in this round |
| Screenshots | – | 47 changed shots approved by the owner and copied as baselines; `test:visual` on the new baselines: 122 passed, 0 failed |

The `deps-2-wp1` gate ended `RESULT: FAILED` on one jsdom test: `test/events/event-list.test.tsx › event list: German shows the heading, the count of the answer and the first 50 cards, with 'load more' below` timed out at 5 s while the machine was loaded (load average about 11). The step does not touch it. The full jsdom layer, run alone straight after, passed (1018 passed, 91 `[BUG]` failing, 0 other). Recorded as FLAKE-4 in `docs/testing/flaky-tests.md`; the gate result stays failed on record.

The +7 passed are the new tests of WP1 (SG-5, SG-6 on two bands, the jsdom guard of the settle wait).

Commits after the last full run: the 47 baselines (screenshots only; `test:visual` afterwards: 122 passed); `daf0e3e` and `08a1126` are the owner's (docs and backlog only).

## 2. Security
Unchanged by the round.

## 3. Closed IDs and patterns
None from the list.

## 4. Bugs found and fixed in steps
- **Spiderfy legs off their bubble** (recorded as FE-3201 while the step ran, deleted with the fix): after the click's small zoom-out a place five metres away joined the cluster, the bubble read 3 at the centroid while 2 legs stayed at the old point. Red first: `test/browser/map/spiderfy.spec.ts › spiderfy around its bubble SG-6 …` failed with "the legs' middle is off the bubble's centre — Expected ≤ 3, Received 17.3" (desktop), 17.8 (mobile).
- **Spiral legs over the bubble and each other** (FE-3202, likewise): red first `spiderfy geometry SG-5 …` failed with "leg 1 clear of the bubble — Expected ≥ 40, Received 14.5".
- **Legs that never open after a second click during the camera move** (found by the review, before commit): the wait took the previous move's `moveend`. Red first: the jsdom case `test/map/map-services.test.ts › cluster detail: legs wait for the camera to settle opens once, on the moveend that carries its token, not on one that ends another move` failed by assertion against the untagged wait. No page test: the timing could not be made deterministic.

## 5. New IDs
None.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | `7af2444` | plan, decisions, bug scopes; decided `deps` leads removed |
| WP2 | `59196f2` | suggestion forms check emails with yup 1's own rule (D2) |
| WP3 | `dacf341` | react-icons 5.7.0 (D3) |
| WP3b | `20ba629` | share on Bluesky instead of X (D6); Bluesky profile links a lead (D7) |
| D8 | `ccd7374` | image credits read "© <credit>" in both languages |
| WP1 | `feff933` | spiderfy: legs open for the bubble drawn after the camera stops; wider spiral; no-canvas shots dropped (D1) |
| WP4 | closing commit | 47 screenshot baselines (owner-approved) and this handover |

## 7. Dependency versions
| Package | Before | After |
|---|---|---|
| react-icons | 5.3.0 | 5.7.0 |

## 8. Rule decisions and contract
- No GraphQL document changed; no contract change.
- Visible changes (round decisions): emails in the suggestion forms are checked by yup 1's rule (D2); the share button shares on Bluesky (D6); image credits read "© <credit>" (D8); a cluster opens one leg per place of the bubble shown after the camera stops, the spiral is wider (D1).
- Monorepo: the credit seed without a prefix is done there (D8); a Bluesky profile field in the suggestion forms is a lead, planned with the monorepo (D7, `planning/backlog/leads.md`).

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: none (FE-3201, FE-3202 were opened and closed inside WP1).
- support, setup, fixtures or config: `test/browser/map/helpers.ts` (`spiderfy()` takes `legCount`, returns the bubble shown after the camera stops, waits for the map), `test/fixtures/world/recorded/*.json` (credits without a prefix, D8).
- rewritten at behaviour level: `spiderfy.spec.ts` SG-1 (two legs opposite → three legs 120° apart, D1), SG-3 (new spiral model, gap 22 → 32 px).
- owner-decided behaviour changes: `spiderfy.spec.ts` SG-4 and `spiderfy.visual.spec.ts` (3 legs, D1; no-canvas variants and their six baselines removed, D1); `validation-edge-cases.test.tsx` (D2); `share-icons.test.tsx`, `location-share.test.tsx` (D6); `event-detail`, `location-detail`, `tour-pages`, `content-page-content`, `uploads`, `uploads-timing` (D8).
- new tests: `spiderfy.spec.ts` SG-5, SG-6; `map-services.test.ts` (settle wait, 5 cases).
- Screenshots: 47 baselines replaced by the run's shots after the owner's approval (content, events, forms, interactive, shell, spiderfy specs).

To confirm by the owner: whether D2, D6 or D8 should become rules in `docs/rules/site.md` (today recorded as round decisions only).

## 10. Deploy notes for the owner
- Nothing to configure. `twitterHandle` is no longer read from the config.
- Look at in a browser: `/karte` and `/en/map` (click the group of places at one address, at a high zoom and from further out; also click it twice quickly), an embedded map, a location and an event page (credit line, share on Bluesky).
