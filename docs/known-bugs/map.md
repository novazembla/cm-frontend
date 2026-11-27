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


### FE-901 The map popup's texts stay English on the German page
- **Severity:** low
- **Class:** I18N, MAP
- **Module:** map
- **What the code does:** the popup asks for `map.popupviewLocation` and `map.popupclose`, but neither German nor English `common.json` has these keys, so the default texts "View location" and "Close popup" are shown in both languages.
- **What it should do:** show German texts on the German page (keys in both locale files).
- **Where:** `services/MapPopup.ts › MapPopup.show`
- **Proven by:** `test/map/map-services.test.ts › map popup texts [BUG] FE-901 the popup's link and close link are German on the German page`

### FE-902 The location dot is not drawn again at the same position
- **Severity:** low
- **Class:** MAP
- **Module:** map
- **What the code does:** `render` skips drawing when the position hash equals the last one, but `clear` (switching the location off) does not reset the hash. Switching the location button off and on at the same position removes the dot and then draws nothing.
- **What it should do:** draw the dot again whenever it is not on the map.
- **Where:** `services/MapUserLocation.ts › MapUserLocation.clear`
- **Proven by:** `test/map/map-services.test.ts › user location dot [BUG] FE-902 switching the location off and on again at the same position draws the dot again`

### FE-903 The popup of a spiderfied leg links to a bare slug
- **Severity:** medium
- **Class:** ROUTING, MAP
- **Module:** map
- **What the code does:** the leg's popup is given only the slug (`ort-a-de`), while the leg's own click and every other pin build `/ort/<slug>` (`/location/<slug>` in English). The popup link then pushes the relative path `ort-a-de`.
- **What it should do:** pass the full path, as the other pins do.
- **Where:** `services/MapClusterDetail.ts › MapClusterDetail.init`
- **Proven by:** `test/map/map-services.test.ts › cluster detail legs [BUG] FE-903 the popup of a spiderfied leg links to the full location path, as every other pin does`

### FE-904 Redrawing a map view leaves its click and mouse listeners on the map
- **Severity:** medium
- **Class:** MAP
- **Module:** map
- **Pattern:** `event-key-split-on-dash`
- **What the code does:** `clear` rebuilds the arguments of `map.off` by splitting the stored key on `-`. For `click-clustered-locations` (and the mouse keys of that layer, and the same keys of the unclustered view) this yields the layer `clustered`, so `off` removes nothing. Every redraw (cluster switch off and on, a filter) adds another click handler, and one click on a pin navigates once for each.
- **What it should do:** remove exactly the handlers it added, however the layer is named.
- **Where:** `services/MapViewClustered.ts › MapViewClustered.clear`, `services/MapViewUnclustered.ts › MapViewUnclustered.clear`
- **Proven by:** `test/map/map-services.test.ts › clustered view [BUG] FE-904 drawing the clustered view again leaves one click listener per pin layer, not two`

### FE-907 When `/geojson` fails the map never becomes ready
- **Severity:** medium
- **Class:** MAP
- **Module:** map
- **What the code does:** the request for the points has no error handling: a failed answer (or one that is not a feature collection) leaves `baseDataLoaded` false, so the map never becomes ready, `setIsLoaded` is never called and the control column stays at opacity 0.
- **What it should do:** treat a failed request as an empty map: become ready, show the controls, and let the visitor use the map and the list.
- **Where:** `services/CultureMap.ts › CultureMap.init`
- **Proven by:** `test/browser/map/controls.spec.ts › map without points [BUG] FE-907 M1-3 when /geojson fails, the map is still usable: the control column appears`

### FE-910 Every later position pans the map back to the visitor
- **Severity:** medium
- **Class:** MAP
- **Module:** map
- **What the code does:** the position watch is started with the `geolocationUpdate` of the render in which the button was pressed. That function still sees `geolocationFirstPosition` as false, so every later position update pans the map to the visitor again, however far the visitor has moved the map away.
- **What it should do:** pan to the position once, on the first update; later updates only move the dot.
- **Where:** `components/app/Map.tsx › geolocationUpdate`
- **Proven by:** `test/browser/map/geolocation.spec.ts › location button [BUG] FE-910 M7-4 a later position moves the dot but does not pull the map back to the visitor`

### FE-912 A cluster of pins that lie within metres of each other cannot be opened by a click
- **Severity:** medium
- **Class:** MAP
- **Module:** map
- **What the code does:** when the first child of a clicked cluster is itself a cluster, the click only eases to `min(expansion zoom, maxZoom - 2)` and opens no legs. Three pins within five metres form one cluster up to zoom 18 and their first child is a cluster, so the click eases to zoom 18 and stays there; clicking again does nothing. The legs open only after the visitor zooms in to 19 by hand (the zoom button reaches it), where the pin five metres away is apart and the cluster of the two same-address pins opens.
- **What it should do:** open the cluster's legs when the click cannot zoom in any further.
- **Where:** `services/MapViewClustered.ts › MapViewClustered.render`
- **Proven by:** `test/browser/map/markers.spec.ts › cluster of pins that cannot split [BUG] FE-912 clicking a cluster of three pins within metres opens its legs`

### FE-913 A spiderfied leg's popup is not replaced when another leg is pointed at
- **Severity:** low
- **Class:** MAP
- **Module:** map
- **What the code does:** every leg of a spiderfied cluster gives the popup the cluster's position. `MapPopup.show` returns early when the popup is attached and the position hash is the same, before it clears the hide timers. With a touch, the popup of the first leg tapped stays for every other leg. With a mouse, the hide timers that pointing away from leg A started keep running, so leg B shows no popup at all.
- **What it should do:** show the popup of the leg that is pointed at or tapped last.
- **Where:** `services/MapPopup.ts › MapPopup.show`
- **Proven by:** `test/map/map-services.test.ts › map popup position [BUG] FE-913 the popup shows the pin that is tapped last, also when two pins have the same position` (touch; the mouse case depends on the 60 and 185 ms timers and is not tested)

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

