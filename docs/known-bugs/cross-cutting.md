# Known bugs: cross-cutting

Rules: `docs/known-bugs/README.md`.

## Lists

### FE-110 The location and event lists sort without a unique tie-breaker
- **Severity:** low
- **Class:** DATA
- **Module:** map, events
- **Pattern:** `order-without-tiebreaker`
- **What the code does:** the location list sends `orderBy [{ title_<lang>: "asc" }]` and the event list `orderBy [{ firstEventDate: "asc" }, { title_<lang>: "asc" }]`. Two items with the same sort values come back in no defined order, so the pages of a list (20 locations, 50 events) can skip or repeat such an item.
- **What it should do:** end every list request's `orderBy` with the unique `id`, so paging is stable.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`, `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:**
  - `test/map/order-tiebreak.test.tsx › list requests order by a unique tie-breaker [BUG] FE-110 the location list sorts by title and id, so paging never skips or repeats a location`
  - `test/map/order-tiebreak.test.tsx › list requests order by a unique tie-breaker [BUG] FE-110 the event list sorts by date, title and id, so paging never skips or repeats an event`

## Map

### FE-906 After a filter the map does not fit the filtered points
- **Severity:** medium
- **Class:** MAP
- **Module:** map, embed
- **What the code does:** `fitToBounds` asks the map for a camera that fits the bounds (with padding and the minimum zoom), copies the options into it, and then eases to `options` instead of the computed camera. The computed zoom and centre are thrown away, so the view does not change to the filtered points; some of them lie off the screen or under the drawer. The padding (`getBoundsPadding()`) passed to `easeTo` stays on the map, and the map library's `maxBounds` check ignores it: on a phone (padding 80, 40, 80 and 100) the map can be dragged 20 px past its western limit and 10 px past its southern limit, while the eastern and northern edges stop short of theirs. The embedded map (`components/modules/locationsEmbed.tsx`, `fitToCurrentViewBounds`) and the embedded tour (`components/modules/tourEmbed.tsx`, `MapTour.fitToBounds`) end in the same function and show only part of the filtered places or stops; inside the 300 px frame of an embed code most of a tour's stops or a filter's places lie outside the frame, and a code for one chosen place shows an empty map.
- **What it should do:** ease to the computed camera, so every filtered point is visible clear of the drawer, the controls and the edges, and leave no padding on the map that lets it leave its bounds.
- **Where:** `services/CultureMap.ts › CultureMap.fitToBounds`
- **Proven by:**
  - `test/browser/map/filters.spec.ts › map after a filter [BUG] FE-906 M8-1 after a filter the map shows every filtered point, clear of the drawer, the controls and the edges`
  - `test/browser/map/gestures.spec.ts › limits [BUG] FE-906 M6-8 zoomed out, the map cannot be dragged out of its limits in any direction`
  - `test/browser/embed/embedded-map.spec.ts › embedded map page [BUG] FE-906 the embedded map shows every filtered place`
  - `test/browser/embed/embedded-map.spec.ts › embedded map page [BUG] FE-906 the embedded tour shows every stop`
  - `test/browser/embed/embed-code.spec.ts › embed code in another page: the whole choice is in the frame [BUG] FE-906 the embedded tour in the 300 px frame shows every stop`
  - `test/browser/embed/embed-code.spec.ts › embed code in another page: the whole choice is in the frame [BUG] FE-906 the embedded map with a filter in the 300 px frame shows every filtered place`
  - `test/browser/embed/embed-code.spec.ts › embed code in another page: the whole choice is in the frame [BUG] FE-906 the embedded map of one chosen place in the 300 px frame shows that place`

## Form fields

### FE-2902 The name of a day button in the date picker has no month
- **Severity:** medium
- **Class:** A11Y
- **Module:** events, suggestions
- **What the code does:** the day button's name is built from `dayAndMonth`, which `CalendarMonth` formats with `{ day, year }`. The result is "Tag auswählen 2030 (Tag: 30)" / "Select day 2030 (day: 30)": the month is missing, and the text is the formatter's year-and-day pattern.
- **What it should do:** name the day and the month (for 30 March 2030 "… 30. März" / "… March 30"), as the key and the variable say.
- **Where:** `components/forms/CalendarMonth.tsx › useCalendarRootProps`
- **Proven by:**
  - `test/app-shell/i18n-texts.test.tsx › the day buttons of the date picker: the month [BUG] FE-2902 the day button's name names the day and the month (de)`
  - `test/app-shell/i18n-texts.test.tsx › the day buttons of the date picker: the month [BUG] FE-2902 the day button's name names the day and the month (en)`

## Meta descriptions

