# Decisions: round `ics`

Taken from the owner conversation of 2026-11-27. Only the orchestrator or the owner edits it.

### D1 One dialog for both exports
- **Kind:** round
- **What:**
  - The page gets one button below the date list (below the top date for single-date events), and no icons in the list. The button opens a dialog with a scrollable table.
  - Each row has a checkbox, the date, the time and a "⤓ .ics" link; the header has a "select all" checkbox.
  - The row link exports that one date. The footer exports all ticked dates as one file.
  - The agreed layout:

```
EVENT PAGE (veranstaltung/<slug>, event/<slug>)
 WEITERE TERMINE
 30.11.2026                               16:00 – 17:00
 7.12.2026                                16:00 – 17:00
 …                                 (> 10 dates: "Alle anzeigen")
 [ 📅 Termine als iCal/ICS exportieren ]  ── opens ──▶

DIALOG
┌───────────────────────────────────────────────────────┐
│ Termine in den Kalender exportieren               [✕] │
├───────────────────────────────────────────────────────┤
│ [■] Datum         Uhrzeit              Einzeln        │
│ [☑] 30.11.2026    16:00 – 17:00      ⤓ .ics       ▲   │
│ [☐] 14.12.2026    16:00 – 17:00      ⤓ .ics       ▼   │
├───────────────────────────────────────────────────────┤
│ ⓘ Öffne die heruntergeladene Datei, um die Termine   │
│   in deinen Kalender zu übernehmen.                   │
│ ⚠ Outlook legt für mehrere Termine einen eigenen     │  (only while ≥ 2 ticked)
│   Kalender an. Einzelne Termine über „⤓ .ics".        │
├───────────────────────────────────────────────────────┤
│              [ Schließen ] [ N Termine exportieren ]  │  (disabled at 0)
└───────────────────────────────────────────────────────┘
```
- **Alternatives:**
  - an icon per row on the page, plus the dialog (rejected by the owner);
  - the dialog only, without row links (that loses the single-date export Outlook needs).
- **Why:** one place for both ways of exporting. A single-date file avoids Outlook creating a new calendar.
- **Who:** the owner, 2026-11-27.
- **Undo:** revert the WP1 commit.

### D2 Outlook note
- **Kind:** round
- **What:** the dialog explains that Outlook imports several dates into a separate calendar, and points to the row link. It is shown only while two or more dates are ticked.
- **Why:** documented behaviour (MS-STANOICAL).
- **Who:** the owner, 2026-11-27.
- **Undo:** revert.

### D3 Delivery: download plus a hint
- **Kind:** round
- **What:** a `Blob` of type `text/calendar;charset=utf-8`, offered through `<a download>` and started in the click handler. The dialog shows the hint "Öffne die heruntergeladene Datei, …".
- **Not done:** subscriptions, `webcal://`, server routes, Google or Outlook.com links, the share sheet.
- **Why:** only the download is documented. That the calendar opens by itself is documented for no browser.
- **Who:** the owner, 2026-11-27 ("ICAL download first", "let's avoid subscriptions").
- **Undo:** revert.

### D4 The builder is written in this repo
- **Kind:** round
- **What:** no npm package.
- **Alternatives:**
  - `ics`: 3 dependencies including `yup`; an open escaping bug;
  - `ical-generator`: no dependencies, but declares only Node as its environment.
- **Why:** RFC 5545 has been stable since 2009 for the subset used (its later updates only add things), so there is no standard to keep up with.
- **Who:** the owner, 2026-11-27.
- **Undo:** replace the module with a package.

### D5 Calendar location
- **Kind:** round
- **What:** `LOCATION` is the event's "Veranstaltungsort" text, then each linked venue's name; lines are joined with ", ". Each venue's page link goes into `DESCRIPTION`. The venue address is added once D7 is done.
- **Who:** the owner, 2026-11-27.
- **Undo:** revert.

### D6 Not a rule
- **Kind:** round
- **What:** the export is a feature, and `docs/rules/site.md` stays unchanged.
- **Who:** the owner, 2026-11-27.

### D7 The venue address in the calendar (OPEN, waits for the backend)
- **Kind:** round, with contract impact once it is done.
- **What:** the owner wants the venue's full address in `LOCATION`. The frontend would add `address` to `locations` in the event query.
- **State:** not doable now. The schema allows it, but `cm-monorepo/packages/api/src/dao/event.ts` loads the venues without `address`, so the answer would always be `null`. The request to the backend is `work/ics-monorepo-handover.md` (its content goes into the round handover at the close). It moves into the handover's open points when the round ends.
- **Interim (owner, 2026-11-27):** the venue name in `LOCATION`, and the venue page link in `DESCRIPTION` (D5).
- **Who:** the owner, 2026-11-27.

