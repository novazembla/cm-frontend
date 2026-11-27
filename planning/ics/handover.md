# Handover: round `ics`

Range: `8509d15` to the commit of this handover, branch `chore/upgrade` (the round ran directly on it, D11).
Kind: upgrade (a feature). Plan and decisions: `planning/ics/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/ics`.

**Status: for the owner's acceptance.** The screenshots are approved (Q1). The round closes once the owner accepts this handover.

Round `joint-1` (`frontend-fa`) worked on the same branch meanwhile (D19) and has closed. Its commits lie inside this range. It closed two points of this round: FE-3501 (`1b32caa`) and the venue address (D7, `f5d261f`).

## 1. Result in one table
| | Baseline (`8509d15`, run `ics-wp0`) | Now (run `ics-wp1-4`) |
|---|---|---|
| Normal tests passed | 1445 (jsdom 1018, page tests 350 + 77) | 1648 (jsdom 1192, page tests 379 + 77) |
| `[BUG]` tests failing by assertion | 149 of 150 (FE-802 passed once: FLAKE-1, §11) | 133 of 133 (`joint-1`'s gate before this step: 132; + FE-3502) |
| Regressions | – | 0 (`RESULT: OK`) |
| `check-bugs --final` | – | 0 errors, 0 warnings, 97 entries proven |
| `typecheck`, `lint` | clean (lint: warnings only) | clean (lint: warnings only) |
| `npm run test:build` | OK | OK at `29c032a`; not run again (§14) |
| `test:visual`, `events.visual.spec.ts` | – | 8 of 8 against the 5 new baselines |

The counts are not comparable one to one: `joint-1`'s commits in the range add, close and change tests of their own (its handover, tag `round/joint-1`). For this round's own tests see §9.

## 2. Security
### Closed
None.
### Open
Unchanged by the round. The new code parses event HTML only into an inert `DOMParser` document and writes text, never HTML (reviewed).

## 3. Closed IDs and patterns
None by this round. FE-3501, found here, was fixed by `joint-1` (`1b32caa`).

## 4. Bugs found and fixed in steps
None.

## 5. New IDs
- **FE-3501:** `utils/htmlHelpers.ts › htmlToText` replaced only the first paragraph and line-break marker. Found in WP1 (D14); **fixed by `joint-1`** (`1b32caa`); its entry is gone.
- **FE-3502:** "Alle anzeigen" under a list of more than 10 dates is a `Link` with `onClick` and no `href`, so it is not in the Tab order and keyboard users cannot unfold the list (WCAG 2.1.1). Found by the accessibility review (D21). Open, `docs/known-bugs/events.md`; red by assertion in `test/events/event-detail-page.test.tsx`.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | `8509d15` | plan and decisions; `CURRENT_ROUND = "ics"`, scopes `block(34)`/`block(35)`; the venue-address lead |
| WP0 | `ff91f00` | baseline recorded; FLAKE-1's second sighting |
| WP1 | `8ce9d5f` | the export: date list in two columns, the dialog, `utils/ics.ts`, the dialog recipe, locales, tests, FE-3501 |
| – | `29c032a` | D19: another session may work on the branch while `ics` waits |
| – | `4b82a09`, `8b18b68` | handover draft |
| WP1 | `c313328` | the owner's styling review and the accessibility review (D20, D21): dialog and trigger styling, texts, the focus-ring rule, FE-3502, the 5 approved screenshot baselines |
| – | (this commit) | the handover |

## 7. Dependency versions
None changed.

## 8. Rule decisions and contract
- **For visitors:**
  - **Date list:** the event detail page lists upcoming dates in two columns (date, then the time right-aligned, about 30 px apart).
  - **Trigger:** "Termin(e) als iCal/ICS exportieren" / "Export date(s) as iCal/ICS", below the list or below the date of a single-date event. It reads like the page's links: body size, dark text, red underline, a small calendar icon.
  - **Dialog** (D18, D20, D21):
    - square, on the panel's pink gradient; full screen on a phone; only the ✕ closes it;
    - title "Termin(e) in den Kalender exportieren" / "Export date(s) to your calendar";
    - a table of the upcoming dates, all ticked when it opens. Headings in the style of "Upcoming dates" (small capitals, dark red); "Alle" (select all, three states) in the text colour; a dark gray line under the headings that stays when the list scrolls; no lines between the dates;
    - the last column "iCal": a download icon per row, which exports that one date;
    - one info row, small and dark gray, with a line above it: the download hint, and for an event with two or more dates the Outlook sentence. Both impersonal (no "Du", no "Sie");
    - footer: "N Termin(e) exportieren" with the download icon, disabled at 0.
  - **The file:** built in the browser (RFC 5545). Times in UTC; all-day dates are judged in Berlin time; no calendar name, so Outlook opens one date as one appointment. Location: the event's "Veranstaltungsort" text, the venue names and (since `joint-1`) their addresses. Description: teaser, the page link, one line per venue with its page link.
  - **"UHR":** the detail page's dead " UHR" code is removed with no visible change (D17); the event list keeps "UHR" (D18).
- **Rules:** one, from D21: **"The focus ring keeps the site's colours"** (`docs/rules/site.md`, accessibility). The half-transparent accent red stays, also where it is below the 3:1 of WCAG 1.4.11 (about 2:1 on the pink dialog); changing it is an owner decision for the whole site.
- **Contract:** no GraphQL document changed by this round. The venue address (D7) came through `joint-1`, with its contract entry in the monorepo; the monorepo request prepared here is no longer needed.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: none by this round (FE-3501's tests went with `joint-1`'s fix).
- support, setup, fixtures or config: none.
- selector or setup changes with unchanged assertions: none.
- rewritten at behaviour level: none.
- owner-decided behaviour changes:
  - D20: the accessible names of the trigger and the dialog changed with the texts ("Termin(e)" / "date(s)"); the page tests that find them by name follow: `test/browser/events/detail.spec.ts`, `test/browser/render/events.spec.ts`, `test/browser/visual/events.visual.spec.ts`.
  - D21: `test/events/ics-dialog.test.tsx` pinned "the Outlook note goes away below two ticked dates"; it now pins "the note stays whatever is ticked", plus a new test "a single-date event shows no Outlook note".
- new tests:
  - `test/events/ics.test.ts` (the builder), `test/events/ics-dialog.test.tsx` (the dialog), `test/app-shell/html-helpers.test.ts`;
  - additions: `test/events/event-detail-page.test.tsx` (two-column rows; `[BUG] FE-3502`), `test/browser/events/detail.spec.ts` (download in both languages, focus and Escape, column alignment), `test/browser/render/events.spec.ts` (`@mobile` dialog), `test/browser/visual/events.visual.spec.ts` (shot `event-detail-ics-dialog`).

## 10. Deploy notes for the owner
- No dependency, lockfile or environment change by this round. No deploy together with the API from this round (`joint-1`'s event query change has its own note).

## 11. Flakes and noise
- **FLAKE-1** (`[BUG] FE-802` passed once) was seen a second time, in the baseline gate; the entry in `docs/testing/flaky-tests.md` is updated.
- **A possible new flake:** in `test/events/ics-dialog.test.tsx`, the header checkbox's indeterminate test failed once in a targeted run under load. It has passed in every run since. Not recorded; record it if it comes back.

## 12. Open points for the owner
### Q1 Approve the 5 screenshots (answered)
Approved by the owner on 2026-11-27 after two reviews: `event-detail` (desktop, mobile), `event-detail-en` (desktop), `event-detail-ics-dialog` (desktop, mobile). The event list's shots are unchanged.

No other open point.

## 13. Leads for the next round
- **FE-3502:** make "Alle anzeigen" a button (both route twins share `components/modules/event.tsx`).
- **Times in the visitor's time zone:** the event pages show times in the browser's zone (`getTime`, `toLocaleDateString`), so a visitor outside Germany sees local times. Is that intended? An owner question.
- **Nits from the reviews, not done:**
  - the calendar entry's `URL` is not percent-encoded (slugs are ASCII today);
  - no test asserts that the blob address is revoked;
  - an event without `id` would give a UID starting with "-";
  - `ORGANIZER` is left out on purpose (D16);
  - English select-all name "Select all dates" could start with the visible word ("All dates").
- **Folding at exactly 10 or 11 dates** is not pinned (only 12 is).

## 14. Not verified for this handover
- **Real imports:** none tested in Outlook (classic or new), Apple Calendar on iOS or macOS, Google Calendar or Android, or an in-app browser. D3 promises only the documented download.
- **Screen readers:** VoiceOver and NVDA were not tried on the dialog (table with checkboxes, the mixed state).
- **`npm run test:build`** was not re-run after the styling and text changes (last OK at `29c032a`); the gate's main pass runs a production build against the mock API.
- **320 px width:** the screenshots are 390 px wide; the owner does not design for 320 px (D21).
- **Pages to look at in a browser:** `/veranstaltung/event-complete` and `/en/event/event-complete-en` (4 dates); `/veranstaltung/event-12-dates` (fold, 12 rows, the sticky header while scrolling with the keyboard); a single-date event; `/veranstaltung/event-past` (no button).
