# Known bugs: events

Rules: `docs/known-bugs/README.md`.

## Event filter

### FE-504 A keyword with `&` (or `+`, `%`, `#`) does not survive the address bar
- **Severity:** medium
- **Class:** ROUTING
- **Module:** events
- **Pattern:** `search-term-in-url`
- **What the code does:** same as the location filter: the keyword is written raw into the address (`/veranstaltungen/s=a&b`) and reads back as `a`.
- **What it should do:** the address of a filter reads back as the same filter.
- **Where:** `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/events/events-filter.test.tsx › event filter: the URL follows the filter [BUG] FE-504 a keyword with & survives the trip through the address bar`
- **Also:** FE-501

### FE-505 The event filter sends the keyword untrimmed
- **Severity:** low
- **Class:** DATA
- **Module:** events
- **Pattern:** `keyword-untrimmed`
- **What the code does:** the length check and the address use the trimmed keyword, the `fullText` clause the raw one.
- **What it should do:** send the trimmed keyword.
- **Where:** `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/events/events-filter.test.tsx › event filter: where sent to the API [BUG] FE-505 the keyword is sent trimmed, as the address bar shows it`
- **Also:** FE-502

### FE-506 A link with `tacc` does not open the accessibility panel
- **Severity:** low
- **Class:** A11Y
- **Module:** events
- **Pattern:** `accordion-index-fixed`
- **What the code does:** the panels to open are chosen by fixed numbers (range 0, keyword 1, event type 2); the accessibility panel (3) is never opened, so a filtered accessibility term sits in a closed panel.
- **What it should do:** open the panel of every filtered field.
- **Where:** `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/events/events-filter.test.tsx › event filter: accordion [BUG] FE-506 a link with 'tacc' opens the accessibility panel`
- **Also:** FE-503

### FE-507 "Reset all filters" keeps the accessibility filter
- **Severity:** medium
- **Class:** DATA
- **Module:** events
- **What the code does:** the reset button resets the form with a misspelt key (`accessibilty`), so the accessibility selection stays: the list stays filtered and the request still carries the accessibility clause.
- **What it should do:** clear the accessibility selection with the rest.
- **Where:** `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/events/events-filter.test.tsx › event filter: reset [BUG] FE-507 clears the accessibility filter as well`

## Date ranges

### FE-508 "Upcoming weekend" on a Saturday or Sunday jumps to the next weekend
- **Severity:** medium
- **Class:** DATETIME
- **Module:** events
- **What the code does:** on Saturday the range is next Saturday to next Monday, on Sunday it is next Saturday to the Monday after; the weekend that is running is not offered.
- **What it should do:** on Saturday and Sunday the range covers the running weekend (it includes today and ends Monday 00:00). Owner to confirm the intended reading of "upcoming".
- **Where:** `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/events/events-date-ranges.test.tsx › event date ranges away from a clock change (March 4 to 10, 2030: Monday to Sunday) [BUG] FE-508 weekend on a Saturday and a Sunday is the weekend that is running`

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
- **Also:** FE-512, FE-706

## Event list

### FE-1002 A count of 0 is written in the singular
- **Severity:** low
- **Class:** I18N
- **Module:** events
- **Pattern:** `count-zero-singular`
- **What the code does:** the result line takes the singular text for every count up to 1, so an empty list reads "0 Event gefunden" and "0 event found".
- **What it should do:** use the plural for 0 ("0 Events gefunden", "0 events found").
- **Where:** `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/events/event-list.test.tsx › event list: German [BUG] FE-1002 a count of 0 is written in the plural`
- **Also:** FE-2903

### FE-1003 The request after the first one drops the title order
- **Severity:** low
- **Class:** DATA
- **Module:** events
- **What the code does:** the first request orders by first date and title (in the page language); the refetch the page sends right after loading, and every filter request, order by first date only, so events of the same day come back in no defined order.
- **What it should do:** keep the title (and the unique tie-breaker, FE-110) in every request.
- **Where:** `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/events/event-list.test.tsx › event list: German [BUG] FE-1003 the request the page sends after the first one keeps the title order`
- **Also:** FE-110

## Event detail

### FE-712 The canonical address of an event is a tour address
- **Severity:** medium
- **Class:** SEO
- **Module:** events
- **Pattern:** `canonical-tour-prefix`
- **What the code does:** the canonical link is `<site>/tour/<event slug>` (`/en/tour/…` in English), an address that is no event page.
- **What it should do:** point at the page's own address: `/veranstaltung/<slug>` in German, `/en/event/<slug>` in English.
- **Where:** `components/modules/event.tsx › ModuleComponentEvent`
- **Proven by:** `test/locations/event-detail.test.tsx › event detail page [BUG] FE-712 the canonical address is the event's own page, not a tour page`
- **Also:** FE-707

