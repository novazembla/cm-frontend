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
