# Known bugs: app shell

Rules: `docs/known-bugs/README.md`.


## Language switch

### FE-5201 The language switch keeps the slug of the detail page, so it leads to the other language's address with the wrong slug
- **Severity:** medium
- **Class:** ROUTING, SEO
- **Module:** app-shell
- **What the code does:** The switch translates the route name (`/ort/…` becomes `/location/…`) but copies the rest of the path. Slugs differ by language, so on `/ort/<German slug>` the English link leads to `/location/<German slug>`, not to the English slug of the same location.
- **What it should do:** On a detail page with a slug per language (location, event, tour, tour stop, content page), the link to the other language points to the same page with the slug of that language.
- **Where:** `components/ui/InlineLanguageButtons.tsx › pathForLanguage`
- **Proven by:** `test/locations/location-detail.test.tsx › language switch on the location detail page [BUG] FE-5201 the English link leads to the location's English slug, not to its German one`
