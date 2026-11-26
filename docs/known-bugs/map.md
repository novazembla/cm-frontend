# Known bugs: map

Rules: `docs/known-bugs/README.md`.

## Location filter

### FE-501 A keyword with `&` (or `+`, `%`, `#`) does not survive the address bar
- **Severity:** medium
- **Class:** ROUTING
- **Module:** map
- **Pattern:** `search-term-in-url`
- **What the code does:** the filter writes the keyword raw into the address (`/karte/s=a&b`); only the hidden route `url` is URI-encoded. Reloading or sharing that address hands the page the segment `s=a&b`, which reads as keyword `a` plus a stray parameter `b`. A single encoding would not help either: Next.js decodes the path segment before the page sees it.
- **What it should do:** the address of a filter reads back as the same filter, whatever the keyword contains.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`
- **Proven by:** `test/map/locations-filter.test.tsx › location filter: the URL follows the filter [BUG] FE-501 a keyword with & survives the trip through the address bar`
- **Also:** FE-504, FE-510

### FE-502 The location filter sends the keyword untrimmed
- **Severity:** low
- **Class:** DATA
- **Module:** map
- **Pattern:** `keyword-untrimmed`
- **What the code does:** the length check uses the trimmed keyword, the address bar shows it trimmed, but the `fullText` clause carries the raw input: `" kunst "` is searched with its blanks.
- **What it should do:** send the trimmed keyword, the one the address bar shows.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`
- **Proven by:** `test/map/locations-filter.test.tsx › location filter: keyword [BUG] FE-502 the keyword is sent trimmed, as the address bar shows it`
- **Also:** FE-505

