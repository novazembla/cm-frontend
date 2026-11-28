# Known bugs: cross-cutting

Rules: `docs/known-bugs/README.md`.

## Map

### FE-906 After a filter the map does not fit the filtered points
- **Severity:** medium
- **Class:** MAP
- **Module:** map, embed
- **What the code does:** `fitToBounds` asks the map for a camera that fits the bounds (with padding and the minimum zoom), copies the options into it, and then eases to `options` instead of the computed camera. The computed zoom and centre are thrown away, so the view does not change to the filtered points; some of them lie off the screen or under the drawer. The padding (`getBoundsPadding()`) passed to `easeTo` stays on the map, and the map library's `maxBounds` check ignores it: on a phone (padding 80, 40, 80 and 100) the map can be dragged 20 px past its western limit and 10 px past its southern limit, while the eastern and northern edges stop short of theirs. The embedded map (`components/modules/locationsEmbed.tsx`, `fitToCurrentViewBounds`) and the embedded tour (`components/modules/tourEmbed.tsx`, `MapTour.fitToBounds`) end in the same function and show only part of the filtered places or stops; inside the 300 px frame of an embed code most of a tour's stops or a filter's places lie outside the frame, and a code for one chosen place shows an empty map.
- **What it should do:** ease to the computed camera, so every filtered point is visible clear of the drawer, the controls and the edges, and leave no padding on the map that lets it leave its bounds.
- **Where:** `services/CultureMap.ts › CultureMap.fitToBounds`
- **Proven by:**
  - `test/browser/map/filters.spec.ts › map after a filter [BUG] FE-906 M8-1 after a filter the map shows every filtered point, clear of the drawer, the controls and the edges`
  - `test/browser/map/gestures.spec.ts › limits [BUG] FE-906 M6-8 zoomed out, the map cannot be dragged out of its limits in any direction`
  - `test/browser/embed/embedded-map.spec.ts › embedded map page [BUG] FE-906 the embedded map shows every filtered place`
  - `test/browser/embed/embedded-map.spec.ts › embedded map page [BUG] FE-906 the embedded tour shows every stop`
  - `test/browser/embed/embed-code.spec.ts › embed code in another page: the whole choice is in the frame [BUG] FE-906 the embedded tour in the 300 px frame shows every stop`
  - `test/browser/embed/embed-code.spec.ts › embed code in another page: the whole choice is in the frame [BUG] FE-906 the embedded map with a filter in the 300 px frame shows every filtered place`
  - `test/browser/embed/embed-code.spec.ts › embed code in another page: the whole choice is in the frame [BUG] FE-906 the embedded map of one chosen place in the 300 px frame shows that place`

