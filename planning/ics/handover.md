# Handover: round `ics`

Range: `8509d15` to the commit of this handover, branch `chore/upgrade` (the round ran directly on it, D11).
Kind: upgrade (a feature). Plan and decisions: `planning/ics/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/ics`.

**Status: draft for the owner.** Two things are still open:
- **The screenshots:** 3 changed and 2 new baselines wait for the owner's approval (§12, Q1). They get their own commit afterwards.
- **The handover itself:** the round closes once the owner accepts it.

Another session (`frontend-fa`, round `joint-1`) works on the same branch meanwhile (D19).

## 1. Result in one table
| | Baseline (`8509d15`, run `ics-wp0`) | Now (run `ics-wp1-3`, the tree committed as `8ce9d5f`) |
|---|---|---|
| Normal tests passed | 1445 (jsdom 1018, page tests 350 + 77) | 1515 (jsdom 1084, page tests 354 + 77) |
| `[BUG]` tests failing by assertion | 149 of 150 (FE-802 passed once: FLAKE-1, §11) | 152 |
| Regressions | – | 0 |
| `check-bugs --final` | – | 0 errors, 0 warnings, 106 entries proven |
| `typecheck`, `lint` | clean (lint: warnings only) | clean (lint: warnings only, same in `event.tsx`) |
| `npm run test:build` | OK | OK (at `29c032a`) |
| `test:visual` | – | 119 same, 5 different, all expected (§12, Q1) |

Count check:
- `[BUG]`: 150 at the baseline − 0 turned normal + 2 new (FE-3501) = 152.
- Passed: 1445 at the baseline + 0 turned normal + 70 new tests (jsdom 66, page tests 4) − 0 deleted = 1515.

**Commits after the last full run:** in `8ce9d5f`, one style prop: the export button's keyboard focus ring (`_focusVisible`), added after the gate `ics-wp1-3` ran. Re-run for it: `typecheck`, `lint`, and the dialog's jsdom tests (18 of 18). Not re-run: the page tests and `test:visual`; a style prop on focus does not show in the shots.

## 2. Security
### Closed
None.
### Open
Unchanged by the round. The new code parses event HTML only into an inert `DOMParser` document and writes text, never HTML (reviewed).

## 3. Closed IDs and patterns
None.

## 4. Bugs found and fixed in steps
None.

## 5. New IDs
- **FE-3501:** `utils/htmlHelpers.ts › htmlToText` replaces only the first paragraph and line-break marker, so meta descriptions built from several paragraphs keep the literal `PPPPPP`/`BBBRRR`.
  - It is cross-cutting: events, locations, map, tours, pages, homepage, suggestions, embed.
  - It is red by assertion in `test/app-shell/html-helpers.test.ts`.
  - It is recorded, not fixed (D14). Per `frontend-fa`'s report (its Q7, 2026-11-27), the owner decided that round `joint-1` (WP1) fixes it.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | `8509d15` | plan and decisions; `CURRENT_ROUND = "ics"`, scopes `block(34)`/`block(35)`; the venue-address lead in `planning/backlog/leads.md` |
| WP0 | `ff91f00` | baseline recorded; FLAKE-1's second sighting |
| WP1 | `8ce9d5f` | the export: date list in two columns, the dialog, `utils/ics.ts`, the dialog recipe, locales, tests, FE-3501 |
| – | `29c032a` | D19: another session may work on the branch while `ics` waits |
| – | (this commit) | the handover |
| WP1 | (after approval) | the 5 screenshot baselines |

## 7. Dependency versions
None changed.

## 8. Rule decisions and contract
- **For visitors:**
  - **Date list:** the event detail page lists upcoming dates in two columns (date, then the time right-aligned, about 30 px apart).
  - **Export button:** a text button "Termine als iCal/ICS exportieren" / "Export dates as iCal/ICS" sits below the list, or below the date of a single-date event.
  - **Dialog:**
    - a table of the upcoming dates, all ticked when it opens;
    - "Alle" (select all) with three states;
    - a download icon per row, which exports that one date;
    - "N Termine exportieren", disabled at 0;
    - one info row: the download hint, plus, while two or more dates are ticked, the note that Outlook puts several dates into a separate calendar;
    - only the ✕ closes it.
  - **The file:** built in the browser (RFC 5545). Times in UTC; all-day dates are judged in Berlin time; no calendar name, so Outlook opens one date as one appointment.
    - Location: the event's "Veranstaltungsort" text and the venue names.
    - Description: teaser, the page link, and one line per venue with its page link.
  - **"UHR":** the detail page's dead " UHR" code is removed, with no visible change (D17); the event list keeps "UHR" (D18).