### D8 Builder format choices
- **Kind:** round
- **What:**
  - Times in UTC, without `VTIMEZONE`.
  - `METHOD:PUBLISH`, and no `X-WR-CALNAME`.
  - A fixed `UID` (`<event id>-<begin UTC>@<site host>`).
  - `DTEND` left out when the end is missing or not after the begin.
  - CRLF line endings, folding at 75 bytes that never splits a UTF-8 character, TEXT escaping.
  - `URL` and the link in `DESCRIPTION` use the per-language share URL, not the canonical URL (FE-712).
- **Who:** the orchestrator, from the research. The owner saw it in the backlog entry.
- **Undo:** revert.

### D9 All-day dates are judged in Europe/Berlin
- **Kind:** round
- **What:** the builder applies the page's all-day rule (begin equals end, before 06:00) and picks the calendar day in Europe/Berlin, not in the visitor's zone. The page itself stays as it is (lead §9).
- **Who:** the orchestrator. The owner saw it in the backlog entry.
- **Undo:** revert.

### D10 One implementing step and a dialog screenshot
- **Kind:** round
- **What:** WP1 holds the contract field, the list, the builder, the dialog and the tests. A new visual shot of the open dialog guards against regressions. The backlog entry (untracked) is removed once this plan replaces it.
- **Who:** the owner, 2026-11-27.

### D11 Branch base `chore/upgrade`
- **Kind:** round
- **What:** the round runs directly on `chore/upgrade` (owner, 2026-11-27), not on a branch from `staging`, because the event page, the fixtures and the shots of deps-2 are there. It started after deps-2 closed (`e97594e`).
- **Who:** the owner, 2026-11-27.

### D12 ID blocks
- **Kind:** round
- **What:** `block(34)` for WP0 and `block(35)` for WP1.
- **Who:** the owner, 2026-11-27.

### D13 A dialog recipe in the theme
- **Kind:** round
- **What:** the theme builds on `defaultBaseConfig` and has no dialog recipe, so Chakra's `Dialog` would render unstyled. WP1 adds `theme/recipes/dialog.ts` (z-index `popover`, above the header and the phone bottom bar) and registers it in `theme/recipes/index.ts`.
- **Alternatives:** style props on the dialog parts.
- **Why:** this is the theme's pattern (`drawer.ts`), and no other component uses `Dialog`.
- **Who:** the orchestrator, on the design note's question (2026-11-27).
- **Undo:** revert.

### D14 Bug found in planning: `htmlToText` keeps markers
- **Kind:** round
- **What:** `utils/htmlHelpers.ts › htmlToText` replaces only the first `<br>`/`</p>` marker, so meta descriptions can carry `PPPPPP`/`BBBRRR`. WP1 records it under the bug policy (an ID from `block(35)`, a `[BUG]` test, a bug-list entry). It does not fix it. The builder does not use `htmlToText` or `getMetaDescriptionContent`; it has its own conversion from HTML to text.
- **Who:** the orchestrator (2026-11-27).

### D15 Leads and small choices
- **Kind:** round
- **What:**
  - " UHR" is never shown on the page (`getTime` checks `locale === "de"`, but callers pass `"de-DE"`). The page stays as it is; this is a report-only lead for the owner.
  - In `LOCATION`, a venue name that repeats a line of the event's location text is dropped, so names are not doubled.
  - The `DESCRIPTION` teaser comes from the builder's own conversion, not from `getMetaDescriptionContent` (this replaces the plan's default).
- **Who:** the orchestrator (2026-11-27).

### D16 Review findings of WP1, settled by the orchestrator
- **Kind:** round
- **What:**
  - `SUMMARY` is always written, even when empty (RFC 5546 §3.2.1: presence "1, can be null").
  - `ORGANIZER`, which RFC 5546 lists for `METHOD:PUBLISH`, is left out on purpose: the site has no organiser address to give, and the export is a plain import. No real import failure is known; not verified on devices.
  - The FE-3501 entry also names `map`, because the map pages build their meta description through `htmlToText`.
  - The `@mobile` dialog render check went into `test/browser/render/events.spec.ts`, a file the plan listed under **Keeps**. It is accepted: one describe block and an import were added, and no existing test changed.
  - The time-zone test resets the environment in `afterEach`.
  - The "⤓ .ics" control is a `<button>` (it is an action), where the plan said "link".
- **Not done (nits, noted in the handover):** `URL` is not percent-encoded (slugs are ASCII); nothing asserts the revoke of the blob address; an event without an `id` gives a UID starting with "-".
- **Who:** the orchestrator (2026-11-27).


### D17 Event times carry no "Uhr"
- **Kind:** round
- **What:** event dates and times are shown without "Uhr" or "UHR", as the page does today. The dead branches in `event.tsx › getTime` that were meant to add " UHR" for the locale `"de"` (callers pass `"de-DE"`, so they never ran) are removed in WP1. The only text difference is the trailing space after a time range, which goes away; nothing visible changes.
- **Alternatives:** show "Uhr" in German (a visible change on every event page).
- **Who:** the owner, 2026-11-27 ("I don't want the event dates to have an 'UHR'"). This replaces D15's " UHR" lead.
- **Undo:** revert.

