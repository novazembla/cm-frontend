# Known bugs: app shell

Rules: `docs/known-bugs/README.md`.

## Settings and providers

### FE-401 A taxonomy named in the settings but missing from the list is kept as its raw id
- **Severity:** low
- **Class:** DATA
- **Module:** app-shell
- **What the code does:** `parseSettings` builds `taxonomies` by reducing the keys of `taxMapping`, starting from `taxMapping` itself. A key whose id matches no taxonomy keeps the mapping's value, so `taxonomies.<key>` is a plain id string where every reader expects a taxonomy object. Without any taxonomies the same input gives an empty object, so the result differs with the data.
- **What it should do:** leave out a key whose taxonomy does not exist, so `taxonomies.<key>` is `undefined`.
- **Where:** `provider/SettingsContextProvider.tsx › parseSettings`
- **Proven by:** `test/app-shell/settings-provider.test.tsx › SettingsContextProvider (parseSettings) [BUG] FE-401 a taxonomy named in taxMapping that does not exist is left out, not kept as its raw id`

### FE-402 A page without `frontendSettings` crashes the whole app
- **Severity:** low
- **Class:** DATA
- **Module:** app-shell
- **What the code does:** `MapContextProvider` reads `settings.reducedVisibilityTermIds` while it creates the map object. When the page props carry no `frontendSettings` the settings are `null` and the render throws a `TypeError`, so no content shows.
- **What it should do:** render the page, with an empty list of reduced-visibility terms.
- **Where:** `provider/MapContextProvider.tsx › MapContextProvider`
- **Proven by:** `test/app-shell/map-context-missing-settings.test.tsx › MapContextProvider without settings [BUG] FE-402 a page whose props carry no frontendSettings still renders`

## Header and menu

### FE-403 The German menu button labels are swapped and misspelt
- **Severity:** medium
- **Class:** I18N, A11Y
- **Module:** app-shell
- **What the code does:** in `public/locales/de/common.json` the key `menu.button.openMenu` reads "Menü schließen" and `menu.button.closeMenu` reads "Menü aneigen". The closed menu button, which opens the menu, is announced as closing it, and the close button as a misspelt "show".
- **What it should do:** `openMenu` opens ("Menü öffnen" or "Menü anzeigen"), `closeMenu` closes ("Menü schließen").
- **Where:** `public/locales/de/common.json › menu.button.openMenu, menu.button.closeMenu`
- **Proven by:** `test/app-shell/header.test.tsx › Header labels [BUG] FE-403 in German the closed menu button is labelled as opening the menu, not as closing it`

### FE-404 The open mobile menu has two elements with the id `menu`
- **Severity:** low
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** `MobileNav` wraps the menu in `<Box id="menu">` and the opened panel inside it carries `id="menu"` again. The menu buttons' `aria-controls="menu"` and the focus call `document.querySelector("#menu")` meet the outer, non-focusable box first.
- **What it should do:** one element with the id, the one that holds the menu.
- **Where:** `components/app/MobileNav.tsx › MobileNav`
- **Proven by:** `test/app-shell/mobile-nav.test.tsx › MobileNav on a phone [BUG] FE-404 the open menu has a unique id`

## Consent banner

### FE-405 The consent banner never removes its route-change listener
- **Severity:** low
- **Class:** PRIVACY
- **Module:** app-shell
- **What the code does:** `UserTracking` registers `trackView` on `routeChangeComplete` and its cleanup removes only the `Escape` listener. After an unmount (for example a change between layouts) the old handler stays; after a later mount each route change reports a page view once per leftover handler.
- **What it should do:** remove the route-change listener in the cleanup.
- **Where:** `components/app/UserTracking.tsx › UserTracking`
- **Proven by:** `test/app-shell/user-tracking.test.tsx › UserTracking banner [BUG] FE-405 removes its route-change listener when it unmounts`

## Content links

### FE-406 `mailto:` and `tel:` links in content are opened with `window.open`
- **Severity:** medium
- **Class:** ROUTING
- **Module:** app-shell
- **What the code does:** `MultiLangHtml` treats every link whose host differs from the page's as external. `mailto:` and `tel:` links have no host, so a click is cancelled and `window.open(href, "_blank")` runs: an empty tab opens beside the mail or phone app, or nothing happens where pop-ups are blocked.
- **What it should do:** leave `mailto:`, `tel:` and other non-web links to the browser.
- **Where:** `components/ui/MultiLangHtml.tsx › MultiLangHtml`
- **Proven by:** `test/app-shell/multilang-html.test.tsx › MultiLangHtml links [BUG] FE-406 mailto and tel links are left to the browser, not opened as a new tab`

