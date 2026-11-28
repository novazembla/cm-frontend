# Known bugs: content pages

Rules: `docs/known-bugs/README.md`.


## API HTML

### FE-5503 The list of institution types on a content page is HTML built from the settings without escaping
- **Severity:** high
- **Class:** DATA
- **Module:** pages
- **Pattern:** `api-html-unsanitised`
- **What the code does:** a content page that holds `[list-type-of-institutions]` gets, in its place, an HTML string the page builds from the terms of the institution-type taxonomy in the settings: each term's `color` goes into a `style="… background: <color>; …"` attribute and each term's name goes in as markup, neither escaped. `MultiLangHtml` inserts the string after it has read the page's own text, so a colour such as `red" onmouseover="…"` leaves the attribute and adds a handler, and a name with markup (`<img onerror=…>`) becomes an element.
- **What it should do:** draw the term names as text and only valid colours as colours, and clean the page's own text before the list is put in (the cleaner drops the attributes the list needs) (rule "HTML from the API is made safe before it is drawn", `docs/rules/site.md`).
- **Where:** `components/modules/page.tsx › ModuleComponentPage`, `components/ui/MultiLangHtml.tsx › MultiLangHtml` (the replacement)
- **Proven by:** `test/pages/api-html-safety.test.tsx › content page: the list of institution types [BUG] FE-5503 a term's name and colour from the settings are drawn without handlers, script or a way out of the style attribute`
- **Security:** SEC-5503 – high – stored cross-site scripting on the content pages that list the institution types: whoever can edit the institution-type terms in the admin app (their names or colours) runs script in the browser of every visitor of those pages. Whether the API restricts names and colours is not visible from this repo.
  - **Fix:** build the list as elements (or escape name and colour), and put it into the page's text after the sanitiser of FE-5501 has cleaned that text.
- **Planned:** backlog `planning/backlog/api-values-safe.md`.
