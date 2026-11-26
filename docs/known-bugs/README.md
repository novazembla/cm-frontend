# Known bugs

This folder is the single list of the **open** bugs of the website known today (policy: `docs/testing/bug-policy.md`, §3.7 for the maintenance rules). Its target size is zero. Bugs of the API and the admin app are listed in the monorepo, not here.

**Where entries go:**
- An entry whose **Module:** bullet names exactly one module lives in `<module>.md` (module names: policy §3.5; the file is created with its first entry).
- An entry whose **Module:** bullet names two or more modules lives in `cross-cutting.md`.
- When a change adds or removes a module, move the entry to the matching file in the same step (cut and paste the whole entry). `check-bugs` reports an entry in the wrong file as an error.
- Inside each file, entries sit under area headings (`## Preview`, `## Event list`, …); add one when you need it.
- This README holds the rules, the patterns, "Decided as intended" and "Owner questions" – never an entry.
- Editing while agents run in parallel: policy §3.3 (Edit tool, targeted inserts, re-read before each edit, only your own entries).

**Fixed = entry deleted.** Whoever fixes a bug removes `[BUG] <ID>` from its test title (it becomes a normal test) and deletes the entry in the same change. If it was the last entry naming a pattern, the pattern's row below goes too. Git history and the commit message, which names the ID, are the record.

**IDs.** `FE-n` for bugs, `SEC-n` for security issues (policy §3.3). Each entry is headed `### FE-n <title>`, and its `[BUG]` tests use exactly that ID.

**Entry format** (policy §3.1):

```markdown
### FE-n <short title>
- **Severity:** critical | high | medium | low
- **Class:** <one or more classes, policy §3.5>
- **Module:** <one or more modules, policy §3.5>
- **Pattern:** `slug` (only if the cause is shared or copied code)
- **What the code does:** …
- **What it should do:** …
- **Where:** `file › function or component` (no line numbers)
- **Proven by:** `<file> › <full test title>` | pending – <reason> | exempt – <reason> (owner decision <ref>)
- **Security:** SEC-n – <rating> – <what an attacker can do> (only for security issues)
```

**Proven.** A bug is proven when a `[BUG]` test fails by assertion on today's code. `npm test` skips `[BUG]` tests; `npm run test:all` runs them and checks them against this list with `check-bugs`.

**Severity:** **critical** = any visitor can exploit it with serious impact, or the site is down; **high** = security issue with a precondition, or a main path (map, lists, detail pages, forms) broken for many visitors; **medium** = wrong behaviour visitors will hit; **low** = edge case, cosmetic or latent.

**Security.** A security issue has a `**Security:** SEC-n – <rating> – <what an attacker can do>` bullet on its main entry. `docs/known-security-issues.md` is generated from these bullets by `node scripts/test/security-view.mjs`; never edit it by hand.

Counts: `node scripts/test/check-bugs.mjs --summary`.

## Patterns

Shared causes in code (policy §3.1 step 2). `check-bugs --pattern <slug>` lists the bugs of a pattern.