### D18 The owner's review of the WP1 screenshots (2026-11-27)
- **Kind:** round
- **What:**
  - **"UHR" stays on the event list.** D17 applies to the event detail page only. The owner restored `components/ui/ListedEvent.tsx`, so the list's German single-date cards keep "HH:MM UHR", and the event list test keeps its assertion.
  - **Date list on the detail page:** date and time form two columns about 30 px apart, not stretched across the full width. The times are right-aligned within their column, so the rows line up.
  - **Export button:** a text-only look (no border). The icon and text are vertically centred, with space between them.
  - **Dialog:**
    - the "select all" checkbox gets a visible label;
    - one info row instead of two: the hint, plus the Outlook sentence while two or more dates are ticked;
    - no "Schließen" button, only the ✕;
    - the row's "⤓ .ics" control has no underline and a slightly bigger icon.
- **Who:** the owner, on the review page.


### D19 Another session works on `chore/upgrade` while `ics` is open
- **Kind:** round (a one-off exception to runbook §1, "two rounds never run at the same time on one branch"; the runbook is not changed)
- **What:** the session `frontend-fa` may start its own work on `chore/upgrade` while `ics` waits for the owner's screenshot approval and handover acceptance. `ics` has committed all its code (`8ce9d5f`). What is left for `ics`:
  - the approved screenshot baselines (`events.visual.spec.ts`: `event-detail` desktop and mobile, `event-detail-en`, and the new `event-detail-ics-dialog` desktop and mobile);
  - the handover;
  - the close: the `docs/rounds.md` line, the removal of `planning/ics/`, the tag.
- **Rules for both sessions:**
  - commits by explicit path only, and neither stages the other's files;
  - every Playwright run, build or install takes `/tmp/cm-test-rig.lock` and `/tmp/fe-test-rig-pw.lock`;
  - `scripts/test/bug-scopes.mjs` keeps `CURRENT_ROUND = "ics"` until `ics` closes. The other round adds its own scopes from `block(36)` on, and switches `CURRENT_ROUND` only after the `ics` close.
- **Who:** the owner, 2026-11-27.

## D20 Dialog styling and texts after the owner's dev review (behaviour)
- **Dialog:** square corners; the panel's pink gradient (layer style `pageBg`, also on the sticky table header); no lines between the dates; the header's line dark gray and drawn as an inset shadow, so it sticks with the header; "Einzeln" column centred and renamed "Exportieren" / "Export"; "Alle" 8 px from its box; the export button carries the download icon.
- **Info row:** smaller text, dark gray; the sentences impersonal (no "Du", no "Sie").
- **Trigger:** body font size, dark text with the red underline of the page's links, a smaller icon in the text colour.
- **Texts allow a single date:** "Termin(e)" / "date(s)" in the trigger, the title and the hint. The trigger's and the dialog's accessible names change with it; the page tests that find them by name follow (owner-decided behaviour change, runbook §10).
- **Texts approved:** the owner approved the new German and English texts as they stand, including the English title "Export date(s) to your calendar" (2026-11-27).
- **Headings:** Datum, Uhrzeit and Einzeln in the text style of the page's "Upcoming dates" label (`categories`, dark red); "Alle" in the same style but in the text colour (`cm.text`); the header's line stays `gray.600` (a lighter `gray.400` was tried and reverted); the info row gets the same line above it.
- **Who:** the owner, 2026-11-27.

## D21 After the accessibility review (behaviour and rule)
- **Kinds:** behaviour (the dialog), rule (the focus ring).
- **Last column:** headed "iCal" in both languages (shown in capitals), so the table fits a phone. The page tests' phone width is 390 px; the owner does not design for 320 px.
- **Footer:** no line above the export button.
- **Outlook sentence:** shown for every event with two or more dates, whatever is ticked, so the dialog keeps its height; a single-date event shows only the hint. The jsdom test that pinned "the note goes away below two ticked dates" follows (owner-decided behaviour change, runbook §10).
- **Focus ring (rule):** the half-transparent accent red stays, also on the pink dialog, although its contrast is below 3:1 (WCAG 1.4.11). It is the colour scheme; a change is an owner decision for the whole site. New rule "The focus ring keeps the site's colours" in `docs/rules/site.md`.
- **Done without a decision (no visible change):** the date list keeps 40 px below the sticky header when a row gets the focus (WCAG 2.4.11); the row download buttons show the site's focus ring.
- **Found:** FE-3502, "show all" under a long date list is a link without an address and cannot be reached with the keyboard (recorded, not fixed).
- **Who:** the owner, 2026-11-27.