### FE-3501 A meta description built from several paragraphs keeps its markers
- **Severity:** medium
- **Class:** SEO
- **Module:** events, locations, map, tours, pages, homepage, suggestions, embed
- **What the code does:** `htmlToText` writes the marker `PPPPPP` before every `</p>` and `BBBRRR` before every `<br>`, and then replaces each marker with `replace(/…/, …)` without the `g` flag, so only the first one of each kind becomes a line break. A description of two or more paragraphs, or of a text with two or more line breaks, comes out with the literal `PPPPPP` or `BBBRRR` in it ("Eins\n\nZweiPPPPPPDreiPPPPPP"). Every page whose meta description is taken from its text (no meta text of its own, or a meta text with markup) passes through it, so search results and link previews show the marker.
- **What it should do:** turn every paragraph end into a blank line and every line break into a line break, and leave no marker in the text.
- **Where:** `utils/htmlHelpers.ts › htmlToText` (used through `getMetaDescriptionContent` by the pages of every module listed)
- **Proven by:**
  - `test/app-shell/html-helpers.test.ts › htmlToText [BUG] FE-3501 turns every paragraph end and every line break into a line break, not only the first`
  - `test/app-shell/html-helpers.test.ts › getMetaDescriptionContent [BUG] FE-3501 builds the description of a text with several paragraphs without leftover markers`

## Card and teaser text

### FE-3601 Plain text from HTML runs paragraphs and lines together
- **Severity:** medium
- **Class:** DATA
- **Module:** events, locations, tours, homepage
- **What the code does:** `htmlToString` takes the text of the HTML as it is. The end of a paragraph, a heading, a list item or a `<br>` leaves no space, so "<p>Lorem ipsums sit amed.</p><p>Dolor emus temus.</p>" becomes "Lorem ipsums sit amed.Dolor emus temus.". `htmlToTrimmedString` passes it on, so the description line of every event, venue, tour and tour stop card and the teaser of a tour show words glued together.
- **What it should do:** put one space at each paragraph end, heading end, list item end and line break, and collapse the whitespace ("Lorem ipsums sit amed. Dolor emus temus."), in the browser and on the server alike.
- **Where:** `utils/htmlHelpers.ts › htmlToString`, `utils/htmlHelpers.ts › htmlToTrimmedString` (used by `components/ui/CardEvent.tsx`, `CardLocation.tsx`, `CardTour.tsx`, `CardTourStop.tsx` and the teaser in `components/modules/tour.tsx`)
- **Proven by:**
  - `test/app-shell/html-helpers.test.ts › htmlToString, browser branch [BUG] FE-3601 puts one space at every paragraph end and line break`
  - `test/app-shell/html-helpers.test.ts › htmlToTrimmedString, browser branch [BUG] FE-3601 keeps a space between the paragraphs of the cut text`
  - `test/app-shell/html-helpers-server.test.ts › htmlToString, server branch [BUG] FE-3601 puts one space at every paragraph end and line break`
  - `test/app-shell/html-helpers-server.test.ts › htmlToTrimmedString, server branch [BUG] FE-3601 keeps a space between the paragraphs of the cut text`
  - `test/app-shell/card-description.test.tsx › card description of an HTML description [BUG] FE-3601 the event card keeps a space where one paragraph ends and the next block begins`

### FE-3602 The server and the browser decode entities differently in plain text from HTML
- **Severity:** low
- **Class:** DATA
- **Module:** events, locations, tours, homepage
- **What the code does:** in the browser `htmlToString` reads the text of a DOM element, which decodes entities ("Tom &amp; Jerry" becomes "Tom & Jerry"). On the server it strips the tags with a regular expression and keeps the entities raw ("Tom &amp; Jerry"). Cards are rendered on the server and hydrated, so the server text and the hydrated text differ, and the page shows "&amp;" in the server-rendered HTML.
- **What it should do:** decode the entities (`&amp;`, `&nbsp;` and the others) the same way on both branches, so the server-rendered text equals the hydrated text.
- **Where:** `utils/htmlHelpers.ts › htmlToString` (server branch)
- **Proven by:**
  - `test/app-shell/html-helpers-server.test.ts › htmlToString, server branch [BUG] FE-3602 decodes entities the way the browser does`

### FE-3603 A text with a line break is not cut at the limit
- **Severity:** low
- **Class:** DATA
- **Module:** events, locations, tours, homepage
- **What the code does:** `htmlToTrimmedString` cuts with the regular expression `^(.{N}[^\s]*).*` without the `s` flag, so `.` does not match a line break. A text with a line break before the limit does not match, and the whole text comes back uncut; a card then shows far more than 200 characters.
- **What it should do:** cut the text at the limit (and at the end of the word it stands in), whatever line breaks the text holds.
- **Where:** `utils/htmlHelpers.ts › htmlToTrimmedString`
- **Proven by:**
  - `test/app-shell/html-helpers.test.ts › htmlToTrimmedString, browser branch [BUG] FE-3603 cuts a text with a line break before the limit at the limit`
  - `test/app-shell/html-helpers-server.test.ts › htmlToTrimmedString, server branch [BUG] FE-3603 cuts a text with a line break before the limit at the limit`
