# Known bugs: tours

Rules: `docs/known-bugs/README.md`.

## Tour pages

### FE-702 The map highlights the wrong stop when the stops arrive out of order
- **Severity:** low
- **Class:** DATA, MAP
- **Module:** tours
- **What the code does:** `createTourStops` marks the stop at the given index as the highlighted one, then sorts the list by number. When the API's list is not in number order, the highlight stays on the stop that was at that index before the sort. The stop page passes `number - 1`.
- **What it should do:** highlight the stop whose number is `index + 1`, whatever the order of the list.
- **Where:** `components/modules/tourShared.ts › createTourStops`
- **Proven by:** `test/tours/tour-stops-map.test.ts › createTourStops [BUG] FE-702 highlights the stop whose number the page shows when the list arrives out of order`

### FE-703 The tour introduction shows a "Photo:" line for an image without credits
- **Severity:** low
- **Class:** DATA
- **Module:** tours
- **Pattern:** `credits-compared-to-string`
- **What the code does:** the line shows unless `credits !== ""`; credits are a translated value or `null`, so the line "Photo:" shows with nothing after it. The tour page (`tour.tsx`) has the same condition.
- **What it should do:** show the line only when the image has credits.
- **Where:** `components/modules/tourIntroduction.tsx › ModuleComponentTourIntroduction`
- **Proven by:** `test/tours/tour-pages.test.tsx › photo credits on the tour pages [BUG] FE-703 the introduction shows no credit line for an image without credits`
- **Also:** FE-711

### FE-704 A tour stop that shows its location's image names the stop's own credit
- **Severity:** low
- **Class:** DATA
- **Module:** tours
- **Pattern:** `credits-compared-to-string`
- **What the code does:** without an image of its own the stop page shows the location's hero image, but the credit line reads the stop's own `heroImage.credits`. The credit of the shown image is never named, and the line "Photo:" shows empty.
- **What it should do:** name the credit of the image that is shown, and nothing when it has none.
- **Where:** `components/modules/tourStop.tsx › ModuleComponentTourStop`
- **Proven by:** `test/tours/tour-pages.test.tsx › photo credits on the tour pages [BUG] FE-704 a stop that shows its location's image names that image's credit`
- **Also:** FE-703

### FE-1103 A tour without stops shows nothing at all
- **Severity:** low
- **Class:** DATA
- **Module:** tours
- **What the code does:** the whole panel of the tour page (title row, back link, cards, footer) is drawn only when the tour has stops. A tour without stops opens an empty drawer. Its introduction page (stop 0) shows the tour.
- **What it should do:** show at least the title, the back link and the facts of the tour.
- **Where:** `components/modules/tour.tsx › ModuleComponentTour`
- **Proven by:** `test/tours/tour-contents.test.tsx › tour page: facts and heading [BUG] FE-1103 a tour without stops still shows its title`

### FE-1106 Below 720 px, back from the introduction leaves the tour map without its stops
- **Severity:** medium
- **Class:** MAP
- **Module:** tours
- **What the code does:** on the phone layout, a visitor who opens the introduction and comes back with the back arrow gets the tour page with the path, but the stops are not drawn. The page treats every return as a restored scroll position and draws the stops only when the carousel is scrolled, and a carousel that was never scrolled sends no scroll. From 720 px the same path draws them.
- **What it should do:** draw the stops of the tour again, with no highlight, when the page comes back.
- **Where:** `components/modules/tour.tsx › ModuleComponentTour`
- **Proven by:** `test/browser/content/back-links.spec.ts › a tour comes back where it was, below 720 px [BUG] FE-1106 SR-3 after the introduction and back, the stops are drawn on the map again`

## Tour introduction

### FE-1104 The back arrow of the tour introduction points at the introduction itself
- **Severity:** low
- **Class:** ROUTING
- **Module:** tours
- **What the code does:** the arrow in the title row of the introduction (stop 0) links to `/tour/<slug>/0`, the page it is on. With a page of the site in the history the arrow goes one step back, but for a visitor without history (a shared link, a new tab) it leads nowhere. The stop pages use the same address, which is right for them.
- **What it should do:** lead to the tour page (`/tour/<slug>`), in both languages.
- **Where:** `components/modules/tourIntroduction.tsx › ModuleComponentTourIntroduction`
- **Proven by:** `test/tours/tour-contents.test.tsx › tour introduction [BUG] FE-1104 the back arrow of the introduction leads to the tour, not to the introduction itself`

## Backend errors

### FE-1304 A GraphQL error on a tour, a tour stop or the tour list answers 404
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** tours
- **Pattern:** `detail-error-as-not-found`
- **What the code does:** when the API answers the request with a GraphQL `errors` array and no data, `getStaticProps` treats it like an unknown slug (or an empty tour list) and returns `notFound` with `revalidate: 240`. The visitor gets the 404 page, and the server keeps that 404 for four minutes, although the page exists. Next.js serves that 404 and keeps it until the revalidate time passes. Routes: `pages/tour/[slug].tsx`, `pages/tour/[slug]/[stop].tsx`, `pages/embed/tour/[slug].tsx`, `pages/touren.tsx`, `pages/tours.tsx`, `pages/embed/create/tour.tsx`.
- **What it should do:** throw, so that Next.js answers 500 and shows the 500 page, and renews the page at the next request. Only an answer without errors and without data is a 404.
- **Where:** `components/modules/tour.tsx › ModuleTourGetStaticProps`, `components/modules/tourStop.tsx › ModuleTourStopGetStaticProps`, `components/modules/tours.tsx › ModuleToursGetStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: the detail routes answer 500, not 404 [BUG] FE-1304 a GraphQL error while a tour, a tour stop or the tour list renders answers 500, not a (cached) 404`

