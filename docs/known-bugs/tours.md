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
