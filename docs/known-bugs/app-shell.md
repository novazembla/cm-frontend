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

### FE-801 On a phone held sideways the consent banner is cut off at the top
- **Severity:** low
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** below 720 px the banner is `calc(100% - 160px)` high and its content is pushed to the bottom. At 667×375 px the box is 215 px high and the title, text and both buttons need more, so the content overflows upwards: the title starts 12 px above the top of the screen, outside the banner (which starts at 70 px). The buttons stay reachable; the title and the start of the text cannot be read.
- **What it should do:** keep title, text and both buttons inside the banner and the screen at every phone size, for example by letting the banner scroll or by sizing it to its content.
- **Where:** `components/app/UserTracking.tsx › UserTracking`
- **Proven by:** `test/browser/shell/consent.spec.ts › consent banner layout, short landscape [BUG] FE-801 at 667x375 the title and both buttons lie inside the viewport and inside the banner`

## Error pages

### FE-802 The not-found page and the 500 page keep the generic document title
- **Severity:** low
- **Class:** SEO
- **Module:** app-shell
- **What the code does:** `Page404` and `Page500` render a `NextHeadSeo` with the title "Seite nicht gefunden - KULTURKARTE Lichtenberg" (500: the error message plus the app title), but the document title stays "KULTURKARTE Lichtenberg" (`document.title` and `og:title`), also ten seconds after the page is drawn. A location page sets its own title with the same component, so the page title of these pages is lost somewhere in the layout. Under parallel error renders the 500 page can crash before its title is set (FE-1315). The tour list shows the same symptom (`/touren`, not yet covered by a test).
- **What it should do:** show the title the page sets, in the language of the page.
- **Where:** `pages/404.tsx › Page404`, `pages/500.tsx › Page500`
- **Proven by:**
  - `test/browser/shell/errors.spec.ts › error pages [BUG] FE-802 de: the not-found page sets its own document title`
  - `test/browser/shell/errors.spec.ts › error pages [BUG] FE-802 de: the 500 page sets its own document title`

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

### FE-803 A change of the window height alone brings a hidden drawer back
- **Severity:** low
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** the drawer's resize handler (debounced by 350 ms) runs on every `resize`, also when only the height changed (the address bar of a phone browser slides in and out, a keyboard opens). It then opens the drawer again and moves it back to its start. A visitor who hid the content to see the map gets it back over the map.
- **What it should do:** refit the drawer on a change of the width only, and keep its open or closed state when only the height changes.
- **Where:** `components/app/MainContent.tsx › MainContent`
- **Proven by:** `test/browser/shell/drawer.spec.ts › drawer chevron and resize [BUG] FE-803 a change of the height alone does not bring a hidden drawer back`

### FE-804 After a client-side navigation the drawer no longer reacts to a change of the window width
- **Severity:** low
- **Class:** ROUTING
- **Module:** app-shell
- **What the code does:** `MainContent` adds its resize listener in an effect that runs once and only when `isMainContentActive` is true at that moment. On a page reached by a client-side navigation the loading bar has switched the flag off while the route changes, so the listener is never added. A hidden drawer then stays hidden and its distances stay as they were after a change of the width, while the same page opened directly refits and re-opens it.
- **What it should do:** behave the same on every page, however it was reached: add the listener independent of the flag, or add it when the flag turns true.
- **Where:** `components/app/MainContent.tsx › MainContent`
- **Proven by:** `test/browser/shell/drawer.spec.ts › drawer after client-side navigation [BUG] FE-804 after a client-side navigation a width change still brings a hidden drawer back`

## Language switch

### FE-805 The language switch keeps the route name of the current language
- **Severity:** medium
- **Class:** ROUTING
- **Module:** app-shell
- **What the code does:** the switch in the header links to the same path with the other locale. On the tour list `/touren` it leads to `/en/touren`, on `/en/tours` to `/tours`, on the location form `/ort-vorschlagen` to `/en/ort-vorschlagen` and back to `/suggest-a-location`: every page works, but under the route name of the other language. The navigation and the canonical addresses use the proper twin (`/en/tours`), so the same page has two addresses per language. Only the map page ends on its own twin, because its module rewrites the address afterwards.
- **What it should do:** lead to the route twin of the page in the other language (as the navigation does), and to the slug of that language on detail pages.
- **Where:** `components/ui/InlineLanguageButtons.tsx › InlineLanguageButtons`
- **Proven by:**
  - `test/browser/shell/language.spec.ts › language switch [BUG] FE-805 DE to EN on the tour list: the switch lands on the English route name`
  - `test/browser/shell/language.spec.ts › language switch [BUG] FE-805 EN to DE on the tour list: the switch lands on the German route name`

