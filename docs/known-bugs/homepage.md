# Known bugs: homepage

Rules: `docs/known-bugs/README.md`.

## Mission statement

### FE-719 The German home page links to the mission statement under the English route name
- **Severity:** low
- **Class:** ROUTING, SEO
- **Module:** homepage
- **Pattern:** `hard-coded-route-name`
- **What the code does:** the arrow next to the mission statement always links to `/page/<slug>/`, also in German, where the content pages live at `/seite/<slug>`. The page opens, but under the other language's route name and with a trailing slash.
- **What it should do:** link to `/seite/<slug>` in German and `/page/<slug>` in English.
- **Where:** `pages/index.tsx › Home`
- **Proven by:** `test/homepage/home.test.tsx › home page: the mission statement [BUG] FE-719 the link leads to the page under its language's route name (seite, not page)`
- **Also:** FE-718
