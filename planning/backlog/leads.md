# Backlog: leads

Status: backlog, not planned. Loose ends that closed rounds left behind, each with enough context to pick it up without the round's record. A lead moves into a round's plan, or into another backlog file, when it is scheduled; it is deleted here when it is done or dropped. The full record of the round named in each heading is under its `round/*` tag (`docs/rounds.md`).

## From `next-16` (Next 16 and React 19, lint on Biome)

### Lint: checks lost in the move from ESLint to Biome
- **Context:** the round replaced ESLint (`next/core-web-vitals`) with Biome at a rule set equal to the old checks, scoped to `pages/` and `components/`. Biome has no rule for 21 of the checks that were on, so they are not checked today.
- **The lost checks:** `react/no-unescaped-entities`, `react/display-name`, `react/no-deprecated`, `react/no-find-dom-node`, `react/no-is-mounted`, `react/require-render-return`, `react/jsx-uses-react`, `react/jsx-uses-vars`, `import/no-anonymous-default-export`, the Next rules `no-html-link-for-pages`, `no-typos`, `no-duplicate-head`, `no-assign-module-variable`, `no-css-tags`, `no-page-custom-font`, `no-title-in-document-head`, `no-styled-jsx-in-document` and `no-script-component-in-head`, the Google Analytics script rule (only a nursery rule in Biome, left off), and `jsx-no-undef` (typecheck covers it).
- **Where it goes:** any tooling step. Round `lint` brought in the monorepo rule set over the whole repo, which replaces most of them; nobody has listed the ones it does not yet. List them and decide per check whether a review rule or nothing replaces it.

### Rig: the `ANALYZE` variable is dead
- **Context:** the bundle analyser plugin left `next.config.js` (Next 16 has `next analyze`, which `build:analyze` now runs). The rig still sets `ANALYZE: "false"` in the environment of its builds and dev servers: `playwright.config.ts`, `test/e2e/playwright.config.ts`, `scripts/test/run-build.mjs`. Nothing reads it.
- **What to do:** remove the three lines. Harmless; tooling round or any rig step.

