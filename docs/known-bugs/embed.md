# Known bugs: embed

Rules: `docs/known-bugs/README.md`.

## Embedded map

### FE-701 The embedded map pages are never renewed
- **Severity:** medium
- **Class:** DATA
- **Module:** embed
- **Pattern:** `revalidate-in-props`
- **What the code does:** `getStaticProps` of both embedded map routes puts `revalidate: 300` inside `props`, not next to it. Next.js reads it from the result, so the pages are generated once and never renewed: changed settings (terms, taxonomies, the centre) reach an embedded map only with the next deployment.
- **What it should do:** return `revalidate: 300` beside `props`, as the embed creators do.
- **Where:** `pages/embed/search/[filter].tsx › getStaticProps`, `pages/embed/search/index.tsx › getStaticProps`
- **Proven by:** `test/embed/static-props.test.ts › embedded map route embed/search/[filter] [BUG] FE-701 asks Next.js to renew the page every 5 minutes`; the twin: `test/embed/static-props.test.ts › embedded map route embed/search [BUG] FE-701 asks Next.js to renew the page every 5 minutes`

### FE-717 The embedded map ignores the accessibility filter
- **Severity:** medium
- **Class:** DATA
- **Module:** embed
- **What the code does:** the search's embed code carries every filter of the map filter, among them `tacc` (accessibility). The embedded map reads only `toi`, `too`, `ta`, `s`, `ids` and `and`, so an embedded search that filters by accessibility shows every location.
- **What it should do:** apply `tacc` like the other term filters.
- **Where:** `components/modules/locationsEmbed.tsx › ModuleComponentLocationsEmbed`
- **Proven by:** `test/embed/embedded-map.test.tsx › embedded map: the filter segment [BUG] FE-717 the accessibility filter of the search is applied (tacc)`

## Embed creators

### FE-1202 The embed code made on an English creator page points at the German embed page
- **Severity:** medium
- **Class:** I18N, ROUTING
- **Module:** embed
- **Pattern:** `embed-src-without-locale`
- **What the code does:** the three creators build the address of the code and of the preview as `<site>/embed/search/…` or `<site>/embed/tour/…`, with no `/en`, whatever the page's language. An embed made on `/en/embed/create/search`, `/select` or `/tour` shows the German page (German logo, German popups, German addresses of the places).
- **What it should do:** an embed made in English stays English: `<site>/en/embed/…` (owner decision Q51).
- **Where:** `components/modules/locationEmbedCodeSearch.tsx › LocationEmbedCodeSearch`; `components/modules/locationEmbedCodeSelect.tsx › ModuleComponentLocationEmbedCode`; `components/modules/toursEmbedCode.tsx › ModuleComponentToursEmbedCode`
- **Proven by:** `test/embed/embed-code-english.test.tsx › embed code made on an English creator page [BUG] FE-1202 the search creator's code points at the English embed page` (and `the select creator's code …`, `the tour creator's code …`)

### FE-1203 The location search of the select creator asks the API for every keystroke
- **Severity:** low
- **Class:** DATA
- **Module:** embed
- **What the code does:** `FieldAutocomplete` makes a new debounced function on every render and calls the one of the current render for each input change, so the debounce never joins two keystrokes. `lastSearch`, read from the same render, is still empty for each of them. Typing "Location" sends six requests (from three characters on), each after its own 350 ms.
- **What it should do:** one request for the word typed, after the pause.
- **Where:** `components/forms/FieldAutocomplete.tsx › FieldAutocomplete`
- **Proven by:** `test/embed/location-search.test.tsx › embed creator: select, the location search [BUG] FE-1203 asks the API once for the word typed, not once per keystroke`

## Embedded map (new tab)

### FE-1205 An English embedded map opens places and tour stops at the German-route address
- **Severity:** medium
- **Class:** I18N, ROUTING
- **Module:** embed
- **What the code does:** in an embed, `onMapPointNavigate` opens `<site><slug>` in a new tab. The slug carries the route name of the language (`/location/…`, `/tour/…`) but not the locale prefix, so an English embed opens `<site>/location/<slug>`, an address without the locale prefix, which is not the English page.
- **What it should do:** open `<site>/en/location/<slug>` and `<site>/en/tour/<slug>/<n>` from an English embed (owner decision Q51).
- **Where:** `services/CultureMap.ts › CultureMap.onMapPointNavigate`
- **Proven by:** `test/embed/map-point-navigate.test.ts › CultureMap.onMapPointNavigate [BUG] FE-1205 in an English embed a place opens at its English address, with /en` (and `… a tour stop opens …`)