### FE-407 Internal links in content lose their query and their hash
- **Severity:** medium
- **Class:** ROUTING
- **Module:** app-shell
- **What the code does:** for a link on the same host `MultiLangHtml` calls `router.push(url.pathname, …)`, so `?tab=2` and `#opening` are dropped; an anchor-only link (`#top`) turns into a push of the current path without the hash.
- **What it should do:** push path, query and hash.
- **Where:** `components/ui/MultiLangHtml.tsx › MultiLangHtml`
- **Proven by:** `test/app-shell/multilang-html.test.tsx › MultiLangHtml links [BUG] FE-407 an internal link keeps its query and its hash`

### FE-408 Typing a letter on a focused link in content follows the link
- **Severity:** medium
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** `MultiLangHtml` uses the click handler for `onKeyPress` as well, so any key that produces a character (a letter, Space) on a focused link navigates, or opens a new tab for an external link. `Enter` already produces a click.
- **What it should do:** follow the link on click only (a keyboard `Enter` becomes a click).
- **Where:** `components/ui/MultiLangHtml.tsx › MultiLangHtml`
- **Proven by:** `test/app-shell/multilang-html.test.tsx › MultiLangHtml links [BUG] FE-408 typing a letter on a focused link does not follow it`

## Share links

### FE-409 The copy link's class name is broken by a misplaced template literal
- **Severity:** low
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** `ShareIcons` builds the class as `` `svgHoverRI tabbedFocus${copied}? " active":""` ``, which gives `svgHoverRI tabbedFocusfalse? " active":""`. The class `tabbedFocus` (the keyboard focus style) is never on the element, and `active` never appears after copying.
- **What it should do:** `svgHoverRI tabbedFocus`, plus `active` while the copy is acknowledged.
- **Where:** `components/ui/ShareIcons.tsx › ShareIcons`
- **Proven by:** `test/app-shell/share-icons.test.tsx › ShareIcons [BUG] FE-409 the copy link keeps its focus style class and gains active once copied`

## Map controls and drawer

### FE-410 The labels of the map's open-search and close-search buttons are swapped
- **Severity:** medium
- **Class:** A11Y, I18N
- **Module:** app-shell
- **What the code does:** in `Map` the button that is reachable while the search is closed (the one that opens it) is labelled "Close search", and the one reachable while it is open is labelled "Open search". The labels are right in `Header` and `MobileNav`.
- **What it should do:** "Open search" while the search is closed, "Close search" while it is open.
- **Where:** `components/app/Map.tsx › Map`
- **Proven by:** `test/app-shell/map-controls.test.tsx › Map search button [BUG] FE-410 the reachable search button is labelled as opening the search while it is closed, as closing it while it is open`

### FE-411 The map's control column is hidden from assistive technology but holds focusable buttons
- **Severity:** medium
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** the `nav` of `Map` carries `aria-hidden="true"` and `role="presentation"` together with a label, while it holds the search, zoom and location buttons, which stay focusable. Screen reader users reach buttons that are not announced, and the buttons are missing from the accessibility tree.
- **What it should do:** expose the control column as a navigation with its label; hide only the buttons that are not usable.
- **Where:** `components/app/Map.tsx › Map`
- **Proven by:** `test/app-shell/map-controls.test.tsx › Map search button [BUG] FE-411 the map controls are not hidden from assistive technology while they hold focusable buttons`

### FE-412 Below 336 px the content drawer uses the formula for 1920 px and up
- **Severity:** low
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** `MainContent.onResize` tests the phone band as `(min-width: 21em) and (max-width: 44.999em)`, so a window under 336 px (a 320 px phone) matches no band and falls through to the formula for wide screens. The drawer then slides 565.6 px at 320 px wide, farther than the screen is wide.
- **What it should do:** use the phone formula (`width * 0.9 - 60`) for every width below 720 px.
- **Where:** `components/app/MainContent.tsx › MainContent`
- **Proven by:** `test/app-shell/main-content-drawer.test.tsx › MainContent drawer distance on close [BUG] FE-412 below 336 px the drawer slides by the phone formula, not the one for 1920 px and up`
