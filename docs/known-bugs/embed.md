# Known bugs: embed

Rules: `docs/known-bugs/README.md`.

## Embedded map

### FE-1204 Only the first click on a place of an embedded map opens a new tab
- **Severity:** low
- **Class:** ROUTING
- **Module:** embed
- **What the code does:** an embedded map opens a place or tour stop with `window.open(address, "_ blank")`. The name has a space, so it is the name of a window, not the keyword `_blank`. The first click opens a tab with that name; every later click loads its address into the same tab and the visitor's earlier place is gone.
- **What it should do:** open every click in a new tab (`"_blank"`).
- **Where:** `services/CultureMap.ts › CultureMap.onMapPointNavigate`
- **Proven by:** `test/browser/embed/embedded-map.spec.ts › embedded map page [BUG] FE-1204 every click on a place opens a tab of its own`

## Place search

### FE-2001 The place search announces its result count in English on German pages
- **Severity:** low
- **Class:** A11Y
- **Module:** embed
- **What the code does:** the combobox of the place search announces the number of results in a polite live region with the texts of its library ("2 results", "No results", "Loading results"). The texts are not translated, so a screen reader on a German page speaks English.
- **What it should do:** announce the result count in the language of the page, with texts from the locale files.
- **Where:** `components/forms/FieldAutocomplete.tsx › FieldAutocomplete`
- **Proven by:** `test/browser/embed/combobox-align.spec.ts › select creator: the result list of the search box [BUG] FE-2001 the result count announced to screen readers is in the language of the page`
