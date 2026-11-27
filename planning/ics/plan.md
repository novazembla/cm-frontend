# Plan: round `ics`

Status: approved by the owner on 2026-11-27 (Q1–Q3 answered the same day).
Kind: upgrade (a feature: production code changes; runbook §1)
Branch: `chore/upgrade` directly (Q1 and the owner, 2026-11-27; deps-2 closed at `e97594e`).
Decisions: `planning/ics/decisions.md` (`D1`…, each with its kind)
Runbook: `docs/runbook.md`
Source: the backlog entry `planning/backlog/event-ics-export.md` (never committed; removed at round start, replaced by this plan; the open venue-address point moved to `planning/backlog/leads.md`).

## 1. Goal, non-goals, contract
- **Goal:** on the event detail page, a visitor exports one, several or all upcoming dates of an event as an `.ics` file. The file is built in the browser. The page's date list gets two columns, with the time right-aligned. One button below the list opens a dialog, which offers:
  - a checkbox table with "select all" in the header;
  - a link per row that exports that one date;
  - an export of the ticked dates;
  - a download hint, and an Outlook note while two or more dates are ticked.

  The calendar's location comes from the event's "Veranstaltungsort" text plus the linked venues' names. Each venue's page link goes into the description. The venue address waits for the API (D7, open).
- **Non-goals:**
  - No subscription, `webcal://` link, server route, Google or Outlook.com links, or system share sheet.
  - No export on other pages.
  - No rule change in `docs/rules/` (the owner: "a feature, not a rule").
  - No refactor of `components/modules/location.tsx`.
  - No fix of open event bugs (FE-712 and others), unless the step rewrites the code a bug sits in (bug policy).
- **Contract that stays:** `docs/rules/contract.md`. **No GraphQL document changes in this round.**
- **Monorepo:** none in this round.
  - The check (Q2, the owner: "try if you can pull the address yourself") found that the schema allows `event.locations.address`, but `cm-monorepo/packages/api/src/dao/event.ts` selects venue columns without `address`, so the field would always be `null`.
  - D7 stays open, and the venue address waits for a backend change. The request to the monorepo session is `work/ics-monorepo-handover.md` (its content goes into the round handover at the close).
  - Once that change lands, a follow-up adds the field.

## 2. Facts that overrule earlier documents
| Assumption | What the code / research says | Consequence |
|---|---|---|
| The list is easy to add columns to | `event.tsx › ModuleComponentEvent` builds `multipleUpcommingDates` as HTML strings (`"<date> <getTime>" + "<br/>"`) and renders them with `dangerouslySetInnerHTML`. Above 10 entries they are wrapped in a `Collapsible`. | The step turns the reduce into a data array (`{begin, end, date}` after the `today` filter) and renders real elements. The dialog uses the same array. |
| Times are Berlin times | `getTime` uses `getHours()` and `toLocaleTimeString`, which run in the browser's time zone. The all-day rule (begin equals end before 06:00) depends on it too. | The page keeps today's behaviour. The builder decides all-day and the calendar day in Europe/Berlin (D9). Whether the page should show Berlin times too is a lead, report only (§9). |
| The venue address is in the event data | `locations { id title slug description lat lng … }`, no `address`. The API's schema has `Location.address`, but `dao/event.ts` loads the venues with a `select` that leaves it out, so asking for it gives `null`. | No contract change now. `LOCATION` gets the venue names, and `DESCRIPTION` the venue page links (D7 open, D5 interim). |
| The test data covers the feature | `frontendSettings+event.json`: no all-day date. `event-12-dates` has 12 upcoming dates, `event-complete` 4 with 3 venues, `event-past-and-upcoming` 1 of 2, and some events have no venue. | No re-record: the document stays unchanged. The builder's jsdom tests construct an all-day date. |
| The site has dialog components | No Chakra `Dialog` anywhere, and no Chakra snippet components. `Checkbox.Root` is used in `components/forms/FieldCheckboxGroup.tsx`, `Table.Root` in `components/modules/suggest-event-dates.tsx`, `Drawer.Root` in `QuickSearch` and `MobileNav`. Icons come from `react-icons`. | The step uses Chakra v3 `Dialog`, `Checkbox` and `Table` directly. The design note fixes their structure. |
| The per-language page URL is the canonical URL | The canonical URL is a tour address (open bug FE-712). The share URL in `event.tsx` is correct: `${config.baseUrl}${en ? "/en/event" : "/veranstaltung"}/<slug>/`. | `URL` and the link in `DESCRIPTION` use the share URL's pattern, never the canonical one. |
| Opening the calendar after the download is documented | It isn't documented, for any browser. The download itself is (MDN `<a download>` with a same-origin `blob:`; iOS since iOS 13). Outlook imports a file with several events into a new calendar (MS-STANOICAL); one event opens as one appointment, and only without `X-WR-CALNAME`. | Show the hint and the Outlook note. The per-row export exists for Outlook. No `X-WR-CALNAME`. |

