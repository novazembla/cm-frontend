# CultureMap frontend architecture

The public website of CultureMap, a culture map of Berlin: a map of locations, event lists, tours, content pages and two forms where visitors suggest a location or an event, in German and English. It reads everything from the CultureMap API. The API, the admin app and the database live in the sibling repository `../cm-monorepo` ("the monorepo"); this repo holds only the website.

## The parts

| Part | Path | Role |
|---|---|---|
| Pages | `pages/` | Next.js **pages router**. Each route file is thin: it calls a module's `getStaticProps`/`getStaticPaths` and renders the module's component inside a layout |
| Modules | `components/modules/` | One file per content area (`location.tsx`, `event.tsx`, `tour.tsx`, `tourStop.tsx`, `page.tsx`, `locations.tsx`, `events.tsx`, `tours.tsx`, `suggest-*.tsx`, the embed modules). A module holds its GraphQL documents, its data loading and its component |
| App frame | `components/app/` | Layouts (`LayoutFull` with the map, `LayoutLight` without), header, mobile navigation, footer, quick search, the map component, tracking consent |
| UI and form parts | `components/ui/`, `components/forms/` | Cards, titles, multi-language values, images; form fields bound to react-hook-form |
| Providers | `provider/` | React contexts: site config, Apollo client, settings from the API, the map instance, the page a detail module shows (for the language switch), menu, scroll and quick-search state |
| Map | `services/CultureMap.ts` and `services/Map*.ts` | One `CultureMap` object wraps a maplibre-gl map: clustered and unclustered views, popups, highlights, tours, the user's location |
| Data | `services/apolloClient.ts`, `graphql/` | Apollo Client against `<NEXT_PUBLIC_API_URL>/graphql`; the shared settings query |
| Config | `config/index.ts`, `config/translations.ts` | Navigation, map defaults, the yup messages; reads the `NEXT_PUBLIC_*` environment |
| Texts | `public/locales/{de,en}/common.json`, `next-i18next.config.js`, `i18next.config.ts` | next-i18next; `npm run i18n:extract` collects keys |
| Theme | `theme/`, `styles/fonts.css` | Chakra UI system plus the font faces |
| Server routes | `pages/api/preview.ts`, `pages/api/sitemap/[file].ts`, `next.config.mjs` | Preview mode entry; sitemap files proxied from the API (rewrites in `next.config.mjs`) |
| Tests | `test/`, `vitest.config.mts`, `scripts/test/` | Vitest in jsdom; how to run and extend them: `docs/testing/README.md` |

Stack: Next.js (pages router), React, Chakra UI, Apollo Client, maplibre-gl, next-i18next, react-hook-form with yup, axios for uploads. Dev server and builds run on Turbopack. The versions are in `package.json`.

## The map

`services/CultureMap.ts` imports the maplibre-gl library by name (the package is ESM only and has no default export) and, at module load, points the library to its worker file with `setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url))`; the bundler serves the worker, no copy lives in `public/`. The module loads on the server too (the singleton builds its popup during render), which works because the library only touches the browser when the map is created. The map is created in `components/app/Map.tsx` when the page mounts; if the constructor throws (no WebGL2), the notice stands in the map area and the page goes on. Feature properties `title` and `slug` reach the handlers as objects, and the cluster methods of the `GeoJSONSource` return Promises.

## Routes and languages

- German is the default locale and has no prefix; English pages live under `/en/…` (Next.js i18n routing, `next-i18next.config.js`).
- **Most routes exist twice, once per language name:** `karte/` and `map/`, `ort/` and `location/`, `veranstaltung/` and `event/`, `veranstaltungen/` and `events/`, `touren.tsx` and `tours.tsx`, `seite/` and `page/`, `ort-vorschlagen.tsx` and `suggest-a-location.tsx`. The two files of a pair call the same module. A change to one route file usually needs the same change in its twin.
- `veranstaltung-vorschlagen.tsx` (suggest an event) has no English twin; the main navigation hides links that have no path for a language (`config/index.ts`).
- Navigation links are per language in `config/index.ts` (`appConfigMainNav`, `appConfigFooterNav`).