### FE-713 A term that the settings do not know takes the whole event page down
- **Severity:** medium
- **Class:** DATA
- **Module:** events
- **Pattern:** `taxonomy-reduce-undefined`
- **What the code does:** the same grouping `reduce` as on the location page returns nothing for a term that is not in the settings, and the next step throws a `TypeError`: the page does not render.
- **What it should do:** skip the unknown term and show the others.
- **Where:** `components/modules/event.tsx › ModuleComponentEvent`
- **Proven by:** `test/locations/event-detail.test.tsx › event detail page [BUG] FE-713 a term that the settings do not know does not take the whole page down`
- **Also:** FE-708

### FE-714 External links of an event carry `rel="no-referral no-follow"`
- **Severity:** low
- **Class:** PRIVACY
- **Module:** events
- **Pattern:** `rel-no-referral`
- **What the code does:** the event's website links open in a new tab with `rel="no-referral no-follow"`; neither is a link type, so the browser sends the referrer and search engines follow the link.
- **What it should do:** `rel="noopener noreferrer nofollow"`.
- **Where:** `components/modules/event.tsx › ModuleComponentEvent`
- **Proven by:** `test/locations/event-detail.test.tsx › event detail page [BUG] FE-714 external links give no referrer (rel carries a valid noreferrer)`
- **Also:** FE-710

### FE-715 A hero image without credits still gets a "Photo:" line on the event page
- **Severity:** low
- **Class:** DATA
- **Module:** events
- **Pattern:** `credits-compared-to-string`
- **What the code does:** the line shows unless `credits !== ""`; credits are a translated value or `null`, so "Photo:" shows with nothing after it.
- **What it should do:** show the line only when the image has credits.
- **Where:** `components/modules/event.tsx › ModuleComponentEvent`
- **Proven by:** `test/locations/event-detail.test.tsx › event detail page: the photo credit [BUG] FE-715 a hero image without credits shows no credit line`
- **Also:** FE-711

### FE-3502 "Show all" under a long list of dates cannot be reached with the keyboard
- **Severity:** medium
- **Class:** A11Y
- **Module:** events
- **What the code does:** the control that unfolds a list of more than 10 dates is a `Link` with an `onClick` and no `href`. An `<a>` without `href` is not in the Tab order and does not answer Enter, so a keyboard user cannot unfold the list (WCAG 2.1.1).
- **What it should do:** be a button (or carry an address), reachable with Tab and working with Enter and Space.
- **Where:** `components/modules/event.tsx › ModuleComponentEvent`
- **Proven by:** `test/events/event-detail-page.test.tsx › event page: the folded list of dates [BUG] FE-3502 the 'show all' control can be reached with the keyboard`

## Backend errors

### FE-1302 A GraphQL error on an event page answers 404
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** events
- **Pattern:** `detail-error-as-not-found`
- **What the code does:** when the API answers the request with a GraphQL `errors` array and no data, `getStaticProps` treats it like an unknown slug and returns `notFound` with `revalidate: 240`. The visitor gets the 404 page, and the server keeps that 404 for four minutes, although the page exists. Next.js serves that 404 and keeps it until the revalidate time passes. Routes: `pages/veranstaltung/[slug].tsx`, `pages/event/[slug].tsx`.
- **What it should do:** throw, so that Next.js answers 500 and shows the 500 page, and renews the page at the next request. Only an answer without errors and without data is a 404.
- **Where:** `components/modules/event.tsx › ModuleEventGetStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: the detail routes answer 500, not 404 [BUG] FE-1302 a GraphQL error while an event page renders answers 500, not a (cached) 404`

### FE-1307 A GraphQL error on an event list page gives a page without settings
- **Severity:** medium
- **Class:** DATA
- **Module:** events
- **Pattern:** `settings-error-ignored`
- **What the code does:** when the API answers with a GraphQL `errors` array and no data, `getStaticProps` returns the props with `frontendSettings: undefined` and a revalidate time, and nothing throws. The page then renders without settings (the settings provider hands `null` on; what a page without settings does is FE-402), and the server keeps that page for the revalidate time. Routes: the four event list pages.
- **What it should do:** throw when the answer has no settings, so that Next.js answers 500 and shows the 500 page.
- **Where:** `pages/veranstaltungen/index.tsx › getStaticProps`, `pages/veranstaltungen/[filter].tsx › getStaticProps`, `pages/events/index.tsx › getStaticProps`, `pages/events/[filter].tsx › getStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: pages that need only the settings answer 500, not a page without settings [BUG] FE-1307 a GraphQL error while an event list page renders answers 500, not a page without settings`