### FE-503 A link with `and=1` opens the wrong filter panel
- **Severity:** low
- **Class:** A11Y
- **Module:** map
- **Pattern:** `accordion-index-fixed`
- **What the code does:** the panels to open are chosen by fixed numbers (keyword 0, institution 1, audience 2, organisation 3, accessibility 4). `and=1` and `cluster=0` add 4, which is the accessibility panel; "Other settings" is 5. Panels without terms are not rendered, so the numbers also shift.
- **What it should do:** open the panel that holds the field the link filters (here "Other settings").
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`
- **Proven by:** `test/map/locations-filter.test.tsx › location filter: accordion [BUG] FE-503 a link with 'and=1' opens the panel with the 'and' switch, not the accessibility panel`
- **Also:** FE-506

### FE-2903 The result count of an empty location list uses the singular form
- **Severity:** low
- **Class:** I18N
- **Module:** map
- **Pattern:** `count-zero-singular`
- **What the code does:** the count text takes the `_one` key and switches to `_other` only when the count is above 1. With no result the location list reads "0 Ort gefunden" and "0 location found".
- **What it should do:** use the plural form for 0: "0 Orte gefunden", "0 locations found".
- **Where:** `components/modules/locations.tsx`
- **Proven by:**
  - `test/app-shell/i18n-texts.test.tsx › the result count of the lists de [BUG] FE-2903 the location list with no result shows the plural form`
  - `test/app-shell/i18n-texts.test.tsx › the result count of the lists en [BUG] FE-2903 the location list with no result shows the plural form`
- **Also:** FE-1002

## Quick search

### FE-509 Quick search is delayed, not debounced
- **Severity:** low
- **Class:** DATA
- **Module:** map
- **Pattern:** `debounce-recreated-per-call`
- **What the code does:** every keystroke creates its own timer (`debounce(...)()` is called anew each time), and the callback reads the input's value when it fires. While the visitor keeps typing with pauses under 500 ms, a search goes out for every timer that fires with a new value: `abc`, `abcd`, `abcde` typed 300 ms apart send `abcd` and `abcde`.
- **What it should do:** send one search, 500 ms after the last keystroke.
- **Where:** `components/app/QuickSearchForm.tsx › QuickSearchForm`
- **Proven by:** `test/map/quick-search.test.tsx › quick search: when it asks the API [BUG] FE-509 typing with pauses shorter than the delay sends one search, for the final text`

### FE-510 The quick search buttons build the search address from the raw keyword
- **Severity:** medium
- **Class:** ROUTING
- **Module:** map
- **Pattern:** `search-term-in-url`
- **What the code does:** "Show results in location/event search" pushes `/karte/s=<keyword>` (and the `/en/map`, `/veranstaltungen`, `/en/events` variants) without encoding. A keyword like `a&b` reaches the page as `a`.
- **What it should do:** the target page receives the keyword as typed.
- **Where:** `components/app/QuickSearchForm.tsx › QuickSearchForm`
- **Proven by:** `test/map/quick-search.test.tsx › quick search: result and the pages it opens [BUG] FE-510 a keyword with & reaches the map page intact`
- **Also:** FE-501

### FE-511 Quick search looks for a keyword of blanks
- **Severity:** low
- **Class:** DATA
- **Module:** map
- **Pattern:** `keyword-untrimmed`
- **What the code does:** the length check counts blanks: three spaces start a search (the form schema's `min(3)` does not trim either).
- **What it should do:** ignore a keyword that is empty after trimming, as the location and event filters do.
- **Where:** `components/app/QuickSearchForm.tsx › QuickSearchForm`
- **Proven by:** `test/map/quick-search.test.tsx › quick search: when it asks the API [BUG] FE-511 a keyword of blanks is not searched`

## Map views and popups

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

### FE-908 After a language switch the map still speaks the first language
- **Severity:** medium
- **Class:** I18N, MAP
- **Module:** map
- **What the code does:** the provider builds the map once, in a module variable, with the translation helper of the first page. A client-side switch from `/karte` to `/en/map` keeps that instance: popups show the German title, and the links they build point to German addresses.
- **What it should do:** use the language of the current page for popup titles, texts and links.
- **Where:** `provider/MapContextProvider.tsx › MapContextProvider`
- **Proven by:** `test/browser/map/markers.spec.ts › pins with a mouse [BUG] FE-908 M9-1 after the language switch the popup shows the English title and leads to the English page`

### FE-909 Opening a filtered address leaves the map drawing every location
- **Severity:** medium
- **Class:** MAP, DATA
- **Module:** map
- **What the code does:** the filter's address effect runs again each time its inputs change (the stored query, and `isInitialLoad` once the list answer is in) and calls `setView` on every run. While the map is not ready, `setView` queues a job that loads the data of all locations. When the answer with the filter's ids comes before the list answer and before the map is ready, the filtered data is queued first and the `setView` job of the later run is queued after it. The jobs run in that order, so the map ends with all locations (57 in the recorded world) while the list counts the filtered ones (9).
- **What it should do:** the map draws exactly the locations the list counts, whatever the order in which the page, the filter and the map finish loading.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`, `services/CultureMap.ts › CultureMap.setView`
- **Proven by:** `test/map/filter-map-order.test.tsx › location filter: the map and the list [BUG] FE-909 the filtered places are the last thing the map is asked to show, when the ids answer comes before the list answer`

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

## Location filter, reset

### FE-905 "Reset all filters" does not disable itself after the reset
- **Severity:** low
- **Class:** MAP, A11Y
- **Module:** map
- **What the code does:** the filter marks itself as filtered when the `where` list holds more than one clause or a term; the clause that hides reduced-visibility locations is always there, so after a reset (one clause left) the flag is never cleared and the button stays enabled.
- **What it should do:** disable the button when no filter is set.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`
- **Proven by:** `test/map/reset-button.test.tsx › location filter: reset button [BUG] FE-905 'reset all filters' disables itself once the filter is cleared`

## Backend errors

### FE-1308 A GraphQL error on a map page gives a page without settings
- **Severity:** medium
- **Class:** DATA
- **Module:** map
- **Pattern:** `settings-error-ignored`
- **What the code does:** when the API answers with a GraphQL `errors` array and no data, `getStaticProps` returns the props with `frontendSettings: undefined` and a revalidate time, and nothing throws. The page then renders without settings (the settings provider hands `null` on; what a page without settings does is FE-402), and the server keeps that page for the revalidate time. Routes: the four map pages.
- **What it should do:** throw when the answer has no settings, so that Next.js answers 500 and shows the 500 page.
- **Where:** `pages/karte/index.tsx › getStaticProps`, `pages/karte/[filter].tsx › getStaticProps`, `pages/map/index.tsx › getStaticProps`, `pages/map/[filter].tsx › getStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: pages that need only the settings answer 500, not a page without settings [BUG] FE-1308 a GraphQL error while a map page renders answers 500, not a page without settings`

### FE-1312 A GraphQL error on the location list shows no error message
- **Severity:** medium
- **Class:** DATA
- **Module:** map
- **Pattern:** `graphql-errors-ignored`
- **What the code does:** when the API answers the list request with a GraphQL `errors` answer, the page shows the loading dots and an empty result, and never the error message (the client's default error policy for `useQuery` is `ignore`). An HTTP error or an unreachable API do show the message.
- **What it should do:** show the error message and no result line.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`
- **Proven by:** `test/map/list-errors.test.tsx › location list: a failing list request shows the error message [BUG] FE-1312 a GraphQL errors answer to the location list shows the error message, not the loading dots and an empty result`