## 3. Dependency map
None. No package changes (D4: the builder is written in this repo).

## 4. Steps
The owner asked for one implementing step (2026-11-27). WP0 is the baseline and writes no code.

### WP0 Baseline
- **Kind:** groundwork (baseline only)
- **Changes:** none
- **Owns:** `work/ics-baseline/`, `scripts/test/bug-scopes.mjs` (`CURRENT_ROUND = "ics"`, scopes `ics-wp0` = `block(34)`, `ics-wp1` = `block(35)`)
- **Baseline:** on the untouched tree, alone, under both test-rig locks:
  - `CM_TEST_RUN_ID=ics-wp0 npm run verify:step`: counts and bug report;
  - `npm run test:build`.

  Results go to `work/ics-baseline/`. The handover states the numbers.
- **Undo:** `git revert <commit>` (scopes only)

### WP1 Event dates as `.ics`: two-column list, builder, dialog, shots
- **Kind:** implementing. Design note first (`work/ics/design-WP1.md`), from the code map, because the step adds the site's first dialog and a new shared module.
- **Changes:**
  1. **No contract change.** The event query stays as it is (D7 open; Q2).
  2. **Date list:** the reduce becomes a data array of upcoming dates.
     - Each date renders as a real element with two columns: the date, and the time right-aligned.
     - The texts stay as they are: date format per language, `getTime` text including " UHR", the mdash, all-day showing no time.
     - The fold above 10 dates and the "Alle anzeigen" / "Weniger anzeigen" toggle stay.
  3. **Builder (D4, D8, D9):** a pure module (proposal: `utils/ics.ts`; the design note fixes the name after checking `utils/` and `services/`).
     - **Input:** the event, the selected dates, the language, the page URL, and the current time.
     - **Output:** the file text.
     - **Contents:**
       - `VCALENDAR` with `VERSION:2.0`, `PRODID`, `CALSCALE:GREGORIAN` and `METHOD:PUBLISH`, and **no `X-WR-CALNAME`**.
       - One `VEVENT` per date:
         - `UID`: `<event id>-<begin UTC>@<host of config.baseUrl>`.
         - `DTSTAMP`: in UTC.
         - `DTSTART` and `DTEND`: in UTC `Z`.
         - All-day dates (decided in Europe/Berlin): `VALUE=DATE`, and `DTEND` is the next day.
         - `DTEND` is left out when the end is missing or not after the begin.
         - `SUMMARY`: the title in the page language.
         - `LOCATION`: the "Veranstaltungsort" text (HTML turned into one line, lines joined with ", "), then the names of the linked venues, in the page language. Empty parts are left out.
         - `DESCRIPTION`: plain-text teaser, the page URL, then one line per linked venue: its name and its page URL (`${config.baseUrl}/ort/<slug>/` or `/en/location/<slug>/`; the design note checks the venue route pattern against the venue cards).
         - `URL`: the page URL.
     - **Format:** CRLF line endings, folding at 75 bytes that never splits a UTF-8 character, TEXT escaping, HTML turned into plain text.
     - Also the file name (`<slug>-<yyyy-mm-dd>.ics` or `<slug>.ics`) and the download through a `Blob` (`text/calendar;charset=utf-8`) and an `<a download>`, started in the click handler.
  4. **Dialog (D1–D3):** the button "Termine als iCal/ICS exportieren" / "Export dates as iCal/ICS" sits below the list. For single-date events it sits below the date at the top of the page.
     - The dialog (Chakra v3 `Dialog`) lists the same upcoming dates, including folded ones; all are ticked when it opens.
     - Table: header checkbox (all / some / none), date, time, "Einzeln" / "Single". It scrolls inside the dialog. Each row has a checkbox and a "⤓ .ics" link.
     - Below it: the hint, and the Outlook note only while two or more dates are ticked.
     - Footer: "Schließen", and "N Termine exportieren" (disabled at 0 ticked).
     - Accessible names include the date. Focus is trapped, Escape closes, and focus returns to the opening button.
     - Texts in `public/locales/{de,en}/common.json`, under `event.ics.*` (key names in the design note).
     - Layout: the diagram in `decisions.md` D1.
