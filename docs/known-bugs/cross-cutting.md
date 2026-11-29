# Known bugs: cross-cutting

Rules: `docs/known-bugs/README.md`.

## API HTML

### FE-5701 A void embed or frame without a closing tag removes all text after it
- **Severity:** medium
- **Class:** DATA
- **Module:** homepage, locations, events, tours, pages
- **What the code does:** the cleaner removes `embed` and `frame` together with their content, up to the closing tag. These are void elements: an editor's `<embed …>` or `<frame …>` has no closing tag, so everything after it in the description is removed too, without a trace.
- **What it should do:** an `embed` or `frame` without a closing tag is removed alone; the text after it stays, as a browser would read it.
- **Where:** `utils/sanitizeHtml.ts › skipContent`
- **Proven by:** `test/events/sanitize-html.test.ts › sanitizeHtml: hostile markup [BUG] FE-5701 a void embed or frame without a closing tag is removed alone and the text after it stays`

## Time zone

### FE-5903 The event card shows its date in the browser's zone, not Berlin time
- **Severity:** medium
- **Class:** DATETIME
- **Module:** homepage, locations
- **Pattern:** `event-date-browser-zone`
- **What the code does:** the event card, used on the home page and in the event list of a venue page, formats the day ("Ab …", "Bis …", the single day) with `toLocaleDateString` without a time zone. In New York an event on 4 April (Berlin) shows "3.4.2030", and the last day of a series ending on 16 June shows "15.6.2030".
- **What it should do:** the day on the card is the Berlin day, whatever the browser's zone.
- **Where:** `components/ui/CardEvent.tsx › CardEvent`
- **Proven by:**
  - `test/events/event-time-zone.test.tsx › event times in Berlin: event card [BUG] FE-5903 a single date shows its Berlin day`
  - `test/events/event-time-zone.test.tsx › event times in Berlin: event card [BUG] FE-5903 an event that has not begun shows its Berlin first day`
  - `test/events/event-time-zone.test.tsx › event times in Berlin: event card [BUG] FE-5903 a running event shows its Berlin last day`
