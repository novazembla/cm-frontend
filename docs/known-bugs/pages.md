# Known bugs: content pages

Rules: `docs/known-bugs/README.md`.

## Pages linked from the navigation

### FE-101 The German navigation links to `/seite/inhalte-vorschlagen`, which has no page
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `nav-page-without-seed`
- **What the code does:** the navigation links to `/seite/inhalte-vorschlagen`. The page `inhalte-vorschlagen` does not exist in the seed data of the API, so the link opens the "page not found" page.
- **What it should do:** the linked page exists and shows its title.
- **Where:** `config/index.ts › appConfigMainNav`, and the seed data in the monorepo
- **Proven by:** `test/browser/world/missing-pages.spec.ts › pages linked from the navigation [BUG] FE-101 /seite/inhalte-vorschlagen exists and shows a title`

### FE-102 The German navigation links to `/seite/ueber-die-kulturkarte`, which has no page
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `nav-page-without-seed`
- **What the code does:** the navigation links to `/seite/ueber-die-kulturkarte`. The page `ueber-die-kulturkarte` does not exist in the seed data of the API, so the link opens the "page not found" page.
- **What it should do:** the linked page exists and shows its title.
- **Where:** `config/index.ts › appConfigMainNav`, and the seed data in the monorepo
- **Proven by:** `test/browser/world/missing-pages.spec.ts › pages linked from the navigation [BUG] FE-102 /seite/ueber-die-kulturkarte exists and shows a title`

### FE-103 The German navigation or footer links to `/seite/barrierefreiheit`, which has no page
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `nav-page-without-seed`
- **What the code does:** the navigation or footer links to `/seite/barrierefreiheit`. The page `barrierefreiheit` does not exist in the seed data of the API, so the link opens the "page not found" page.
- **What it should do:** the linked page exists and shows its title.
- **Where:** `config/index.ts › appConfigFooterNav`, and the seed data in the monorepo
- **Proven by:** `test/browser/world/missing-pages.spec.ts › pages linked from the navigation [BUG] FE-103 /seite/barrierefreiheit exists and shows a title`

### FE-104 The German navigation or footer links to `/seite/orte-einbinden`, which has no page
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `nav-page-without-seed`
- **What the code does:** the navigation or footer links to `/seite/orte-einbinden`. The page `orte-einbinden` does not exist in the seed data of the API, so the link opens the "page not found" page.
- **What it should do:** the linked page exists and shows its title.
- **Where:** `config/index.ts › appConfigFooterNav`, and the seed data in the monorepo
- **Proven by:** `test/browser/world/missing-pages.spec.ts › pages linked from the navigation [BUG] FE-104 /seite/orte-einbinden exists and shows a title`

### FE-105 The German navigation or footer links to `/seite/datenschutzinformation`, which has no page
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `nav-page-without-seed`
- **What the code does:** the navigation or footer links to `/seite/datenschutzinformation`. The page `datenschutzinformation` does not exist in the seed data of the API, so the link opens the "page not found" page.
- **What it should do:** the linked page exists and shows its title.
- **Where:** `config/index.ts › appConfigFooterNav`, and the seed data in the monorepo
- **Proven by:** `test/browser/world/missing-pages.spec.ts › pages linked from the navigation [BUG] FE-105 /seite/datenschutzinformation exists and shows a title`

### FE-106 The English navigation links to `/en/page/about-the-culture-map`, which has no page
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `nav-page-without-seed`
- **What the code does:** the navigation links to `/en/page/about-the-culture-map`. The page `about-the-culture-map` does not exist in the seed data of the API, so the link opens the "page not found" page.
- **What it should do:** the linked page exists and shows its title.
- **Where:** `config/index.ts › appConfigMainNav`, and the seed data in the monorepo
- **Proven by:** `test/browser/world/missing-pages.spec.ts › pages linked from the navigation [BUG] FE-106 /en/page/about-the-culture-map exists and shows a title`

### FE-107 The English navigation or footer links to `/en/page/usage-guidance`, which has no page
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `nav-page-without-seed`
- **What the code does:** the navigation or footer links to `/en/page/usage-guidance`. The page `usage-guidance` does not exist in the seed data of the API, so the link opens the "page not found" page.
- **What it should do:** the linked page exists and shows its title.
- **Where:** `config/index.ts › appConfigFooterNav`, and the seed data in the monorepo
- **Proven by:** `test/browser/world/missing-pages.spec.ts › pages linked from the navigation [BUG] FE-107 /en/page/usage-guidance exists and shows a title`

### FE-108 The English navigation or footer links to `/en/page/accessibility-information`, which has no page
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `nav-page-without-seed`
- **What the code does:** the navigation or footer links to `/en/page/accessibility-information`. The page `accessibility-information` does not exist in the seed data of the API, so the link opens the "page not found" page.
- **What it should do:** the linked page exists and shows its title.
- **Where:** `config/index.ts › appConfigFooterNav`, and the seed data in the monorepo
- **Proven by:** `test/browser/world/missing-pages.spec.ts › pages linked from the navigation [BUG] FE-108 /en/page/accessibility-information exists and shows a title`

### FE-109 The English navigation or footer links to `/en/page/embed-locations`, which has no page
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `nav-page-without-seed`
- **What the code does:** the navigation or footer links to `/en/page/embed-locations`. The page `embed-locations` does not exist in the seed data of the API, so the link opens the "page not found" page.
- **What it should do:** the linked page exists and shows its title.
- **Where:** `config/index.ts › appConfigFooterNav`, and the seed data in the monorepo
- **Proven by:** `test/browser/world/missing-pages.spec.ts › pages linked from the navigation [BUG] FE-109 /en/page/embed-locations exists and shows a title`

## Page head and links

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

## Backend errors

### FE-1303 A GraphQL error on a content page answers 404
- **Severity:** medium
- **Class:** DATA, ROUTING
- **Module:** pages
- **Pattern:** `detail-error-as-not-found`
- **What the code does:** when the API answers the request with a GraphQL `errors` array and no data, `getStaticProps` treats it like an unknown slug and returns `notFound` with `revalidate: 240`. The visitor gets the 404 page, and the server keeps that 404 for four minutes, although the page exists. Next.js serves that 404 and keeps it until the revalidate time passes. Routes: `pages/seite/[slug].tsx`, `pages/page/[slug].tsx`.
- **What it should do:** throw, so that Next.js answers 500 and shows the 500 page, and renews the page at the next request. Only an answer without errors and without data is a 404.
- **Where:** `components/modules/page.tsx › ModulePageGetStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: the detail routes answer 500, not 404 [BUG] FE-1303 a GraphQL error while a content page renders answers 500, not a (cached) 404`
