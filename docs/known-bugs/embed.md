# Known bugs: embed

Rules: `docs/known-bugs/README.md`.

## Embedded map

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

## Place search

### FE-2001 The place search announces its result count in English on German pages
- **Severity:** low
- **Class:** A11Y
- **Module:** embed
- **What the code does:** the combobox of the place search announces the number of results in a polite live region with the texts of its library ("2 results", "No results", "Loading results"). The texts are not translated, so a screen reader on a German page speaks English.
- **What it should do:** announce the result count in the language of the page, with texts from the locale files.
- **Where:** `components/forms/FieldAutocomplete.tsx › FieldAutocomplete`
- **Proven by:** `test/browser/embed/combobox-align.spec.ts › select creator: the result list of the search box [BUG] FE-2001 the result count announced to screen readers is in the language of the page`
