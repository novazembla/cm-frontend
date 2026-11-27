# Handover: round `joint-1`

Range: `f2dba1e` to `d67cd25` (plus the handover commit), branch `chore/upgrade`. The commits `4b82a09` and `8b18b68` in that range belong to round `ics`, which was open at the same time (`ics` D19).
Kind: upgrade (features and fixes). Plan and decisions: `planning/joint-1/`. Runbook: `docs/runbook.md` §4 step 9.
Partner round: the monorepo's `joint-1` on `staging` (`7fed5526` to `2ff3da13`), with its own handover in `planning/joint-1/handover.md` there. Both were run unattended by one session on the owner's word (D7).
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/joint-1`.

## 1. Result in one table
| | Baseline (`f2dba1e`) | Now (`f5d261f`) |
|---|---|---|
| Normal tests passed | 1515 | 1644 at `d478fee`, plus 3 browser checks in `d67cd25` (not in a full run) |
| `[BUG]` tests failing by assertion | 152 | 132 |
| Regressions | – | 0 |
| `check-bugs --final` | – | 0 errors, 96 entries, all proven |
| `typecheck`, `lint` | clean, 32 warnings | clean, 32 warnings (no new warnings) |
| `npm run test:build` | OK | OK |
| `test:visual` | – | all shots of the round approved by the owner and committed in `d67cd25` (§12, Q8); forms, events and interactive specs 49 passed after the update |

Count check:
- `[BUG]`: 152 − 10 (FE-3501 and FE-3601..3603 closed) − 18 (FE-101..109, two bands each) + 8 (new in WP0) = 132.
- Totals (passed + `[BUG]`): 1515 + 152 = 1667 before, 1644 + 132 = 1776 now, so 109 new tests (8 of them `[BUG]` in WP0, closed in WP1; 10 in the owner-review fixes).
- Passed: 1515 + 20 baseline `[BUG]` tests turned normal (FE-3501 ×2, FE-101..109 ×18) + 109 new = 1644.

Commits after the last full run, and what was re-run for them:
- The last gate (`joint-1-wp2c`, RESULT OK, 0 regressions) ran on exactly `d478fee`. `test:build` ran on `f5d261f`; the later commits change no build-time code.
- `d67cd25` (the counter's layer, place and red; the approved baselines): the owner skipped the full run. Re-run: typecheck, lint (no new warnings), `test/suggestions/field-limits.test.tsx` (39 passed), `test/browser/forms/limits.spec.ts` on desktop (7 passed, 3 of them new and red first), the visual specs for forms, events and interactive (49 passed after the baseline update). The next round's baseline gate covers the rest.

## 2. Security
### Closed
None.
### Open
Unchanged by the round; see `docs/known-security-issues.md` (generated).

## 3. Closed IDs and patterns
| ID | Step | How |
|---|---|---|
| FE-3501 | WP1 | `htmlToText` gives every paragraph end and line break its line break |
| FE-3601 | WP1 | plain text from HTML puts one space at each block start and end, line break and table cell |
| FE-3602 | WP1 | one pure string implementation on server and browser; entities decoded the same way |
| FE-3603 | WP1 | the cut works across line breaks |
| FE-101..FE-109, pattern `nav-page-without-seed` | WP2 | the monorepo seed now has the pages the navigation links to (monorepo `9d1925bf`); the re-record brought them in |

## 4. Bugs found and fixed in steps
- WP2: the suggestion-form counter never turned red. The theme has no badge recipe, so `colorPalette` styled nothing. The colours are now set on the counter. Red first: `test/browser/forms/limits.spec.ts › event suggestion form limits the counter changes its colour above 2000 characters`.
- WP1 review: nested lists, a list after text, a `<br>` with attributes and table cells still ran words together, and a short entity table left `&deg;` and the like raw. All fixed, with tests in `test/app-shell/html-helpers-server.test.ts`.

- Owner review: the event list's desktop date range read "Bis11.4.2030" (no space after the label; old code in `components/ui/ListedEvent.tsx`, the shot showed it after the re-record). Fixed. Red first: `test/events/listed-event-range.test.tsx`.

## 5. New IDs
FE-3601, FE-3602 and FE-3603 were opened in WP0 and closed in WP1. None are open.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | `f2dba1e` | plan and decisions |
| WP0 | `75849f9` | baseline; tests first; `record-world.mjs` accepts the monorepo's main checkout (D8); new FE-3601..3603 |
| WP1 | `1b32caa` | plain text from HTML keeps its word breaks (D5); closes FE-3501, FE-3601..3603 |
| WP2 | `f5d261f` | event query (+ `address`, venue term fields); world re-recorded from monorepo `staging` `60d17b12`; venue address in the calendar; Bluesky; the venue's accessibility terms; suggestion-form limits; closes FE-101..109 |
| review | `d478fee` | owner review: the description counter sits inside the field as plain gray or red text; "Bis 11.4.2030" on the event list; backlog `event-order.md`; FE-110 text |
| review | `d67cd25` | owner review 2: the counter above the focused field, 4 px from the bottom, the last line above it, the error red; new shot `location-form-counters`; all approved baselines (also round `ics`'s five event shots) |

## 7. Dependency versions
None changed.

## 8. Rule decisions and contract
**For visitors (rules in `docs/rules/site.md`):**
- **D5:** card and teaser text keep their word breaks: "Lorem ipsums sit amed. Dolor emus temus." Meta descriptions keep their line breaks.
- **D1:** the venue page links Bluesky. A stored Twitter link is not shown. The venue suggestion form asks for Bluesky (any URL).
- **D4:** an event without accessibility terms of its own shows its venues' ones, each once, on the event page. The filters still look at the event's own terms.
- **D9:** the suggestion-form descriptions take at most 2000 characters and show a counter inside the field at its bottom right, above the field also while it has the focus, gray within the limit and in the error text's red above it, with no background; the last line of text ends above it (D11, owner review). The event's organiser and address stop at 500 characters.
- The calendar entry's location now holds each venue's address (`ics` D7). D10 is the orchestrator's call: a venue the location text already names keeps its address lines.

**Contract** (monorepo `planning/backlog/planned-contract-changes.md`, now "Done"):
- C-a: `frontendSettings+event` selects `locations { address terms { taxonomyId iconKey } }`. Additive. Monorepo `829c13fa` loads the address. `documents.json` was re-recorded from `f5d261f` (monorepo `2ff3da13`).
- C-b: `socialMedia.bluesky` replaces `twitter`. No document change.
- **Deploy both sides together.**

**Process:** D8: `record-world.mjs` records from the monorepo's main checkout or a worktree (`docs/testing/README.md`).

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure:
  - `test/app-shell/html-helpers.test.ts`, `html-helpers-server.test.ts`, `card-description.test.tsx` (WP1);
  - `test/browser/world/missing-pages.spec.ts` (WP2; its list and comment now state that the linked pages exist).
- Support:
  - `test/suggestions/helpers.tsx › errorOf` picks the error text among several `aria-describedby` ids. No assertion changed.
  - `scripts/test/bug-scopes.mjs` gets the round's scopes.
  - `test/fixtures/world/recorded/*` re-recorded; `check-fixtures --strict` OK.
- Owner-decided behaviour changes:
  - `test/fixtures/world/world.test.ts`: the main checkout is now accepted (D8).
  - `test/suggestions/location-form.test.tsx`: the payload sends `bluesky`, not `twitter` (D1, D2).
  - `test/locations/location-detail.test.tsx`, the social links: bluesky shown, a stored twitter not shown, on both route twins (D1, D2).
  - `test/events/event-detail-page.test.tsx`: "an event without such terms" now uses an event without a venue; `event-1-date` shows its venue's icons (D4).
  - `test/events/ics.test.ts`: a venue named by the location text keeps its address lines (D10).
- New tests:
  - `test/app-shell/html-helpers-server.test.ts`, `card-description.test.tsx`;
  - `test/scripts/record-world-checkout.test.ts`;
  - `test/events/format-address.test.ts`, `event-accessibility-terms.test.ts`;
  - `test/suggestions/field-limits.test.tsx` (plus the counter's place and look, owner review);
  - `test/events/listed-event-range.test.tsx` (owner review);
  - `test/browser/forms/limits.spec.ts`: the counter stays visible on focus, the last line ends above it, its red is the error text's (owner review);
  - `test/browser/visual/forms.visual.spec.ts`: shot `location-form-counters` (owner's request).
  - `test/browser/forms/limits.spec.ts`;
  - cases in the files above.

Confirmed by the owner: D10 (§12, Q9).

## 10. Deploy notes for the owner
- No `npm ci` needed: the lockfile is unchanged.
- Deploy together with the monorepo's `staging` up to `2ff3da13`:
  - the event page asks for `locations.address`; an older API answers `null`, so the calendar simply has no address;
  - the venue page reads `socialMedia.bluesky`;
  - the admin app must offer the Bluesky field at the same time.
- No data migration. Stored Twitter values stay in the data, hidden.

## 11. Flakes and noise
- None in the frontend gates.
- In the monorepo gates: FLAKE-15 (seen again) and FLAKE-20 (new). See its handover.

## 12. Open points for the owner
### Q8 Screenshots of round `joint-1` (frontend)
- **Answer (owner, 2026-11-27):** approved after two review passes; committed in `d67cd25`. The event list's order still moves between recordings (backlog `planning/backlog/event-order.md`); the owner approved the shot as recorded.
- This also settles round `ics`'s screenshot question: its five event shots (event page desktop, mobile, English; export dialog desktop, mobile) were on the same review page and are committed with the round's baselines.

### Q9 D10, the calendar address when the location text names the venue
- **Context:** the first version left a venue out of the calendar `LOCATION` entirely when the event's "Veranstaltungsort" text already named it, so its address was lost exactly where editors type the venue name.
- **Options:**
  - (a) keep the address lines (done);
  - (b) leave the venue out entirely.
- **Recommendation:** (a).
- **Answer (owner, 2026-11-27):** (a), with the approval of this handover.

## 13. Leads for the next round
- The API has no length limit on suggestion text fields. The website now limits the descriptions (2000) and the event organiser and address (500), but a direct request can send longer text. That is a monorepo question.
- The venue page builds its social links as an HTML string (open FE-709 and FE-710); the Bluesky link uses the same template.
- The re-record changed no event date or time (an earlier note here of nine events moved by one hour was wrong: those were same-day dates that came back in another order). The order of tied events and of an event's same-day dates is open: backlog `event-order.md`.
- `FieldTextArea` watches the field by `name` but registers it by `id`. Every caller uses the same value today.
- The recorded world changed with the seed: the venue without coordinates left the map data, and the embed answer for an empty id list is now an error. No test broke on either. A test round could pin them.

## 14. Not verified for this handover
- The full gate on `d67cd25` (owner skipped it; see §1).
- Pending from `ics` D19: `CURRENT_ROUND` in `scripts/test/bug-scopes.mjs` is still `"ics"`; the next round's WP0 switches it (runbook §15 step 7).
- No manual check in a browser. Pages worth a look: an event with a venue (calendar export and accessibility icons), `location-complete` (Bluesky), both suggestion forms (counter on focus, typing past 2000, the 500 cap).
- Real calendar apps importing the new `LOCATION`. The format is tested, the apps are not.

## 15. For the close (runbook §15)
- Decisions: D1, D4, D5, D9 (with D11) and D10 are rule decisions and are in `docs/rules/site.md`; D8 is a process decision and is in `docs/testing/README.md`; D2, D3, D6, D7 are round decisions.
- Lessons for `.claude/agents/orchestrator.md` §6:
  - **The textarea recipe lifts a focused field to z-index 1:** anything drawn over a field (a counter, a badge) needs a higher z-index, or it vanishes on focus.
  - **A recorded entry's label is not the request the page sends:** to explain a changed screenshot, match the page's actual variables against the recorded entries (the event list's default view is "look-ahead only", sorted by day only), not the entry whose label sounds right.
  - **A new shot's first run reports "failed"** while it writes the baseline; a shot with a `target` and `keepScroll` clips at viewport coordinates and misses its element.
- Round `ics`: its screenshot baselines are committed here (§12, Q8); its close can skip that step.
- Clean up the round's work files and test results (runbook §15 steps 8 and 9).
- Partner: the monorepo's `joint-1` closes on its own handover (its Q1 and Q2 are still open there).