## Backend errors

### FE-1311 A GraphQL error on the 404 or 500 page gives a page without settings
- **Severity:** low
- **Class:** DATA
- **Module:** app-shell
- **Pattern:** `settings-error-ignored`
- **What the code does:** when the API answers with a GraphQL `errors` array and no data, `getStaticProps` returns the props with `frontendSettings: undefined` and a revalidate time, and nothing throws. The page then renders without settings (the settings provider hands `null` on; what a page without settings does is FE-402), and the server keeps that page for the revalidate time. Routes: the 404 and the 500 page.
- **What it should do:** throw, so that the build fails or ISR keeps the last good page.
- **Where:** `pages/404.tsx › getStaticProps`, `pages/500.tsx › getStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: pages that need only the settings answer 500, not a page without settings [BUG] FE-1311 a GraphQL error while the 404 or 500 page renders fails the render, not a page without settings`

### FE-1315 A slug page whose data fails to load shows "Application error" instead of the 500 page
- **Severity:** high
- **Class:** ROUTING
- **Module:** app-shell
- **What the code does:** when `getStaticProps` of a slug page throws (the API answers HTTP 500 or cannot be reached), the production server answers with status 500 and sends the prerendered 500 page (with its props). In the browser the component of the requested route then runs without its data and throws a `TypeError` (`Cannot read properties of undefined (reading 'title')`, `'teaser'` for the tour), and the visitor sees only "Application error: a client-side exception has occurred". The deeper cause is open: how the client gets from the 500 page's data to the original route's component.
- **What it should do:** show the 500 page with its message and the shell, in the language of the request.
- **Where:** `components/modules/location.tsx › ModuleComponentLocation`, `components/modules/event.tsx › ModuleComponentEvent`, `components/modules/page.tsx › ModuleComponentPage`, `components/modules/tour.tsx › ModuleComponentTour` (cause open)
- **Proven by:**
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-1 location (de): an HTTP 500 while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-1 event (de): an HTTP 500 while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-1 content page (de): an HTTP 500 while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-1 tour (de): an HTTP 500 while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-2 tour stop (de): an HTTP 500 while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-1 location (de): an unreachable API while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-1 event (de): an unreachable API while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-1 content page (de): an unreachable API while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-1 tour (de): an unreachable API while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-2 tour stop (de): an unreachable API while the page renders answers 500 and shows the 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-3 location (en): an HTTP 500 while the page renders answers 500 and shows the English 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-3 event (en): an HTTP 500 while the page renders answers 500 and shows the English 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-3 content page (en): an HTTP 500 while the page renders answers 500 and shows the English 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-3 tour (en): an HTTP 500 while the page renders answers 500 and shows the English 500 page`
  - `test/browser/shell/backend-errors.spec.ts › backend errors [BUG] FE-1315 S11-4 tour stop (en): an unreachable API while the page renders answers 500 and shows the English 500 page`

## Overlays

### FE-1610 After the phone menu closes the focus is not back on its button
- **Severity:** low
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** `MobileNav` wraps the open menu in `FocusLock` without returning the focus. When the menu closes (Escape or its close button) the panel is removed and the focus rests on nothing, so a keyboard visitor starts again at the top of the page.
- **What it should do:** give the focus back to the button that opened the menu when it closes.
- **Where:** `components/app/MobileNav.tsx › MobileNav`
- **Pattern:** `focus-not-returned`
- **Proven by:** `test/browser/shell/menu.spec.ts › mobile menu: keyboard, focus and scroll lock [BUG] FE-1610 after Escape the focus is back on the button that opened the menu`

### FE-1611 After the quick search closes the focus is not back on its button
- **Severity:** low
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** `QuickSearchForm` wraps the open search in `FocusLock` without returning the focus. When the search closes the panel is removed and the focus rests on nothing, so a keyboard visitor starts again at the top of the page.
- **What it should do:** give the focus back to the button that opened the search when it closes.
- **Where:** `components/app/QuickSearchForm.tsx › QuickSearchForm`
- **Pattern:** `focus-not-returned`
- **Proven by:** `test/browser/shell/quick-search.spec.ts › quick search: keyboard, focus and scroll lock [BUG] FE-1611 after Escape the focus is back on the button that opened the search`
