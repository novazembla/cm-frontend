# Known bugs: content pages

Rules: `docs/known-bugs/README.md`.

## Pages linked from the navigation

### FE-716 The canonical address of a content page leaves out its route
- **Severity:** medium
- **Class:** SEO
- **Module:** pages
- **What the code does:** the canonical link is `<site>/<slug>` (`/en/<slug>` in English), for example `/impressum`. Content pages live at `/seite/<slug>` and `/page/<slug>`; the canonical address does not exist (and no rewrite serves it).
- **What it should do:** point at the page's own address, with the route name of its language.
- **Where:** `components/modules/page.tsx › ModuleComponentPage`
- **Proven by:** `test/pages/content-page.test.tsx › content page on the seite route [BUG] FE-716 the canonical address is the page's own route, with its language's route name`; the twin: `test/pages/content-page.test.tsx › content page on the page route [BUG] FE-716 the canonical address is the page's own route, with its language's route name`

### FE-718 The English page "suggest content" sends the visitor to the German route name of the location form
- **Severity:** low
- **Class:** ROUTING
- **Module:** pages
- **Pattern:** `hard-coded-route-name`
- **What the code does:** the two buttons of the page `inhalte-vorschlagen` push `/ort-vorschlagen` and `/veranstaltung-vorschlagen` whatever the language. In English the location button opens `/en/ort-vorschlagen`; the English route is `/suggest-a-location`.
- **What it should do:** push the route name of the page's language (the English form lives at `/suggest-a-location`).
- **Where:** `components/modules/page.tsx › ModuleComponentPage`
- **Proven by:** `test/pages/content-page.test.tsx › content page: suggest-content page buttons [BUG] FE-718 the English page sends the visitor to the English route of the location form`
- **Also:** FE-719
