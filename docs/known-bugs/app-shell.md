# Known bugs: app shell

Rules: `docs/known-bugs/README.md`.

## Header and menu

### FE-403 The German menu button labels are swapped and misspelt
- **Severity:** medium
- **Class:** I18N, A11Y
- **Module:** app-shell
- **What the code does:** in `public/locales/de/common.json` the key `menu.button.openMenu` reads "Menü schließen" and `menu.button.closeMenu` reads "Menü aneigen". The closed menu button, which opens the menu, is announced as closing it, and the close button as a misspelt "show".
- **What it should do:** `openMenu` opens ("Menü öffnen" or "Menü anzeigen"), `closeMenu` closes ("Menü schließen").
- **Where:** `public/locales/de/common.json › menu.button.openMenu, menu.button.closeMenu`
- **Proven by:** `test/app-shell/header.test.tsx › Header labels [BUG] FE-403 in German the closed menu button is labelled as opening the menu, not as closing it`

## Consent banner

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
- **What the code does:** `Page404` and `Page500` render a `NextHeadSeo` with the title "Seite nicht gefunden - KULTURKARTE Lichtenberg" (500: the error message plus the app title), but the document title stays "KULTURKARTE Lichtenberg" (`document.title` and `og:title`), also ten seconds after the page is drawn. A location page sets its own title with the same component, so the page title of these pages is lost somewhere in the layout. The tour list shows the same symptom (`/touren`, not yet covered by a test).
- **What it should do:** show the title the page sets, in the language of the page.
- **Where:** `pages/404.tsx › Page404`, `pages/500.tsx › Page500`
- **Proven by:**
  - `test/browser/shell/errors.spec.ts › error pages [BUG] FE-802 de: the not-found page sets its own document title`
  - `test/browser/shell/errors.spec.ts › error pages [BUG] FE-802 de: the 500 page sets its own document title`

## Map controls and drawer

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

### FE-2301 A swipe to the right along one line closes an open drawer
- **Severity:** low
- **Class:** A11Y
- **Module:** app-shell
- **What the code does:** on an open drawer `onPan` keeps the pull as `min(offset.x, 0)`, which is 0 for a swipe to the right. `onPanEnd` leaves the drawer only when the vertical distance exceeds that pull, and a swipe whose y does not change at all has a vertical distance of 0, so the branch for "not pulled far enough" runs and closes the drawer. A real finger rarely stays on one line, so the drawer usually stays open; a scripted or very steady swipe closes it.
- **What it should do:** leave an open drawer open after a swipe to the right, whatever the vertical distance.
- **Where:** `components/app/MainContent.tsx › MainContent`
- **Proven by:** `test/browser/shell/drawer.spec.ts › drawer by touch [BUG] FE-2301 a swipe to the right that stays on one line leaves an open drawer open`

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
