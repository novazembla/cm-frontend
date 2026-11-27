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

