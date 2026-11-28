# Known bugs: cross-cutting

Rules: `docs/known-bugs/README.md`.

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
