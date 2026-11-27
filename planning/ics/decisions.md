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