- **Owns:**
  - production: `components/modules/event.tsx`, the new builder module (and a component file for the dialog if the design note splits it out), `public/locales/de/common.json`, `public/locales/en/common.json`;
  - tests: `test/events/event-detail-page.test.tsx`, a new `test/events/ics.test.ts`, a new `test/events/ics-dialog.test.tsx`, `test/browser/events/detail.spec.ts`, `test/browser/visual/events.visual.spec.ts`, `test/browser/__screenshots__/**/events.visual.spec.ts/*` (only after the owner approves);
  - Route twins: `pages/veranstaltung/[slug].tsx` and `pages/event/[slug].tsx` only wrap the module and stay unchanged. Tests cover both.
- **Closes:** none
- **Keeps (unchanged, green):**
  - `test/events/event-detail-page.test.tsx`: the single-date, the 12-dates fold, the "began in the past", the past event and the English "complete event" tests;
  - `test/locations/event-detail.test.tsx`, including the FE-712 to FE-715 `[BUG]` tests (still red, by assertion);
  - `test/browser/render/events.spec.ts`;
  - every other test.
- **Test changes expected (each classified in the handover, runbook §10):**
  - The 12-dates jsdom test reads the block through `getByText("Weitere Termine").parentElement`. The label stays a direct child of the block. If the structure has to change, only the selector moves (setup change), and the count of 12 stays.
  - `test/browser/events/detail.spec.ts` E5-3 measures the toggle's offset from the block top (+40 px when open). If the two-column rows change the collapsed height, the expected number changes. That is an owner decision with a screenshot.
  - The baselines `event-detail.png` (`visual-mobile`, `visual-desktop`) and `event-detail-en.png` (`visual-desktop`) change. They wait for the owner, on the review page.
