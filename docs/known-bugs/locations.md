# Known bugs: locations

Rules: `docs/known-bugs/README.md`.

## Location detail

### FE-705 A location without coordinates is highlighted and the map pans to 0, 0
- **Severity:** low
- **Class:** MAP, DATA
- **Module:** locations
- **What the code does:** the detail page builds its map highlight from `lat` and `lng` without checking them. For a location without coordinates it sends `null` for both, so the map highlights a point at 0, 0 and pans there.
- **What it should do:** highlight nothing and leave the map where it is when the location has no coordinates.
- **Where:** `components/modules/location.tsx › ModuleComponentLocation`
- **Proven by:** `test/locations/location-detail.test.tsx › location detail: the map [BUG] FE-705 a location without coordinates is not highlighted and the map does not pan to it`

### FE-706 The look-ahead of the events held at a location drifts by an hour across a clock change
- **Severity:** low
- **Class:** DATETIME
- **Module:** locations
- **Pattern:** `day-by-milliseconds`
- **What the code does:** the look-ahead (`eventLookAheadDays`) is today's midnight plus that many 24-hour steps. From March 28 it ends at 01:00 instead of 00:00 on July 6, so an event that begins at 00:30 on the 100th day is listed.
- **What it should do:** end at a local midnight (calendar-day arithmetic).
- **Where:** `components/modules/location.tsx › ModuleComponentLocation`
- **Proven by:** `test/locations/location-detail.test.tsx › location detail: events held at the location [BUG] FE-706 the look-ahead is 100 calendar days: an event after midnight of the 100th day stays out across the clock change`
- **Also:** FE-513

### FE-707 The canonical address of a location is a tour address
- **Severity:** medium
- **Class:** SEO
- **Module:** locations
- **Pattern:** `canonical-tour-prefix`
- **What the code does:** the canonical link is `<site>/tour/<location slug>` (`/en/tour/…` in English). That address is no location page, so search engines are told that a location page is a copy of a page that does not exist.
- **What it should do:** point at the page's own address: `/ort/<slug>` in German, `/en/location/<slug>` in English.
- **Where:** `components/modules/location.tsx › ModuleComponentLocation`
- **Proven by:** `test/locations/location-detail.test.tsx › location detail: the head [BUG] FE-707 the canonical address is the location's own page, not a tour page`
- **Also:** FE-712

### FE-708 A term that the settings do not know takes the whole location page down
- **Severity:** medium
- **Class:** DATA
- **Module:** locations
- **Pattern:** `taxonomy-reduce-undefined`
- **What the code does:** the terms are grouped by a `reduce` whose callback returns nothing for a term that is not in the settings. The next step then reads `tax in undefined` and throws a `TypeError`, so the page does not render (with static generation: no page and an error). The group is also lost when the unknown term is the last one.
- **What it should do:** skip the unknown term and show the others.
- **Where:** `components/modules/location.tsx › ModuleComponentLocation`
- **Proven by:** `test/locations/location-detail.test.tsx › location detail: terms of the location and the settings [BUG] FE-708 a term that the settings do not know does not take the whole page down`
- **Also:** FE-713

### FE-711 A hero image without credits still gets a "Photo:" line
- **Severity:** low
- **Class:** DATA
- **Module:** locations
- **Pattern:** `credits-compared-to-string`
- **What the code does:** the credit line shows unless `credits !== ""`. Credits are a translated value (an object or `null`), never `""`, so the line "Photo:" shows with nothing after it.
- **What it should do:** show the line only when the image has credits in the page's language (or the default one).
- **Where:** `components/modules/location.tsx › ModuleComponentLocation`
- **Proven by:** `test/locations/location-detail.test.tsx › location detail: the photo credit [BUG] FE-711 a hero image without credits shows no credit line`
- **Also:** FE-703, FE-715

## Backend errors

### FE-1301 A GraphQL error on a location page answers 404
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** locations
- **Pattern:** `detail-error-as-not-found`
- **What the code does:** when the API answers the request with a GraphQL `errors` array and no data, `getStaticProps` treats it like an unknown slug and returns `notFound` with `revalidate: 240`. The visitor gets the 404 page, and the server keeps that 404 for four minutes, although the page exists. Next.js serves that 404 and keeps it until the revalidate time passes. Routes: `pages/ort/[slug].tsx`, `pages/location/[slug].tsx`.
- **What it should do:** throw, so that Next.js answers 500 and shows the 500 page, and renews the page at the next request. Only an answer without errors and without data is a 404.
- **Where:** `components/modules/location.tsx › ModuleLocationGetStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: the detail routes answer 500, not 404 [BUG] FE-1301 a GraphQL error while a location page renders answers 500, not a (cached) 404`