### FE-1313 A failing request for the filter's location ids shows no error message
- **Severity:** medium
- **Class:** DATA, MAP
- **Module:** map
- **What the code does:** with a filter, the page asks for the ids of the matching locations to filter the map. The page reads the error of that request but never shows it: no message appears, and the map keeps showing every location, so map and list are out of step. This holds for an HTTP error, an unreachable API and a GraphQL `errors` answer (the last one is dropped by the client's default error policy).
- **What it should do:** show the error message when the request fails, in every one of the three ways.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`
- **Proven by:**
  - `test/map/list-errors.test.tsx › map filter: a failing result request (the ids the map shows) shows the error message [BUG] FE-1313 a GraphQL errors answer to the filter's location ids shows the error message`
  - `test/map/list-errors.test.tsx › map filter: a failing result request (the ids the map shows) shows the error message [BUG] FE-1313 de: an HTTP 500 while the filter's location ids load shows the error message`
  - `test/map/list-errors.test.tsx › map filter: a failing result request (the ids the map shows) shows the error message [BUG] FE-1313 en: an unreachable API while the filter's location ids load shows the error message`

### FE-1314 A GraphQL error on the quick search shows no error message
- **Severity:** medium
- **Class:** DATA
- **Module:** map
- **Pattern:** `graphql-errors-ignored`
- **What the code does:** when the API answers the search with a GraphQL `errors` answer, the form shows an empty result and no message (the client's default error policy for the lazy query is `ignore`). An HTTP error or an unreachable API show the message.
- **What it should do:** show the error message.
- **Where:** `components/app/QuickSearchForm.tsx › QuickSearchForm`
- **Proven by:** `test/map/list-errors.test.tsx › quick search: a failing search request shows the error message [BUG] FE-1314 a GraphQL errors answer to the search shows the error message, not an empty result`

## Map without WebGL

### FE-2910 A browser without WebGL turns every map page into the framework's error page
- **Severity:** medium
- **Class:** MAP
- **Module:** map
- **What the code does:** the map is created when the page mounts, and `new maplibregl.Map` throws "Failed to initialize WebGL" when the browser gives no WebGL context. Nothing catches it, so the whole page is replaced by the framework's "Application error: a client-side exception has occurred" page: no header, no list, no content. This holds for the map page, the tour pages and the embedded map, in both languages.
- **What it should do:** the page works without the map: header, lists and detail content stay, and the map area stays empty or holds a short notice. The map's failure must not reach the page.
- **Where:** `components/app/Map.tsx › Map`, `services/CultureMap.ts › CultureMap.init`
- **Proven by:**
  - `test/browser/map/no-webgl.spec.ts › without WebGL [BUG] FE-2910 NW-2 /karte without WebGL still shows the page (header and content), not the framework's error page`
  - `test/browser/map/no-webgl.spec.ts › without WebGL [BUG] FE-2910 NW-2 /en/map without WebGL still shows the page (header and content), not the framework's error page`
  - `test/browser/map/no-webgl.spec.ts › without WebGL [BUG] FE-2910 NW-2 /tour/tour-complete-de without WebGL still shows the page (header and content), not the framework's error page`
