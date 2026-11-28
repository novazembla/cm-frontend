# Known bugs: map

Rules: `docs/known-bugs/README.md`.

## Map views and popups

### FE-909 Opening a filtered address leaves the map drawing every location
- **Severity:** medium
- **Class:** MAP, DATA
- **Module:** map
- **What the code does:** the filter's address effect runs again each time its inputs change (the stored query, and `isInitialLoad` once the list answer is in) and calls `setView` on every run. While the map is not ready, `setView` queues a job that loads the data of all locations. When the answer with the filter's ids comes before the list answer and before the map is ready, the filtered data is queued first and the `setView` job of the later run is queued after it. The jobs run in that order, so the map ends with all locations (57 in the recorded world) while the list counts the filtered ones (9).
- **What it should do:** the map draws exactly the locations the list counts, whatever the order in which the page, the filter and the map finish loading.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`, `services/CultureMap.ts › CultureMap.setView`
- **Proven by:** `test/map/filter-map-order.test.tsx › location filter: the map and the list [BUG] FE-909 the filtered places are the last thing the map is asked to show, when the ids answer comes before the list answer`
- **Fix attempts:** round `bugs-1` made three attempts and reverted the fix (decision D18 of that round). Tried: remembering the last view applied per map and calling `setView` only when it changes; the same, held until the map object exists (the first version never drew, because the view was remembered before the map existed); sending the filtered ids again after each `setView`. The last one is the simplest and passes this entry's test. **Why it was reverted:** a map that obeys the filter breaks page tests whose worlds are inconsistent. `spiderWorld` and the smoke scenario replace the map's points but do not answer `locationIds` with those points' ids, so the map has nothing to draw (spiderfy SG-2, SG-3, SG-5 and the map-style smoke test fail). **To pick it up:** first make those worlds answer `locationIds` with their own points (a test-rig change), then apply the fix; also keep the map following the ids after "Reset all filters" (`mapFollowsIds` in `locations.tsx`, with its test in `test/map/filter-map-order.test.tsx`).


### FE-912 A cluster of pins that lie within metres of each other cannot be opened by a click
- **Severity:** medium
- **Class:** MAP
- **Module:** map
- **What the code does:** when the first child of a clicked cluster is itself a cluster, the click only eases to `min(expansion zoom, maxZoom - 2)` and opens no legs. Three pins within five metres form one cluster up to zoom 18 and their first child is a cluster, so the click eases to zoom 18 and stays there; clicking again does nothing. The legs open only after the visitor zooms in to 19 by hand (the zoom button reaches it), where the pin five metres away is apart and the cluster of the two same-address pins opens.
- **What it should do:** open the cluster's legs when the click cannot zoom in any further.
- **Where:** `services/MapViewClustered.ts › MapViewClustered.render`
- **Proven by:** `test/browser/map/markers.spec.ts › cluster of pins that cannot split [BUG] FE-912 clicking a cluster of three pins within metres opens its legs`
- **Fix attempts:** round `bugs-1` made one attempt and reverted it under that round's per-fix fallback. Tried: take the easing branch only while the map's zoom is still below `min(expansion zoom, maxZoom - 2)`, and fall through to the branch that opens the legs otherwise. The legs did not open in this entry's test, and M5-1 (`test/browser/map/markers.spec.ts`, a cluster click zooms in and splits the cluster) failed. **To pick it up:** check in the browser which branch the click takes at zoom 18 (the zoom after `easeTo` may not have settled when the condition is read), and run it together with FE-906, which changes the same first view.

### FE-2911 On a phone the popup of a pin or a spiderfy leg runs past the map's right edge
- **Severity:** low
- **Class:** MAP
- **Module:** map
- **Pattern:** `popup-touch-offset-fixed`
- **What the code does:** with touch the popup is shifted by a fixed offset to the right of the pin (`POPUP_OFFSET_TOUCH`), for a pin and for a spiderfy leg alike. The map's own flip of the anchor to the other side is not enough near the right edge: a leg popup ends 30 px beyond the map, one of a pin 45 px from the edge 8 px beyond it, so the link arrow is cut off.
- **What it should do:** the popup lies inside the map's box, whatever the place of the pin or leg.
- **Where:** `services/MapPopup.ts › MapPopup.show`, `services/CultureMap.ts › CultureMap` (`POPUP_OFFSET_TOUCH`), `services/MapClusterDetail.ts › MapClusterDetail.init` (leg popup offset)
- **Proven by:**
  - `test/browser/map/popup-anchor.spec.ts › popup stays inside the map with touch [BUG] FE-2911 PA-4 the popup of a spiderfy leg stays inside the map on a phone`
  - `test/browser/map/popup-anchor.spec.ts › popup stays inside the map with touch [BUG] FE-2911 PA-5 the popup of a pin 45 px from the right edge stays inside the map on a phone`
- **Fix attempts:** not attempted in round `bugs-1` (low confidence: browser geometry). Sketch from that round: after `addTo`, measure the popup against the map's box and call `setOffset` again with the horizontal shift reduced by the overflow (right and left edge); or mirror the touch offset when the point's `map.project` position is near the edge. The leg offset in `MapClusterDetail.init` adds the same touch offset and needs the same treatment. FE-913 changed `MapPopup.show` in that round (the hash now includes the path), so check the other tests in `test/browser/map/popup-anchor.spec.ts` with it.

