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

### FE-1107 The arrow of the mission statement is a link inside a link
- **Severity:** low
- **Class:** A11Y
- **Module:** homepage
- **What the code does:** the arrow next to the mission statement wraps a plain anchor in `next/link` with `passHref`. `next/link` renders an anchor of its own, so the page holds an anchor inside an anchor, which HTML forbids. `next dev` logs a DOM nesting warning on every load of `/` and `/en`; assistive technology and the keyboard meet two links for one arrow.
- **What it should do:** render one anchor (give the link styles to the anchor `next/link` renders, or let `next/link` carry them).
- **Where:** `pages/index.tsx › Home`
- **Proven by:** `test/browser/render/content.spec.ts › render check: anchors of the home page [BUG] FE-1107 the mission statement's arrow is one link, not a link inside a link`

## Highlight cards and the map

### FE-1101 The carousel pans the map to the wrong place, or to none, after an event without a venue
- **Severity:** medium
- **Class:** MAP, DATA
- **Module:** homepage
- **Pattern:** `card-index-from-places`
- **What the code does:** the card carousel below 720 px takes the number of the card in view and pans to the entry with that number in the list of places the map shows. That list leaves out an event without a venue (and anything without coordinates), so from that card on every number is shifted by one: the map goes to the place of the next card, and the last card has no place and the map does not move.
- **What it should do:** pan to the place of the card that is in view; stay put only for a card that has no place.
- **Where:** `pages/index.tsx › Home` (the carousel's scroll handler)
- **Proven by:** `test/homepage/home-cards.test.tsx › home page: the map follows the current card [BUG] FE-1101 the carousel below 720 px brings the place of the card it shows to the map`
- **Also:** FE-1102

### FE-1102 The page scroll from 720 px pans the map to the wrong place, or to none, after an event without a venue
- **Severity:** medium
- **Class:** MAP, DATA
- **Module:** homepage
- **Pattern:** `card-index-from-places`
- **What the code does:** the scroll handler for the list of cards from 720 px finds the card at the top of the window and pans to the entry with the same number in the list of places. That list has no entry for an event without a venue, so the numbers are shifted from that card on, as in the carousel.
- **What it should do:** pan to the place of the card at the top; stay put only for a card that has no place.
- **Where:** `pages/index.tsx › Home` (the page's scroll handler)
- **Proven by:** `test/homepage/home-cards.test.tsx › home page: the map follows the current card [BUG] FE-1102 the page scroll from 720 px brings the place of the card it shows to the map`
- **Also:** FE-1101

### FE-1105 After the window is made wide, scrolling the home page no longer moves the map
- **Severity:** low
- **Class:** MAP
- **Module:** homepage
- **What the code does:** whether the page is in its narrow layout is read once, when the page mounts, into a ref (the resize handler only measures a local copy). A page opened narrow and then widened (a tablet turned, a window resized) keeps treating the scroll as the carousel's, so the page scroll returns early and the map stays where it is.
- **What it should do:** keep the ref current when the window is resized.
- **Where:** `pages/index.tsx › Home` (the resize handler)
- **Proven by:** `test/homepage/home-cards.test.tsx › home page: the map follows the current card [BUG] FE-1105 after the window became wide, scrolling the page moves the map again`

## Backend errors

### FE-1306 A GraphQL error on the homepage gives a page without its data
- **Severity:** medium
- **Class:** DATA
- **Module:** homepage
- **Pattern:** `settings-error-ignored`
- **What the code does:** when the API answers with a GraphQL `errors` array and no data, `getStaticProps` returns the props with `frontendSettings: undefined` and a revalidate time, and nothing throws. The page then renders without settings (the settings provider hands `null` on; what a page without settings does is FE-402), and the server keeps that page for the revalidate time. Routes: the homepage in both languages.
- **What it should do:** throw when the answer has no settings, so that Next.js answers 500 and shows the 500 page.
- **Where:** `pages/index.tsx › getStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: pages that need only the settings answer 500, not a page without settings [BUG] FE-1306 a GraphQL error while the homepage renders answers 500, not a page without its data`
