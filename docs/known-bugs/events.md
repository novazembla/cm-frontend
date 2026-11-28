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
- **Fix attempts:** round `bugs-1` fixed this and reverted it (decision D17 of that round). The fix counts days on the calendar: one helper sets today's midnight and moves it with `setDate(getDate() + n)`, and every window steps from day to day that way instead of adding `ONE_DAY`. The code was right, but on the page tests' pinned day it changes the `lt` and `gte` values sent to the API by one hour, and the recorded world answers only the old values, so the event list page tests failed as "not recorded". **To pick it up:** apply the calendar-day arithmetic, re-record the world from a monorepo commit (owner decision if that needs `--allow-commit`), and run the event list page tests. FE-513 is the same change and goes with it. The world was re-recorded after the round; whether the new recording already answers the calendar-day values is unchecked.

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
- **Fix attempts:** reverted together with FE-512 in round `bugs-1` (decision D17): `lt` becomes today's midnight moved by `eventLookAheadDays` calendar days. The values sent to the API change on the pinned test day, and the recorded world did not answer them. Same pick-up as FE-512. The location page's look-ahead (`location.tsx`) already counts calendar days; it filters on the client, so no API value changed there.