- **Rules:** none (D6: a feature, not a rule).
- **Contract:** no GraphQL document changed. The venue address is **open (D7)**:
  - **What the owner wants:** the venue's full address in the calendar entry's location.
  - **Why it can't be read yet:** the API's schema allows `event { locations { address } }`, but the monorepo's `packages/api/src/dao/event.ts` loads an event's venues with an explicit `select` (in both places it builds the `locations` include) that leaves `address` out. The field would always answer `null`.
  - **Request to the monorepo (prepared, not sent; the owner hands it over):**
    - Add `address: true` to both `select`s. This is additive, and no client has to change.
    - Add an integration test: `event(slug) { locations { address } }` returns the address object (`co`, `street1`, `houseNumber`, `street2`, `postCode`, `city`) for a published venue in the public view.
    - Enter it in its `planning/backlog/planned-contract-changes.md`: the frontend document `frontendSettings+event` gains `locations.address`, the fixture `packages/api/test/fixtures/frontend/documents.json` is re-recorded when the frontend change lands, and both sides deploy together.
    - The address is already public through `location(slug) { address }`.
  - **Then this repo:** adds `address` to `locations` in `components/modules/event.tsx › eventQuery`, re-records the world, and puts the address into `LOCATION`. The lead is in `planning/backlog/leads.md`.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: none.
- support, setup, fixtures or config: none.
- selector or setup changes with unchanged assertions: none.
- rewritten at behaviour level: none.
- owner-decided behaviour changes: none. `test/events/event-list.test.tsx` was changed for a short time when the owner removed "UHR" from the list, then restored with the list (D18). It is unchanged against the baseline.
- new tests:
  - `test/events/ics.test.ts` (the builder: format, folding, escaping, UTC, all-day in Berlin, independence from the process time zone);
  - `test/events/ics-dialog.test.tsx` (the dialog);
  - `test/app-shell/html-helpers.test.ts` (one normal test, two `[BUG] FE-3501`);
  - additions only:
    - `test/events/event-detail-page.test.tsx` (the two-column rows, German and English);
    - `test/browser/events/detail.spec.ts` (download caught and checked in German and English, focus and Escape, the date columns' right edge and gap);
    - `test/browser/render/events.spec.ts` (`@mobile` dialog check; a file the plan had under **Keeps**, accepted in D16);
    - `test/browser/visual/events.visual.spec.ts` (shot `event-detail-ics-dialog`).

To confirm by the owner: the 5 screenshots (Q1).

## 10. Deploy notes for the owner
- No dependency, lockfile or environment change. No deploy together with the API: no GraphQL document changed.

## 11. Flakes and noise
- **FLAKE-1** (`[BUG] FE-802` passed once) was seen a second time, in the baseline gate. It failed by assertion in all three later gates. The entry in `docs/testing/flaky-tests.md` is updated.
- **A possible new flake:** `test/events/ics-dialog.test.tsx`, the test of the header checkbox's indeterminate state, failed once in a targeted run while `test:visual` loaded the machine. It passed in every run since, including three gates. It is not recorded as a flake (one sighting under load); record it if it comes back.

## 12. Open points for the owner
### Q1 Approve the 5 screenshots
- **Context:** `test:visual` gives 5 expected differences in `events.visual.spec.ts`:
  - `event-detail` (desktop and mobile, German) and `event-detail-en` (desktop): the two-column list and the export button;
  - `event-detail-ics-dialog` (desktop and mobile): the new dialog. The comparison is against the first version, which the owner rejected.

  The owner's first review asked for the changes now in place (D18). The second review page is built from the last run; once the session's work files are gone, `npm run test:visual` followed by `npm run visual:review` rebuilds it.
- **Options:**
  - (a) approve: the orchestrator updates the 5 baselines (`playwright test … -u` for that spec only) and commits them;
  - (b) reject with comments: a follow-up in this round.
- **Recommendation:** check three choices the owner did not specify:
  - the download per row is an icon without ".ics" text (the worker's choice);
  - the export button keeps the underline of the page's links (the worker's choice);
  - **one info row** holds the download hint and, while two or more dates are ticked, the Outlook sentence, which ends "Einzelne Termine über das Download-Symbol." The owner's review comment broke off after "Please have only one info row with…". This is the orchestrator's reading of it.

## 13. Leads for the next round
- **Venue address (D7):** see §8. The lead is in `planning/backlog/leads.md`.
- **Times in the visitor's time zone:** the event pages show times in the browser's zone (`getTime`, `toLocaleDateString`), so a visitor outside Germany sees local times. Is that intended? An owner question.
- **Nits from the review, not done:**
  - the calendar entry's `URL` is not percent-encoded (slugs are ASCII today);
  - no test asserts that the blob address is revoked;
  - an event without `id` would give a UID starting with "-";
  - `ORGANIZER`, which RFC 5546 lists for `METHOD:PUBLISH`, is left out on purpose (D16).
- **Folding at exactly 10 or 11 dates** is not pinned (only 12 is).

## 14. Not verified for this handover
- **Screenshots:** not approved yet (Q1).
- **Real imports:** none tested in Outlook (classic or new), Apple Calendar on iOS or macOS, Google Calendar or Android, or an in-app browser (Instagram, WhatsApp). D3 promises only the documented download.
- **The export button's keyboard focus ring** (`_focusVisible`, added after the gate) was not looked at in a browser.
- **Pages to look at in a browser:**
  - `/veranstaltung/event-complete` and `/en/event/event-complete-en` (4 dates);
  - `/veranstaltung/event-12-dates` (fold and dialog with 12 rows);
  - a single-date event (button below the top date);
  - `/veranstaltung/event-past` (no button).
