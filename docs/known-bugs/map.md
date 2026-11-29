# Known bugs: map

Rules: `docs/known-bugs/README.md`.

## Map views and popups

### FE-2911 On a phone the popup of a pin or a spiderfy leg runs past the map's right edge
- **Severity:** low
- **Class:** MAP
- **Module:** map
- **Pattern:** `popup-touch-offset-fixed`
- **What the code does:** with touch the popup is shifted by a fixed offset to the right of the pin (`POPUP_OFFSET_TOUCH`), for a pin and for a spiderfy leg alike. The map's own flip of the anchor to the other side is not enough near the right edge: a leg popup ends 30 px beyond the map, one of a pin 45 px from the edge 8 px beyond it, so the link arrow is cut off.
- **What it should do:** the popup lies inside the map's box, whatever the place of the pin or leg.
- **Where:** `services/MapPopup.ts › MapPopup.show`, `services/CultureMap.ts › CultureMap` (`POPUP_OFFSET_TOUCH`), `services/MapClusterDetail.ts › MapClusterDetail.createSpiderfier` (leg popup offset)
- **Proven by:**
  - `test/browser/map/popup-anchor.spec.ts › popup stays inside the map with touch [BUG] FE-2911 PA-4 the popup of a spiderfy leg stays inside the map on a phone`
  - `test/browser/map/popup-anchor.spec.ts › popup stays inside the map with touch [BUG] FE-2911 PA-5 the popup of a pin 45 px from the right edge stays inside the map on a phone`
- **Fix attempts:** not attempted in round `bugs-1` (low confidence: browser geometry). Sketch from that round: after `addTo`, measure the popup against the map's box and call `setOffset` again with the horizontal shift reduced by the overflow (right and left edge); or mirror the touch offset when the point's `map.project` position is near the edge. The leg offset in `MapClusterDetail.createSpiderfier` adds the same touch offset and needs the same treatment. FE-913 changed `MapPopup.show` in that round (the hash now includes the path), so check the other tests in `test/browser/map/popup-anchor.spec.ts` with it.

### FE-5801 A click on the link of a popup opened with a mouse navigates twice
- **Severity:** low
- **Class:** MAP
- **Module:** map
- **What the code does:** with a mouse the popup's whole box opens the page on click, and so does its link ("View event", "View location"). The link's click handler navigates and does not stop the click, so it bubbles to the box, whose handler navigates again. One click on the link calls `onMapPointNavigate` twice; for an event that is two pans of the map.
- **What it should do:** one click on the link opens the page once, with one move of the map.
- **Where:** `services/MapPopup.ts › MapPopup.show`
- **Proven by:** `test/map/popup-navigate.test.ts › map popup: one click, one navigation [BUG] FE-5801 a click on the popup's link with a mouse opens the page once`
- **Fix attempts:** none.
