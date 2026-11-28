# Known bugs: events

Rules: `docs/known-bugs/README.md`.

## Date ranges

### FE-512 Day windows are built from 24-hour steps and drift by an hour across a clock change
- **Severity:** low
- **Class:** DATETIME
- **Module:** events
- **Pattern:** `day-by-milliseconds`
- **What the code does:** "tomorrow", "weekend", "7 days", "own date" and "today" add `ONE_DAY` milliseconds to midnight. When a clock change lies inside the window, the end lands at 01:00 (spring) or 23:00 of the day before (autumn) instead of midnight: events of the first hour after the window are listed, or the last hour of the day is missing.
- **What it should do:** every window ends at a local midnight (calendar-day arithmetic, not 24-hour steps).
- **Where:** `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/events/events-date-ranges.test.tsx › event date ranges across a clock change [BUG] FE-512 every window ends at a local midnight, also when a clock change lies inside it`
- **Also:** FE-513
- **Fix attempts:** round `bugs-1` fixed this and reverted it. The fix counts days on the calendar: one helper sets today's midnight and moves it with `setDate(getDate() + n)`, and every window steps from day to day that way instead of adding `ONE_DAY`. The code was right, but on the page tests' pinned day it changes the `lt` and `gte` values sent to the API by one hour, and the recorded world answers only the old values, so the event list page tests failed as "not recorded". **To pick it up:** apply the calendar-day arithmetic, re-record the world from a monorepo commit (owner decision if that needs `--allow-commit`), and run the event list page tests. FE-513 is the same change and goes with it. The world was re-recorded after the round; whether the new recording already answers the calendar-day values is unchecked.

### FE-513 The 100-day look-ahead window drifts by an hour across a clock change
- **Severity:** low
- **Class:** DATETIME
- **Module:** events
- **Pattern:** `day-by-milliseconds`
- **What the code does:** the look-ahead (`eventLookAheadDays`) is today's midnight plus that many 24-hour steps; from March 28 it ends 01:00 instead of 00:00 on July 6.
- **What it should do:** end at a local midnight.
- **Where:** `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/events/events-date-ranges.test.tsx › event date ranges across a clock change [BUG] FE-513 the look-ahead window of 100 days ends at a local midnight, also across a clock change`
- **Also:** FE-512
- **Fix attempts:** reverted together with FE-512 in round `bugs-1`: `lt` becomes today's midnight moved by `eventLookAheadDays` calendar days. The values sent to the API change on the pinned test day, and the recorded world did not answer them. Same pick-up as FE-512. The location page's look-ahead (`location.tsx`) already counts calendar days; it filters on the client, so no API value changed there.


## API HTML

### FE-5502 An event's free-text address and organiser are drawn as HTML without any cleaning
- **Severity:** high
- **Class:** DATA
- **Module:** events
- **Pattern:** `api-html-unsanitised`
- **What the code does:** the event page draws `event.address` (when no street, house number, post code or city is filled in) and `event.organiser` as HTML as they come, and the event list card does the same with `event.address` when the event has no structured address. A script, a frame, an object, an event-handler attribute or a `javascript:`, `data:` or `vbscript:` link in these fields reaches the browser.
- **What it should do:** clean the text like all other API HTML (rule "HTML from the API is made safe before it is drawn", `docs/rules/site.md`): the formatting stays, everything unsafe goes.
- **Where:** `components/modules/event.tsx › ModuleComponentEvent`, `components/ui/ListedEvent.tsx › EventPlace`
- **Proven by:**
  - `test/events/api-html-safety.test.tsx › event page: free-text address and organiser [BUG] FE-5502 the address and the organiser are drawn without script, handlers, frames, objects and unsafe link addresses`
  - `test/events/api-html-safety.test.tsx › event list card: free-text address [BUG] FE-5502 the address is drawn without script, handlers, frames, objects and unsafe link addresses`
- **Security:** SEC-5502 – high – stored cross-site scripting in two fields that are shown on every event page and card. The event suggestion form sends the organiser exactly as typed (`organiser: newData?.organiser`, no escaping), so a visitor's text can end up in a field the site draws as HTML if the API stores it unchanged and an editor publishes the event. Editors in the admin app can write both fields directly. The API side (escaping on save, review before publishing) is not visible from this repo.
  - **Fix:** the same sanitiser as FE-5501.
- **Planned:** backlog `planning/backlog/api-values-safe.md`.

## Accessibility

### FE-5601 An event with its own place shows the accessibility terms of its linked location
- **Severity:** high
- **Class:** DATA
- **Module:** events
- **What the code does:** an event without accessibility terms of its own takes the terms of its linked locations, whether or not it has its own place. With an own place the linked location is the organising institution, not where the event happens, so the event page states accessibility (for example "Rollstuhlgerecht") for a building the event does not take place in.
- **What it should do:** an event with its own place shows only its own accessibility terms and inherits none from linked locations (rule "An event without accessibility terms shows its venues' ones", `docs/rules/site.md`). An event without an own place keeps the inheritance.
- **Where:** `utils/eventAccessibilityTerms.ts › eventAccessibilityTerms`, `components/modules/event.tsx › ModuleComponentEvent`
- **Proven by:**
  - `test/events/event-place-page.test.tsx › event page: accessibility terms and the own place, as recorded [BUG] FE-5601 an event with its own place and a venue shows none of the venue's accessibility terms`
  - `test/events/event-place-page.test.tsx › event page: accessibility terms and the own place, as recorded [BUG] FE-5601 an event with its own place and a host shows none of the host's accessibility terms`
- **Note:** the function gets no own-place flag, so a unit test cannot express the case; the proof is on the page.
