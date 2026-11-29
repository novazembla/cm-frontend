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


## Time zone

### FE-5901 The event page shows dates and times in the browser's zone, not Berlin time
- **Severity:** medium
- **Class:** DATETIME
- **Module:** events
- **Pattern:** `event-date-browser-zone`
- **What the code does:** the event page formats the day of a date, the first and last day ("Ab …", "Von … bis …"), the day of each further date and the begin and end times with `toLocaleDateString` and `toLocaleTimeString` without a time zone, so they follow the visitor's browser. For a visitor in New York an event at 19:00 Berlin time on 4 April shows "3.4.2030 13:00"; a visitor in London sees one hour less. The German and English event pages share the module.
- **What it should do:** every date and time on the event page is Berlin time, whatever the browser's zone (rule "Event times are Berlin time", `docs/rules/site.md`).
- **Where:** `components/modules/event.tsx › getTime`, `components/modules/event.tsx › getUpcomingDates`, `components/modules/event.tsx › ModuleComponentEvent`
- **Proven by:**
  - `test/events/event-time-zone.test.tsx › event times in Berlin: event page [BUG] FE-5901 a single date shows its Berlin day and Berlin times`
  - `test/events/event-time-zone.test.tsx › event times in Berlin: event page [BUG] FE-5901 the list of further dates shows the Berlin day and Berlin times of each date`
  - `test/events/event-time-zone.test.tsx › event times in Berlin: event page [BUG] FE-5901 the range above the list names the Berlin first and last day`

### FE-5902 The event list cards show dates and times in the browser's zone, not Berlin time
- **Severity:** medium
- **Class:** DATETIME
- **Module:** events
- **Pattern:** `event-date-browser-zone`
- **What the code does:** the card of the event list (`ListedEvent`) formats the first and last day and the begin time with `toLocaleDateString` and `toLocaleTimeString` without a time zone. In New York an event at 19:00 Berlin time on 4 April shows "3.4.2030" and "13:00 UHR". The date of an event near Berlin midnight shows the day before for every visitor west of Berlin.
- **What it should do:** day and time on the card are Berlin time, whatever the browser's zone.
- **Where:** `components/ui/ListedEvent.tsx › ListedEvent`
- **Proven by:**
  - `test/events/event-time-zone.test.tsx › event times in Berlin: event list card [BUG] FE-5902 a single date shows its Berlin day and Berlin begin time`
  - `test/events/event-time-zone.test.tsx › event times in Berlin: event list card [BUG] FE-5902 an event that has not begun shows its Berlin first day`
  - `test/events/event-time-zone.test.tsx › event times in Berlin: event list card [BUG] FE-5902 a running event shows its Berlin last day`

### FE-5904 An event without a time of day shows a time when the browser is west of Berlin
- **Severity:** medium
- **Class:** DATETIME
- **Module:** events
- **Pattern:** `event-date-browser-zone`
- **What the code does:** an event page leaves out the time when begin and end are the same and the hour is before 6; it reads that hour with `getHours` in the browser's zone. An event the API stores without a time (begin and end at Berlin midnight, 22:00 or 23:00 UTC) reads as 18:00 or 19:00 in New York and shows that time, "3.4.2030 18:00", where a visitor in Berlin sees only the day.
- **What it should do:** the rule "no time of day" is decided on the Berlin hour, whatever the browser's zone, and the event shows no time.
- **Where:** `components/modules/event.tsx › getTime`
- **Proven by:** `test/events/event-time-zone.test.tsx › event times in Berlin: event page [BUG] FE-5904 a date whose begin and end are Berlin midnight shows no time`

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

## Calendar export

### FE-5702 The calendar file leaves out the full address of an event with its own place
- **Severity:** medium
- **Class:** DATA
- **Module:** events
- **What the code does:** the export builds `LOCATION` from the free-text `address` and the linked venues only. The event's `fullAddress`, which the event page shows for an event with its own place (and which the event suggestion form now collects instead of a free-text address), is not passed into the file. An own-place event without a venue exports with no place at all; one with a venue exports only the venue.
- **What it should do:** the file names the event's full address as its place, as the event page does, with the venues after it.
- **Where:** `components/modules/eventIcsExport.tsx › exportDates`, `utils/ics.ts › locationOf`
- **Proven by:**
  - `test/events/ics-dialog.test.tsx › event dates export: the download [BUG] FE-5702 an event with its own place exports its full address as the place (event-own-place-no-venue-de)`
  - `test/events/ics-dialog.test.tsx › event dates export: the download [BUG] FE-5702 an event with its own place exports its full address as the place (event-own-place-and-venue-de)`
