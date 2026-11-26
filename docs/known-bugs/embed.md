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

### FE-1204 Only the first click on a place of an embedded map opens a new tab
- **Severity:** low
- **Class:** ROUTING
- **Module:** embed
- **What the code does:** an embedded map opens a place or tour stop with `window.open(address, "_ blank")`. The name has a space, so it is the name of a window, not the keyword `_blank`. The first click opens a tab with that name; every later click loads its address into the same tab and the visitor's earlier place is gone.
- **What it should do:** open every click in a new tab (`"_blank"`).
- **Where:** `services/CultureMap.ts › CultureMap.onMapPointNavigate`
- **Proven by:** `test/browser/embed/embedded-map.spec.ts › embedded map page [BUG] FE-1204 every click on a place opens a tab of its own`

### FE-1206 An empty id list of the embedded map sends an id filter that is no list
- **Severity:** low
- **Class:** DATA
- **Module:** embed
- **What the code does:** for `ids=` (what the embed creator sends before a choice) the embedded map asks the API with `where: { id: { in: 0 } }`, a number where a list belongs. The API takes `where` as free JSON, so the wrong type is never checked and the answer depends on how the database layer coerces it.
- **What it should do:** show no places without asking, or ask with `in: []`.
- **Where:** `components/modules/locationsEmbed.tsx › ModuleComponentLocationsEmbed`
- **Proven by:** `test/embed/embedded-map.test.tsx › embedded map: the filter segment [BUG] FE-1206 an empty ids list asks the API for no location: no request, or an id list that is empty`

## Embed creators

### FE-1203 The location search of the select creator asks the API for every keystroke
- **Severity:** low
- **Class:** DATA
- **Module:** embed
- **Pattern:** `debounce-recreated-per-call`
- **What the code does:** `FieldAutocomplete` makes a new debounced function on every render and calls the one of the current render for each input change, so the debounce never joins two keystrokes. `lastSearch`, read from the same render, is still empty for each of them. Typing "Location" sends six requests (from three characters on), each after its own 350 ms.
- **What it should do:** one request for the word typed, after the pause.
- **Where:** `components/forms/FieldAutocomplete.tsx › FieldAutocomplete`
- **Proven by:** `test/embed/location-search.test.tsx › embed creator: select, the location search [BUG] FE-1203 asks the API once for the word typed, not once per keystroke`

### FE-1501 The result list of the select creator's search box is not lined up with its input
- **Severity:** low
- **Class:** FORM-UI
- **Module:** embed
- **What the code does:** the list of results opens in a box that is not placed under the input: on a desktop window its left edge lies left of the input's (at the window's edge), and it sits lower than the library's gap. `FieldAutocomplete` hands the box only the `popperRef` of Chakra's `usePopper`, not the props of `getPopperProps` (its `position` and style), so the library's placement (`matchWidth`, offset) very likely does not take effect on the box; the cause is read from the code, not yet proven by changing it.
- **What it should do:** show the list as a dropdown directly under the input: same left edge, at least as wide, top right below the input's bottom (the library's gap of 8 px).
- **Where:** `components/forms/FieldAutocomplete.tsx › FieldAutocomplete`
- **Proven by:** `test/browser/embed/combobox-align.spec.ts › select creator: the result list of the search box [BUG] FE-1501 the result list lines up with the search input: same left edge, not narrower, right under it`

### FE-1601 The search field of the select creator has no accessible name
- **Severity:** medium
- **Class:** A11Y
- **Module:** embed
- **What the code does:** `FieldAutocomplete` draws a visually hidden label for the field, but the label's `for` points at the form control's id while the combobox gives the input its own id, and the input's `aria-labelledby` points at a label element the combobox never renders. The input and the list have no accessible name, so a screen reader announces an unnamed text field.
- **What it should do:** give the search input the accessible name of its label ("Ortsname" / "location name").
- **Where:** `components/forms/FieldAutocomplete.tsx › FieldAutocomplete`
- **Proven by:** `test/embed/place-search-keys.test.tsx › embed creator: select, the place search with the keyboard [BUG] FE-1601 the search field has an accessible name`

## Backend errors

### FE-1310 A GraphQL error on an embed page gives a page without settings
- **Severity:** medium
- **Class:** DATA
- **Module:** embed
- **Pattern:** `settings-error-ignored`
- **What the code does:** when the API answers with a GraphQL `errors` array and no data, `getStaticProps` returns the props with `frontendSettings: undefined` and a revalidate time, and nothing throws. The page then renders without settings (the settings provider hands `null` on; what a page without settings does is FE-402), and the server keeps that page for the revalidate time. Routes: the four embed pages.
- **What it should do:** throw when the answer has no settings, so that Next.js answers 500 and shows the 500 page.
- **Where:** `pages/embed/create/search.tsx › getStaticProps`, `pages/embed/create/select.tsx › getStaticProps`, `pages/embed/search/index.tsx › getStaticProps`, `pages/embed/search/[filter].tsx › getStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: pages that need only the settings answer 500, not a page without settings [BUG] FE-1310 a GraphQL error while an embed page renders answers 500, not a page without settings`