- **New tests (layer per runbook §6):**
  - **jsdom `test/events/ics.test.ts` (builder, `TZ=Europe/Berlin` as the scripts set it):**
    - the RFC 5545 structure;
    - CRLF line endings;
    - folding with umlauts at the 75-byte limit;
    - escaping of `\ ; ,` and newlines;
    - UTC across the March and October clock changes;
    - all-day dates, including the case where the result must not depend on the process time zone (the builder works in Europe/Berlin; one test runs the builder with `process.env.TZ` set to `America/New_York` for that test, or as a separate file with its own environment, whichever the design note picks);
    - a missing or invalid end;
    - stable UIDs;
    - one date gives exactly one `VEVENT` and no `X-WR-CALNAME`;
    - `LOCATION` from the event text plus venue names, with empty parts left out; venue links in `DESCRIPTION`;
    - HTML turned into text;
    - the file names.
  - **jsdom `test/events/ics-dialog.test.tsx` (renderApp, recorded `event-complete` and `event-12-dates`, German; one English test):**
    - the button's name;
    - the dialog's role and name;
    - all dates ticked on open, including folded ones;
    - the header checkbox's three states;
    - export disabled at 0;
    - the Outlook note at ≥ 2 only;
    - the row link exports one date;
    - the export builds the file from the ticked dates (the download hand-off stubbed: `URL.createObjectURL` and the anchor click);
    - single-date events show the button below the top date;
    - an event without upcoming dates has no button.
  - **jsdom, date list:** two columns per row, time text unchanged, in German and English. This closes the English time-format gap from the code map.
  - **Page test `test/browser/events/detail.spec.ts`** (browser-only reasons: a real `Blob` download and focus handling):
    - `@desktop`, German: open the dialog; the focus is inside it; Escape closes it and focus returns to the button; a row's ".ics" download is caught with Playwright's `download` event, and its file name and content are checked (one `VEVENT`, CRLF); the export of ticked dates is downloaded and checked (count of `VEVENT`).
    - English: one test on `/en/event/…`, the route twin.
  - **Render check:** `@mobile` opens the dialog and checks no horizontal overflow, that the table scrolls inside the dialog, and that the footer buttons are visible.
  - **Visual (owner's request):** a new shot `event-detail-ics-dialog`.
    - It shows the dialog open on `event-complete`, all ticked, so the Outlook note is visible.
    - It runs at `@desktop` and `@mobile`, in German.
    - It lives in `test/browser/visual/events.visual.spec.ts`, with the `fixed` clock.
    - The owner approves the first baselines.
- **Contract impact:** none. D7 is open and waits for the monorepo.
- **Gate:**
  - `CM_TEST_RUN_ID=ics-wp1 npm run verify:step` with `RESULT: OK` and 0 regressions; the bug report equals the baseline.
  - `check-fixtures --strict` (unchanged documents, so it must stay green).
  - `npm run test:visual`, then the review page for the changed and new shots.
- **Undo:** `git revert <commit>`.

## 5. Harness changes and seams
| File | Change | Why | Smoke test that proves it |
|---|---|---|---|
| none planned | The download hand-off in jsdom is stubbed inside the test (`URL.createObjectURL`, `HTMLAnchorElement.prototype.click`), not through a production seam. | jsdom has no downloads. | the dialog tests themselves |

If the design note needs a seam (for example an injectable clock for `DTSTAMP`), it is a builder parameter (`now`). That is part of the module's interface, not a test seam.

## 6. Owner questions
Answered 2026-11-27 (`work/ics-questions.md` holds the full text):
- **Q1 Branch base:** `chore/upgrade` (D11).
- **Q2 Address:** "try if you can pull the address yourself; if not, leave it open, and for now only the venue name and link; then write a handover for the backend session". The address cannot be pulled yet (§1), so D7 stays open, D5 is interim, and the handover is `work/ics-monorepo-handover.md` (its content goes into the round handover at the close).
- **Q3 ID blocks:** `block(34)` for WP0 and `block(35)` for WP1 (D12).

**Defaults by analogy** (applied unless the owner objects):
- Builder module name and key names: fixed by the design note.
- Button icon: a calendar icon from `react-icons`, matching the size of the share icons.
- English texts: "Export dates as iCal/ICS", "Export N dates", "Single", "Open the downloaded file to add the dates to your calendar." / "Outlook puts several dates into a separate calendar. To add a single date, use '⤓ .ics'."
- The dialog's rows use the page's date and time texts (the same `getTime`).
- `DESCRIPTION`: the meta teaser (`getMetaDescriptionContent`) as text, then a blank line, then the page URL.
- File names: the slug in the page language.

## 7. Orchestration
- **Order:** WP0 (alone, gate under the rig locks), then a code map (already made, refresh it at round start), then the design note, then the worker, then one reviewer, then the gate, then `test:visual` and the review page, then the owner's approval of the shots, then the commit.
- **Run alone:** the WP0 baseline, the WP1 gate and `test:visual`, each under `/tmp/cm-test-rig.lock` and `/tmp/fe-test-rig-pw.lock`.
- **Agents:** `design-note`, then one `worker` (WP1), then one `reviewer` (both route twins, no GraphQL document change, accessibility of the dialog), then `runner` for targeted runs, the visual run and log reading.
- **At most** one working agent at a time.
- **Web reading for the worker:**
  - RFC 5545 §3.1 (content lines, folding), §3.3.5 (DATE-TIME), §3.3.11 (TEXT), §3.6.1 (VEVENT), §3.8.2.2 (DTEND);
  - MS-STANOICAL on import behaviour (the X-WR-CALNAME and multi-VEVENT rule);
  - MDN `<a download>`;
  - Chakra v3 `Dialog`, `Checkbox` (indeterminate state) and `Table` docs.

## 8. Definition of done
- [ ] WP0 and WP1 committed; no GraphQL document changed (`git diff` of the event query is empty).
- [ ] `npm run verify:step` RESULT OK, 0 regressions; the bug report equals the baseline.
- [ ] `check-bugs --final`, `security-view --check`, `npm run test:build`.
- [ ] The handover lists D7 as open and carries the content of the monorepo request (self-contained, not citing `work/`).
- [ ] The changed and new screenshots are approved by the owner.
- [ ] Every test change is classified and on the handover's review list.
- [ ] Handover written. The pages to look at in a browser: `/veranstaltung/event-complete`, `/en/event/event-complete-en`, `/veranstaltung/event-12-dates`, a single-date event, and an iPhone or Android download if the owner wants to try it (not verified by the round).

## 9. Leads (report only)
- **Page times in the visitor's time zone:** `getTime` and `toLocaleDateString` on the page use the browser's zone. A visitor outside Germany sees local times and may see a different all-day result. Is that a bug? An owner question, after the round.
- `button.showMore` / `showLess` folding at exactly 10 or 11 dates is not pinned. Optional jsdom cases if WP1 touches the threshold.
