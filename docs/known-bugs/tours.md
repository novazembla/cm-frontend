# Known bugs: tours

Rules: `docs/known-bugs/README.md`.

## Tour pages

### FE-1106 Below 720 px, back from the introduction leaves the tour map without its stops
- **Severity:** medium
- **Class:** MAP
- **Module:** tours
- **What the code does:** on the phone layout, a visitor who opens the introduction and comes back with the back arrow gets the tour page with the path, but the stops are not drawn. The page treats every return as a restored scroll position and draws the stops only when the carousel is scrolled, and a carousel that was never scrolled sends no scroll. From 720 px the same path draws them.
- **What it should do:** draw the stops of the tour again, with no highlight, when the page comes back.
- **Where:** `components/modules/tour.tsx › ModuleComponentTour`
- **Proven by:** `test/browser/content/back-links.spec.ts › a tour comes back where it was, below 720 px [BUG] FE-1106 SR-3 after the introduction and back, the stops are drawn on the map again`

