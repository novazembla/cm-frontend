# Known bugs: cross-cutting

Rules: `docs/known-bugs/README.md`.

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
- **Fix attempts:** round `bugs-1` made one attempt and reverted it under that round's per-fix fallback. Tried: `easeTo` with the computed camera instead of `options` (the padding is already removed from it). **Why it was reverted:** the first view of the map moved as well, because `fitToBounds` also sets the default view and raises the zoom to a floor of 13 unless the caller passes `minZoom` (only `MapTour` does). M5-1 (`test/browser/map/markers.spec.ts`, a cluster click) then found no cluster, and M8-1 still failed at tablet-landscape. **To pick it up:** separate the first view from the fit after a filter, decide the zoom floor per caller (the 300 px embed frame needs a lower one), and expect changed screenshots for the map, the tours and the embeds (owner approval). FE-912 sits in the same cluster path, so run the two together.


## API HTML

### FE-5501 Rich text from the API is drawn as HTML without any cleaning
- **Severity:** high
- **Class:** DATA
- **Module:** app-shell, homepage, map, locations, events, tours, pages, suggestions
- **Pattern:** `api-html-unsanitised`
- **What the code does:** `MultiLangHtml` hands the text of a multi-language field to the page as HTML, as it is. A `<script>`, an `<iframe>`, an `<object>`, an `<embed>`, an event-handler attribute (`<img onerror=…>`) or a link with a `javascript:`, `data:` or `vbscript:` address in the text reaches the visitor's browser. Every description, introduction, content page, accessibility text and quick-search hint goes through it (event, location, tour, tour stop, tour introduction, content page, accessibility information, quick search, the home page, and the two suggestion pages). The click handler of the component only decides how a link opens; it checks no address.
- **What it should do:** clean the HTML before it is drawn, on the server and in the browser: no script, no event-handler attributes, no frames or objects, links only for http, https, mailto and tel (any other link loses its address); paragraphs, line breaks, bold, italics, lists, headings and safe links stay (rule "HTML from the API is made safe before it is drawn", `docs/rules/site.md`).
- **Where:** `components/ui/MultiLangHtml.tsx › MultiLangHtml`
- **Proven by:** `test/app-shell/api-html-safety.test.tsx › MultiLangHtml draws API HTML [BUG] FE-5501 rich text from the API is drawn without script, handlers, frames, objects and unsafe link addresses`
- **Security:** SEC-5501 – high – stored cross-site scripting: whoever can write a description or a content page (editors in the admin app; a visitor too, if the API stores a suggestion's text as sent and an editor publishes it) runs script in the browser of every visitor who opens that page, and can read what the page can read, change the page, or send the visitor elsewhere. Suggestion forms send their description through `convertToHtml`, which wraps the text in `<p>` and escapes nothing. Whether the API cleans or escapes it is not visible from this repo.
  - **Fix:** the in-house sanitiser (`utils/sanitizeHtml.ts`, no new dependency) behind `SafeHtml` and `SafeHtmlMultiLang` (which replaces `MultiLangHtml`), used by every place named in the pattern row; the API text is cleaned first, then the site's own escaped markup (FE-5503's list, the missing-translation notice) is added.
- **Planned:** backlog `planning/backlog/api-values-safe.md`.