## Data path

1. **Build and revalidation:** pages use `getStaticProps` (and `getStaticPaths` with `fallback` for detail and filter pages). They query the API with `getApolloClient()` and return `revalidate`, so Next.js re-renders them in the background (incremental static regeneration). `next build` therefore talks to the API named in the environment.
2. **Every page also loads `frontendSettings`** (taxonomies, term colours, texts) and passes it to `_app.tsx`, which puts it into `SettingsContextProvider`. The app shell expects it.
3. **In the browser:** lists, filters, quick search and the forms query the API through the same Apollo client (`useQuery`, `useLazyQuery`, `useMutation`). The map loads the GeoJSON feed and the map style (`NEXT_PUBLIC_MAP_JSON_URL`). A filtered map asks the feed again with the filter, for its event pins only; the locations of a filtered map come from the list's own ids query. Image uploads in the suggestion forms go to the API's REST upload route with axios.
4. **Preview:** the admin app asks the API for a sealed ticket (`previewTicket`) and posts it as the form field `ticket` to `POST /api/preview`, so no token appears in an address. The route first checks the `Origin` header against `PREVIEW_ORIGIN` (the admin app's origin) and answers 403 for anything else, so another site cannot put a visitor into preview mode with its own ticket. The route opens the ticket with `PREVIEW_KEY` (`utils/previewTicket.ts`: AES-256-GCM, the format is in `docs/rules/contract.md`); a ticket that fails to open or has expired answers 401, any method but `POST` answers 405. A good ticket turns on Next.js preview mode with the token as preview data and answers 303 to the path in the ticket (to `/` when it is not a path on this site, printable ASCII only). The detail modules then send the token as `authorization: Bearer …` with their read, so the API returns unpublished content. A token the API does not accept (expired, revoked, wrongly signed or unreadable) reads as an anonymous caller, so a published page is served and a draft answers not found. Should the API still refuse it (an `UNAUTHENTICATED` error and no data), `queryForBuild` throws and the page answers 500 for as long as the preview data lives.

**Apollo client policy:** the hooks (`useQuery`, `useLazyQuery`, `useMutation`) and `ApolloProvider` are imported from `@apollo/client/react`; everything else comes from `@apollo/client`. Watched queries use `errorPolicy: "all"`, so a failing request, a GraphQL `errors` answer included, sets `error` and the page shows its message. Every read while a page is built goes through `queryForBuild` (`services/queryForBuild.ts`): it calls `client.query` and throws on any `error` of the result, whether network, HTTP status or GraphQL `errors`, so Next.js answers 500 and keeps the page it has; otherwise it returns `data`. A detail page whose answer has no data and no error is still `notFound`. The one exception is the API's not-found answer for an unknown or unpublished slug: no data and GraphQL errors that all carry `extensions.code` `NOT_FOUND`. `queryForBuild` returns the empty data for it, so the detail pages answer 404 (`revalidate: 240`); any other error, also next to a `NOT_FOUND` one, throws. Pages that are prerendered at build time (the homepage, the 404 and 500 pages, the list, map, suggestion and embed pages) fail `next build` when the API answers with an error. A slug page rendered on demand answers 500 on an API error and keeps the page it already has. Pages that need only the settings use `settingsStaticProps` (`services/staticProps.ts`): the settings, the translations and `revalidate` next to `props`, plus extra page props (the 500 page adds `errorStatus`). The 500 page alone passes `revalidate: false` and keeps the page of the build: a 500 page that Next.js renders again at run time can carry the error in its data, and the browser then replaces it by the framework's plain error page. `MapContextProvider` renders without settings, with an empty reduced-visibility list. The client sends `Accept: */*`, and lazy queries start through `ignoreAbort`, because a run that is replaced or unmounted rejects with an `AbortError` that is not an error. The cache does not normalise `SearchResultItem` (`keyFields: false`): the `id` of a quick search result is a table id that a location and an event can share, so keyed by it the two would be merged into one and a row would show the other's title and link.

## The app shell

`pages/_app.tsx` wraps every page: `appWithTranslation` → `ConfigContextProvider` → `AppApolloProvider` → `ChakraProvider` (theme) → `SettingsContextProvider` → `MapContextProvider` → `LanguageSwitchContextProvider` → the page's `getLayout`. When the browser has taken over the prerendered 500 page (props marked `errorStatus: 500`) of a failed slug page, the router hands those props to the route of the address; `_app` then keeps rendering the 500 page's component. `LayoutFull` renders the map next to the content; the map itself is created only when the map component mounts (`CultureMap.init`), because it needs WebGL. With `NEXT_PUBLIC_TEST_HOOKS=1`, `CultureMap.init` turns the map's fades off and exposes a test probe, `window.cmMapProbe`, that lets the page tests read the map and set its camera. The value is inlined at build time, so a production build must never set it; only the page-test server does.

## Relation to the monorepo

- **The API is the only data source** and is not in this repo. Its rules (who sees what, the preview token, CORS, error codes) are in the monorepo's `docs/rules/`.
- **The monorepo pins this repo's GraphQL documents.** Its script `scripts/test/record-frontend-documents.mjs` reads every GraphQL document in this repo (read-only) into a committed fixture, and a contract test there checks it. A changed query here therefore shows up as a contract difference there (`docs/rules/contract.md`).
- **Deploy:** `scripts/cm_frontend_deploy.sh` in the monorepo, run by hand on the host: pull, `npm ci`, `next build`, swap the build folder into place, restart the site under monit.

## Adding a page or feature

1. Put the data loading and the component into a module in `components/modules/` (copy the closest existing one).
2. Add the route file, and its twin for the other language if the page has one, with the right layout.
3. Load `frontendSettings` and the translations in `getStaticProps`, like the other pages. The pages router imports come from `next-i18next/pages` and `next-i18next/pages/serverSideTranslations` (the package root is the app router's).
4. New texts: keys in both `public/locales/*/common.json` (`npm run i18n:extract`).
5. Navigation: `config/index.ts`.
6. A new or changed GraphQL document is a contract change for the API (`docs/rules/contract.md`).
7. Tests: `docs/testing/README.md`. Before handing over: `npm run verify:step`.

## Code rules

- **No planning IDs in production code.** Production code (everything outside `test/`, `scripts/` and `docs/`) names no bug, plan, step or decision IDs. Comments explain the reason in plain words. In tests, bug IDs appear only in `[BUG]` titles.
- **Lint.** Biome lints all code, `test/` and `scripts/` and the root config files included, except recorded fixtures (`npm run lint`, which fails on warnings; `npm run lint:fix` applies safe fixes). The result must be 0 errors and 0 warnings. Next.js does not lint during `next build`.
- **Format.** Biome formats the same files as it lints (`npm run format` writes, `npm run format:check` checks; `npm run lint` runs the check too), with the settings in `biome.json`; Markdown is not formatted. A pre-commit hook in `.githooks/` runs `biome check --staged`; `npm install` points `core.hooksPath` at it through the `prepare` script. `.git-blame-ignore-revs` lists the reformat commit (`git config blame.ignoreRevsFile .git-blame-ignore-revs` to use it locally).
  - **Rule sets** (`biome.json`): Biome's `recommended` preset with the `react`, `next` and `test` domains, plus the project's own rules on top: the rules carried over from the former ESLint setup, the promise rules `noFloatingPromises` and `noMisusedPromises`, and the bug guards `useThrowOnlyError`, `noUnusedExpressions`, `noLoopFunc` and `noExtendNative`, which the monorepo runs as well. `biome.json` lists only what the preset does not give: rules outside it, rules with options, and rules raised from `info`. Every finding blocks, as the gate fails on warnings. `noExplicitAny` holds everywhere, tests included. `.d.ts` files may use namespaces, and `test/` may export helpers next to components. The JavaScript files (`.mjs`, `.js`, `.cjs`) also run `noUndeclaredVariables`, as no compiler checks them.
  - **React Compiler checks run in lint, not in the build.** `useReactCompiler` (infer mode) and the React domain's checks run on app code; `noComponentHookFactories` is off for `test/`, where helper components are declared once per test. `reactCompiler` stays off in `next.config.mjs`. The compiler rule is a Biome nursery rule: a finding that is plainly wrong gets a `biome-ignore` that says so.
  - **Exceptions.** Only for Next.js shapes and named app exceptions; narrow a rule's options before turning it off, and name a file, not a folder. Today: `pages/**` exports only `getStaticProps` and `getStaticPaths` next to the component (`useComponentExportOnlyModules`); `next-i18next.config.js` stays CommonJS because `next-i18next` loads it with `require` (`noCommonJs` off for that file); `components/ui/SafeHtml.tsx` may use `dangerouslySetInnerHTML`. The Yup schemas `components/modules/suggest-event.schema.ts` and `suggest-location.schema.ts` use Yup's `then` key (`noThenProperty` off). Tests that mock a class with a `Proxy` return it from the constructor (`noConstructorReturn` off in those test files). The screenshot CSS in `test/browser/visual/` needs `!important` to win over the page's styles (`noImportantStyles` off). `components/ui/TrimmedTextWithBottomEdge.tsx` measures laid-out text with `innerText`, its test mirrors that, and the Playwright helpers `test/browser/map/helpers.ts` and `test/e2e/helpers.ts` call the locator's own `innerText()` (`useDomNodeTextContent` off for those). Anywhere else, fix the code, or put `// biome-ignore lint/<group>/<rule>: <reason>` on the one line, with the reason in plain words. `biome.json` cannot hold comments, so the reason for each override is here.
- **HTML from the API goes through `SafeHtml` or `SafeHtmlMultiLang`** (`components/ui/`), which clean it with `utils/sanitizeHtml.ts`; `SafeHtml` is the only file with `dangerouslySetInnerHTML` (Biome's `noDangerouslySetInnerHtml` is on, with the file-scoped override named under Lint). The site's own markup (the missing-translation notice, `replace` values) is added after the cleaning and is built from escaped parts (`escapeHtml`). A link target from the API goes through `getSafeHref`.
- **TypeScript.** `strict` with `noImplicitAny`: no value is `any`, written or implied. API data is typed by hand in `types/api.ts` (one data and variables type per document; no codegen), page and card props in `types/props.ts`; the JSON fields the code reads deep come in as `unknown` and go through the readers in `utils/apiJson.ts`. A cast on API data needs a guard right before it. The compiler is the native one, which has no JavaScript compiler API: Next.js runs it as a command-line check during `next build`, and no tool in the tree may need the API. Paths use `"~/*": ["./*"]` without `baseUrl`. Vitest compiles JSX through Vite's Oxc transform (`oxc.jsx` in `vitest.config.mts`).

## Where to look

| Topic | Start here |
|---|---|
| App shell and providers | `pages/_app.tsx`, `provider/` |
| A detail page end to end | `pages/ort/[slug].tsx` → `components/modules/location.tsx` |
| Lists and filters | `components/modules/locations.tsx`, `events.tsx` |
| Map | `components/app/Map.tsx`, `services/CultureMap.ts` |
| Forms | `components/modules/suggest-location.tsx`, `suggest-event.tsx`, `components/forms/` |
| Embeds | `pages/embed/`, `components/modules/*Embed*.tsx` |
| Config and environment | `config/index.ts`, `next.config.mjs`, `.env.example` |