### Rig: the recording API's clock preload inherits `Date.parse` and `Date.UTC`
- **Context:** `scripts/test/record-clock-preload.cjs` (loaded into the monorepo's API when the world is recorded, not into Next) gives its offset `Date` the statics through `Object.setPrototypeOf`. The page tests' preload had the same shape and broke on Next 16, which copies only the global `Date`'s own properties (`Date.parse is not a function` in the dev server). The page-test preload now defines them as own properties.
- **What to do:** nothing while the file is loaded only into the API. If it is ever loaded into a Next process, define `parse`, `UTC` and `now` as own properties first.

### Rig: the dev-server guard does not see `next start`
- **Context:** `scripts/test/next-holders.mjs` finds a running Next on a dist folder through the locks that `next dev` and `next build` take (Next 16 moved them under `<distDir>/dev/lock` and `<distDir>/lock`). `next start` takes no lock, so a production server on the same folder goes unseen. The guard it replaced (the old `trace` file) had the same gap.
- **What to do:** if it ever bites, add a port check for the known server ports. Low priority: no round script runs `next start`.

### Deploy: three settings and one dependency for the owner
- **Context:** the round kept deploy builds as they were on Next 14; these are the places where Next 16 offers a different default.
  - `experimental.agentUpgrade: false` in `next.config.js`: Next 16's default asks the npm registry for security advisories during every build. Test builds must not reach the network, and Next 14 deploy builds made no such request. Whether deploy builds should run the check (for example through an environment switch) is open.
  - `agentRules: false`: otherwise `next dev` writes an `AGENTS.md` into the repo root when it detects a coding agent. Keep it off unless the repo wants Next's agent file.
  - The dev-tools badge: `next dev` draws it into every page. The screenshots hide it; `devIndicators: false` would remove it for developers too. Owner's taste.
  - `sharp` is now a transitive dependency of `next` (for `next/image`). The deploy host must be able to install it, and Next needs Node 20.9 or newer.

### Site: two observations from the tests-first step, not recorded as bugs
- **No canonical link on the home page:** the place and tour pages emit one (the place's points to a tour address, a known bug of its own); the home page emits none, in either language. Whether that is wanted is a rule question for `docs/rules/site.md`. If the owner says it should have one, it becomes a `[BUG]` entry under the bug policy.
- **`pages/robots.txt` looks dead:** the site serves `public/robots.txt`, which wins for `/robots.txt`. Check whether anything reaches the page route; if not, delete it (fallow did not report it in round `lint`, so check it by hand).

### Checks by hand that the round could not make
- **Pages to look at on a production build** (`next start` of a test build, never against `.env.local`): home in German and English (hero, cards, map), a place and a tour detail page (images and the icons from `components/ui/SVG.tsx`, which are now files under `/_next/static/media` rather than inlined), the footer logos, the event suggestion form, and the embed creators. The screenshots cover these on `next dev` only.
- **`next dev` by hand:** whether the dev overlay or the version check bothers anyone.
- **e2e baselines:** the e2e tests first ran on Next 16, against a monorepo staging that already had graphql 17; there is no e2e run on Next 14 or against graphql 16 to compare with.

## From `deps` (Apollo 4, forms, i18n, TypeScript 7, maplibre 6)

The owner decided the round's open points on 2026-11-27 (screenshots, spiderfy, react-icons, the email check, the notice without WebGL2, the cluster zoom); round `deps-2` carries them out. What is left:


### Errors: what the round left open
- **Not verified:** a non-2xx API answer that carries both `data` and `errors` now rejects (`ServerError`) and the build keeps the old page; under Apollo 3 it resolved. It matters only if the API answers that way; check with the monorepo.

### Bluesky profile links in the suggestion forms
- **Context:** the share button moved from X to Bluesky in `deps-2`. Places (and events) still carry a Twitter profile link: `socialMedia.twitter`, entered in the location suggestion form (`components/modules/suggest-location.tsx`, routes `/ort-vorschlagen` and `/suggest-a-location`) and shown on the place page (`components/modules/location.tsx`). The owner wants suggestions to offer Bluesky instead.
- **What it needs:** `socialMedia` is untyped JSON in the API, so no GraphQL document changes, but the admin app's location form (monorepo, `apps/backend/src/modules/Locations/forms/ModuleForm.tsx`) has a fixed Twitter field and no Bluesky field: a `socialMedia.bluesky` sent by the site would be stored but not editable there. Plan it with the monorepo: the admin field first, then the site's form field (`bluesky`, a URL like the other links) and a Bluesky line on the place page (and the event suggestion form if it gets social links). Existing Twitter links keep showing.

### For the monorepo (report there, not here)
- Its fixture `packages/api/test/fixtures/frontend/documents.json` differs from this repo's documents only by graphql 17's printing; it needs re-recording.
- `scripts/test/record-frontend-documents.mjs` walks build folders other than `.next` and fails on a minified chunk (its skip list should cover `.next*`), and fails on `test/pages/previewMatrix.ts`.

### Checks by hand that the round could not make
- **Pages to look at on a production build**, all on maplibre 6: `/karte` and `/en/map` (pins, clusters, a cluster click, the same-address spiderfy and its leg popups on desktop and phone, popups after a language switch); a tour (stop numbers, route); an embed map inside another site; both suggestion forms (messages, an email with a leading dot refused, the thank-you text); a list with load-more and the quick search; a browser with WebGL switched off (the notice).
- **Deploy:** `npm ci` (the lockfile changed a lot: TypeScript 7 native binaries, vite 8). npm warns that the install scripts of `esbuild` and `maplibre-gl` are not allowed; neither needs its script.

## From `joint-1` (venue address, Bluesky, card text, accessibility inheritance, form limits)

### API: no length limit on suggestion text
- **Context:** the suggestion forms limit the descriptions to 2000 characters and the event's organiser and address to 500 (`docs/rules/site.md`, suggestion forms), but the API stores any length; a direct request can send more.
- **What to do:** a monorepo question; if the API gets limits, they must match the site's (the site's yup schema and `FieldTextArea` counter stay the visitor-facing check).

### Venue page: social links built as an HTML string
- **Context:** `components/modules/location.tsx` builds the social links (now with Bluesky instead of Twitter) as an HTML string, as FE-709 and FE-710 record. The Bluesky link uses the same template.
- **What to do:** fixed with FE-709/FE-710.

### `FieldTextArea` watches by `name`, registers by `id`
- **Context:** `components/forms/FieldTextArea.tsx` counts the characters of the value it watches by `name` but registers the field by `id`. Every caller passes the same value today; a caller with different values would show a counter of the wrong field.
- **What to do:** use one of the two, in a forms step.

### Test world: two answers changed with the seed and are not pinned
- **Context:** the re-record from the monorepo seed at `joint-1` dropped the venue without coordinates from the map data, and the embed's answer for an empty id list is now an error. No test broke on either.
- **What to do:** a test round pins both, or asks the monorepo whether the seed should keep a venue without coordinates.

### Order of events and dates
- See `planning/backlog/event-order.md` (FE-110).

## From `ics` (calendar export)
- **FE-3502:** "Alle anzeigen" under a list of more than 10 dates should be a button (`components/modules/event.tsx`, shared by both route twins); entry in `docs/known-bugs/events.md`.
- **Times in the visitor's time zone:** the event pages show times in the browser's zone (`getTime`, `toLocaleDateString`), so a visitor outside Germany sees local times. Is that intended? An owner question.
- **Calendar file nits:** the entry's `URL` is not percent-encoded (slugs are ASCII today); no test asserts that the blob address is revoked; an event without `id` would give a UID starting with "-"; `ORGANIZER` is left out on purpose; folding at exactly 10 or 11 dates is not pinned.
- **English select-all name:** "Select all dates" could start with the visible word ("All dates").
- **Not tried:** real imports in Outlook, Apple Calendar, Google Calendar and in-app browsers; VoiceOver and NVDA on the dialog.

### Event place: places that still read the free-text address
- **Context:** the event page, the list and the venue page read the full address and own place (round `event-place`). Not changed: `utils/ics.ts` and `components/modules/eventIcsExport.tsx` still put `address` into the calendar file, so an event with only a full address has no place there. The inline event links in `components/ui/ListedEvent.tsx`, `components/ui/CardEvent.tsx` and `components/ui/QuickSearchItem.tsx` build their paths by hand and could use `utils/detailPath.ts`.
- **What to do:** the ics file should take the formatted full address (and the own point as geo) first; the links can move to `detailPath`.

### Event place: map details (round `event-place`)
- **Context:** the event page takes its highlight colour from the event's pin in the map's data, once that data is there; until then it shows the venue colour. A spider leg of a mixed cluster moves the map to the cluster's point, not to the leaf's own point (the legs carry only the leaf's properties). The monorepo's dev seed has no event with an own place, so the recorded world shows none; own-place cases are hand-written per test.
- **What to do:** add an own-place event to the monorepo's dev seed and re-record; pass the leaf's own point to the spider legs.
- **Mouse popup navigates twice:** in `services/MapPopup.ts › show`, a click on the popup's link also bubbles to the popup body, so `onMapPointNavigate` runs twice (two `router.push` to the same path, from before the round; since `event-place` also two pans for an event). Stop the link's click from reaching the body.

## From `bugs-1` (bug fixes)

### Next.js: `/500` is not an error route for the router
- **Context:** Next's router check `isErrorRoute` covers `/404` and `/_error` but not `/500`; after hydration it handed the 500 page's props to the failed slug route (the cause of the old "Application error" on detail pages). The site works around it (`pages/500.tsx` marks its props, `_app` keeps the first component).
- **What to do:** report it upstream; drop the workaround when Next fixes it.

### Rig: a page-test build older than five minutes serves `/500` without the shell
- **Context:** with `CM_PAGE_SERVER_SKIP_BUILD=1` on a build older than 300 s, the revalidated `/500` rendered "Internal Server Error" without the banner; a fresh build does not. The gates never see it (the main pass ends within 300 s of its build).
- **What to do:** probe whether a revalidated `/500` breaks in production too (report first; a bug only if it does).

### Build-time reads: gaps in the NOT_FOUND tests
- **Context:** an API answer whose GraphQL errors are all `NOT_FOUND` is a 404 (`docs/architecture.md`). Only stubs prove that `extensions.code` survives Apollo's `CombinedGraphQLErrors`; the draft slugs are not among the cases; a preview read with an expired token may answer another code (for example `UNAUTHENTICATED`) and then gives a 500.
- **What to do:** one real-client test against the recorded world, the draft slugs as cases, and an owner decision on the expired-token answer.

### Site: observations not yet recorded as bugs
- `pages/index.tsx › Home`: a card whose place has no coordinates still pans the map (to nothing).
- `services/CultureMap.ts › CultureMap.init`: the `.catch` for a failing `/geojson` also catches an error thrown while a good answer is processed, and then empties the map.
- `components/app/Map.tsx`: after a brief geolocation error the position watch keeps running while the button shows "off".
- `components/app/UserTracking.tsx`: on portrait phones the consent banner pushes overflowing content up, where it cannot be scrolled to.
- `components/modules/locationsEmbed.tsx` calls `setView` directly (the shape of FE-909).
- **What to do:** check each with a test; a confirmed one becomes a `[BUG]` entry under the bug policy.

### Forms: a submit during an image upload shows nothing
- **Context:** the location and the event suggestion forms no longer send while an image is still uploading, so the image is not lost. A click on the submit button then does nothing visible: no message, and the button stays enabled. The owner chose to add a hint or a disabled button.
- **What to do:** while an upload runs, either disable the submit button with a short reason, or show a message on submit ("Das Bild wird noch hochgeladen" / "The image is still uploading"), in both forms (`components/modules/suggest-location.tsx`, `components/modules/suggest-event.tsx`; the upload counter is `activeUploadCounter`). Texts in both locale files; a jsdom test per form that a submit during an upload sends nothing and tells the visitor why. Check the form screenshots.

### Safe sinks: follow-ups (round `cluster-zoom`)
- `components/ui/SafeHtmlMultiLang.tsx` repeats the condition of a missing translation from `hooks/useAppTranslations.ts › getMultilangHtml`; let the hook return the notice apart, and use it in both.
- `utils/sanitizeHtml.ts › skipContent`: a void `<embed>` or `<frame>` drops everything after it, now on every description; pin it with a unit test, then decide whether only the tag goes.
- Absolute links to the site's own host get `target="_blank"` from the cleaner; the click handling routes them in the page, but before hydration and for crawlers they open a new tab as `nofollow`. Rewrite own-host links to site paths in the cleaner (it would need the host) or accept.
- **What to do:** each with a jsdom test first.

## From `lint` (strict Biome lint, React Compiler checks, fallow, Biome format, Turbopack coverage)

### Lint: follow the monorepo
- Biome is on 2.6.9 here and on 2.6.8 in the monorepo; fallow is on 3.48.0 in both (3.50 exists). Bump them together so both repos read the same configs the same way.

### React Compiler: turn it on in the build
- The checks run in lint only; `reactCompiler` is off in `next.config.mjs`. The remaining `useReactCompiler` ignores are listed in the round's handover (`round/lint`). The cluster-switch effect in `components/modules/locations.tsx › setCurrentMapView` is the one the handover put to the owner as an app exception. Turning the compiler on is a behaviour change that needs a full gate and a visual run.

### Monorepo: the frontend document fixture
- The page document's `file` field moved to `components/modules/pageQuery.ts`; the monorepo re-records `packages/api/test/fixtures/frontend/documents.json` after `fix/linting` merges. Report there, not here.
