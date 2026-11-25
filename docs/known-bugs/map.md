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

## Quick search

### FE-509 Quick search is delayed, not debounced
- **Severity:** low
- **Class:** DATA
- **Module:** map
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

## Location filter, reset

### FE-905 "Reset all filters" does not disable itself after the reset
- **Severity:** low
- **Class:** MAP, A11Y
- **Module:** map
- **What the code does:** the filter marks itself as filtered when the `where` list holds more than one clause or a term; the clause that hides reduced-visibility locations is always there, so after a reset (one clause left) the flag is never cleared and the button stays enabled.
- **What it should do:** disable the button when no filter is set.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`
- **Proven by:** `test/map/reset-button.test.tsx › location filter: reset button [BUG] FE-905 'reset all filters' disables itself once the filter is cleared`

## Location cards

### FE-807 A location without a slug in the page's language gets a card that links to `/ort//`
- **Severity:** low
- **Class:** ROUTING, DATA
- **Module:** map
- **What the code does:** `CardLocation` builds the link as `<base>/<ort|location>/<slug of the page language>/`. A location that exists only in the other language has an empty slug in this one (the seed has an English-only location in the German list), so the card links to `/ort//`. `next/router` logs "Invalid href '/ort//'" for it, and the link leads to no page.
- **What it should do:** not build an address from an empty slug: leave the location out of the list of this language, or link to its page in the language that has one.
- **Where:** `components/ui/CardLocation.tsx › CardLocation`
- **Proven by:** `test/browser/render/shell.spec.ts › render check: console errors of the map page [BUG] FE-807 /karte: no card links to a location address without a slug`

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
- **Proven by:** `test/map/list-errors.test.tsx › map filter: a failing result request (the ids the map shows) shows the error message [BUG] FE-1313 a GraphQL errors answer to the filter's location ids shows the error message`

### FE-1314 A GraphQL error on the quick search shows no error message
- **Severity:** medium
- **Class:** DATA
- **Module:** map
- **Pattern:** `graphql-errors-ignored`
- **What the code does:** when the API answers the search with a GraphQL `errors` answer, the form shows an empty result and no message (the client's default error policy for the lazy query is `ignore`). An HTTP error or an unreachable API show the message.
- **What it should do:** show the error message.
- **Where:** `components/app/QuickSearchForm.tsx › QuickSearchForm`
- **Proven by:** `test/map/list-errors.test.tsx › quick search: a failing search request shows the error message [BUG] FE-1314 a GraphQL errors answer to the search shows the error message, not an empty result`