| Pattern | What goes wrong | Code (every copy) | Generic fix |
|---|---|---|---|
| `title-id-clash` | The page heading and the form's title input share `id="title"`, so the input's label points at the heading | `components/ui/PageTitle.tsx`, `components/modules/suggest-location.tsx`, `components/modules/suggest-event.tsx` | Give the input or the heading a unique id |
| `search-term-in-url` | The keyword goes raw into the address or the pushed route, so `&`, `+`, `%` and `#` break the round trip | `components/modules/locations.tsx`, `components/modules/events.tsx`, `components/app/QuickSearchForm.tsx` | Encode once, and decode the same way on read |
| `keyword-untrimmed` | The length check uses the trimmed keyword, the request the raw one | `components/modules/locations.tsx`, `components/modules/events.tsx`, `components/app/QuickSearchForm.tsx` | Trim once where the keyword is read |
| `accordion-index-fixed` | Filter panels are opened by hard-coded indices, which shift when a panel is absent | `components/modules/locations.tsx`, `components/modules/events.tsx` | Open panels by id |
| `day-by-milliseconds` | Days are added as 24-hour steps, so ranges are an hour off across a clock change | `components/modules/events.tsx`, `components/modules/location.tsx` | Add calendar days (`setDate(getDate() + n)`) |
| `canonical-tour-prefix` | The canonical address of a detail page is built with `/tour/` | `components/modules/location.tsx`, `components/modules/event.tsx` | Build it from the page's own route |
| `taxonomy-reduce-undefined` | The taxonomy grouping's `reduce` does not return its accumulator for an unknown term, so the page crashes | `components/modules/location.tsx`, `components/modules/event.tsx` | Always return the accumulator |
| `rel-no-referral` | External links carry `rel="no-referral"`, which is not a link type | `components/modules/location.tsx`, `components/modules/event.tsx` | Use `noopener noreferrer` |
| `credits-compared-to-string` | Image credits are compared with `""`, but they are a translated object or `null`, so an empty "Photo:" line shows | `components/modules/location.tsx`, `components/modules/event.tsx`, `components/modules/tour.tsx`, `components/modules/tourIntroduction.tsx`, `components/modules/tourStop.tsx`, `components/ui/Images.tsx` | Check the translated credit text |
| `revalidate-in-props` | `revalidate` is returned inside `props`, so the page is never renewed | `pages/embed/search/[filter].tsx`, `pages/embed/search/index.tsx` | Return `revalidate` next to `props` |
| `hard-coded-route-name` | A link uses one language's route name on the other language's page | `pages/index.tsx`, `components/modules/page.tsx` | Pick the route name per locale |
| `submit-ignores-upload` | `onSubmit` ignores the active-upload counter, so a form can be sent while an image is still uploading | `components/modules/suggest-location.tsx`, `components/modules/suggest-event.tsx` | Return early, or disable submit, while uploads are running |
| `nav-page-without-seed` | A page the navigation or the footer links to does not exist in the seed data, so the link opens the not-found page | `config/index.ts` (`appConfigMainNav`, `appConfigFooterNav`), the seed in the monorepo | Add the pages to the seed, or drop the links |
| `event-key-split-on-dash` | `clear()` rebuilds the `map.off` arguments by splitting the event key on `-`, so a layer whose name has a dash is never unsubscribed | `services/MapViewClustered.ts`, `services/MapViewUnclustered.ts` | Store type, layer and handler instead of a joined key |
| `card-index-from-places` | The card number indexes the list of places, which skips cards without a place, so the map pans to the wrong place | `pages/index.tsx` (carousel and page scroll) | Look the place up by card, not by index |
| `count-zero-singular` | The result line takes the singular text for a count of 0 | `components/modules/locations.tsx`, `components/modules/events.tsx` | Use the plural for 0 (i18next `count`) |
| `order-without-tiebreaker` | A list request orders by non-unique keys only, so paging can skip or repeat an item | `components/modules/locations.tsx`, `components/modules/events.tsx` | End `orderBy` with `id` |
| `detail-error-as-not-found` | A GraphQL `errors` answer without data is handled like an unknown slug: `notFound` with `revalidate: 240`, so the visitor gets a (cached) 404 where a 500 belongs | `components/modules/location.tsx`, `components/modules/event.tsx`, `components/modules/page.tsx`, `components/modules/tour.tsx`, `components/modules/tourStop.tsx`, `components/modules/tours.tsx` | Throw when the answer carries `errors`; only an answer without errors and without data is a 404 |
| `settings-error-ignored` | A page's `getStaticProps` returns its props with `frontendSettings: undefined` when the answer has `errors` and no data, so the page renders without settings (FE-402) | `pages/index.tsx`, `pages/events/`, `pages/veranstaltungen/`, `pages/karte/`, `pages/map/`, `pages/ort-vorschlagen.tsx`, `pages/suggest-a-location.tsx`, `pages/veranstaltung-vorschlagen.tsx`, `pages/embed/create/`, `pages/embed/search/`, `pages/404.tsx`, `pages/500.tsx` | Throw when the answer has no `frontendSettings` |
| `graphql-errors-ignored` | The client's default error policy of `useQuery` and lazy queries is `ignore`, so a GraphQL `errors` answer sets no `error` and the page shows no message | `services/apolloClient.ts` (`defaultOptions.watchQuery`), `components/modules/locations.tsx`, `components/modules/events.tsx`, `components/app/QuickSearchForm.tsx` | Use the error policy `none` (or `all` and read `errors`) for watched queries |
| `debounce-recreated-per-call` | The debounced function is built anew on each call or render, so each keystroke gets its own timer and the debounce never joins two of them | `components/app/QuickSearchForm.tsx` (input `onChange`) | Build the debounced function once (`useMemo`/`useRef`, cleaned up on unmount) and call that one |
| `popup-touch-offset-fixed` | The popup of a pin or a spiderfy leg gets the fixed touch offset whatever the place, so near the right edge it leaves the map | `services/MapPopup.ts`, `services/CultureMap.ts`, `services/MapClusterDetail.ts` | Keep the popup inside the map: pick the anchor and offset from the space around the point |

## Decided as intended, not bugs

- The back link of a page title goes back in the browser history, even when the visitor arrived from another site: `components/ui/PageTitle.tsx › PageTitle` (`test/app-shell/page-title.test.tsx › PageTitle with history, the back link goes back even when the visitor arrived from another site`).
- The settings stay as first loaded while the visitor navigates client-side, because every page carries the same settings: `provider › SettingsContextProvider` (`test/app-shell/settings-provider.test.tsx › keeps the settings of the first render when the page props change`).
- `Escape` hides the consent banner without storing a choice; the banner returns on the next route change: `components/app/UserTracking.tsx › UserTracking` (`test/app-shell/user-tracking.test.tsx › UserTracking banner Escape hides the banner and stores no choice`).
- The geolocation button gives no message when the visitor's position is outside the map area: no dot is drawn and the map does not move. A message would be a feature (`test/browser/map/geolocation.spec.ts › M7-5 a position outside the area draws no dot and does not move the map`).
- The map's resting maximum zoom is 19, one below the configured 20, which leaves room for spiderfy: `services/CultureMap.ts › CultureMap` (`moveend` hook; `test/browser/map/gestures.spec.ts › M6-9 zooming in as far as the wheel goes, the map comes to rest at its highest zoom`).
- Tour stop pages have no next or previous links, only the back arrow and the link to the tour: `components/modules/tourStop.tsx › ModuleComponentTourStop`. They would be a feature.
- Embeds are German only: an embed made on an English page points at the German embed page, and an English embedded map opens places and tour stops at the address of the site without `/en`: `components/modules/locationEmbedCodeSearch.tsx`, `components/modules/locationEmbedCodeSelect.tsx`, `components/modules/toursEmbedCode.tsx`, `services/CultureMap.ts › CultureMap.onMapPointNavigate` (`test/embed/embed-code-english.test.tsx`, `test/embed/map-point-navigate.test.ts`).
- The event detail page shows times without " UHR", unlike the list cards: `components/modules/event.tsx › getTime` is called with `de-DE`, which adds no suffix.
- The unfiltered event list asks for no lower date bound, so it does not filter out events that are over: the API unpublishes an event once none of its dates is today or later (`components/modules/events.tsx › ModuleComponentEvents`, `test/events/event-list.test.tsx › event list: German the unfiltered list sends no lower date bound: the API unpublishes events without a date from today on`).

## Owner questions

None open.
