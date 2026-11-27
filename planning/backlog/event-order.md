# Backlog: a stable order for events and their dates

Status: backlog, not planned. Found in round `joint-1` when the owner reviewed the event-list screenshots after the test world was re-recorded (2026-11-27). Related open bug: FE-110 (`docs/known-bugs/cross-cutting.md`, pattern `order-without-tiebreaker`).

## What the owner saw
The screenshot of `/veranstaltungen` (`test/browser/visual/events.visual.spec.ts`, shot `event-list`) showed the events of one day in a new order after the re-record, although no event, date or time had changed. A re-record compared with the one before: same events, same slugs, same `begin`, `end`, `firstEventDate` and `lastEventDate`. Only items that tie on the sort key moved. The quick-search changes of the same re-record are real content changes of the newer seed (more pages, one more concert, no venue without coordinates), not order noise.

## Analysis
1. **The event list's requests sort by the first date only.** `components/modules/events.tsx › ModuleComponentEvents` starts from an initial query state whose `orderBy` is `[{ firstEventDate: "asc" }]`. The page's default view and every filter (today, tomorrow, weekend, next 7 days, own date, keyword, event type) send that order. One request in the same module sends `[{ firstEventDate: "asc" }, { title_<lang>: "asc" }]`.
2. **`firstEventDate` holds the day, not the time** (midnight Berlin, stored in UTC). Every event of one day ties, for example the eight events of 28 March in the test world. The API (monorepo `dao/model.ts › query`) passes the website's `orderBy` to the database unchanged and adds no tie-breaker, so the database returns a tie group in any order, and that order can change with every recording or deployment.
   - The recorded answer "look-ahead only", which the screenshot shows, went from 82, 83, 98, 39, 36, 1, 2, 68, 20, 67 to 82, 83, 98, 1, 20, 79, 2, 36, 68, 39.
3. **Date and title are not unique either.** The seed holds same-day events with the same title (two "Workshop I Gewaltfreie Kommunikation" on 28 March, ids 36 and 39). Even the request that adds the title swapped those two. Only a unique key, the `id`, makes the order total.
4. **The dates inside one event are sorted by day only.** The API orders an event's `dates` by `date` (the day) and nothing else (monorepo `dao/event.ts`, the `dates` include of the list and single reads). Two slots on the same day can come back in either order: in the re-record, "Workshop I Yoga für alle" returned 10:15–11:00 before 09:15–10:00 on 4 April.
   - The event page lists the dates in the order they come (`components/modules/event.tsx`, the upcoming dates).
   - The list card takes the time of a single-day event from the first date (`components/ui/ListedEvent.tsx › ListedEvent`), so it can show the later slot's time.
5. The location list sorts by title only (FE-110), with the same paging risk.

## Fix (owner's direction, 2026-11-27: the website alone should be enough)
- Every event list request sends `[{ firstEventDate: "asc" }, { title_<lang>: "asc" }, { id: "asc" }]`; the location list `[{ title_<lang>: "asc" }, { id: "asc" }]`. This closes FE-110. Only variable values change, not the GraphQL documents, but the order is a value sent to the API: a behaviour change for the owner to confirm, and the recorded world must be re-recorded so the mock API answers the new variables.
- The dates inside an event: the website sorts them itself by `begin` (then `end`) before it shows them, on the event page and in the list card. This needs no API change. An API order by `date`, then `begin`, is the alternative if the monorepo wants it for the admin app as well.
- Open choice: same-day events ordered by title (as above) or by start time. Start time needs either a client-side sort within a page (paging stays by date and title) or an API field; title is the simple choice.
- Tests: the two `[BUG] FE-110` tests in `test/map/order-tiebreak.test.tsx`, extended to the initial and filter requests; a jsdom test that the event page and the list card show the earlier slot first when the API returns the later one first; then a re-record and the visual shots `event-list`, `event-list-en`, the event detail shots.
