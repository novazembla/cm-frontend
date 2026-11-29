# Backlog: leads

Status: backlog, not planned. Loose ends that closed rounds left behind, each with enough context to pick it up without the round's record. A lead moves into a round's plan, or into another backlog file, when it is scheduled; it is deleted here when it is done or dropped. The full record of the round named in each lead is under its `round/*` tag (`docs/rounds.md`).

The list was rebuilt on 2026-11-29 from a read of the code (no tests run): leads that were done or obsolete were removed and duplicates were merged. Each lead was checked against the code on `staging` unless the lead itself says it was not checked or needs a browser. Leads are ordered by score, highest first.

**Score:** 5 = do it in the next round; 4 = real visitor impact and cheap, plan soon; 3 = worth a slot in a round of its area; 2 = small, latent or waits for a decision; 1 = a note, take it along when the file is touched anyway. **Kind:** bug candidate (record under the bug policy before fixing), owner question, hand check, test gap, refactor, rig, deploy, monorepo, upstream.

- **[4] Calendar export: no place for events that have only a full address or their own place** (bug candidate; from `ics` and `event-place`)
  - **What:** `utils/ics.ts › locationOf` builds `LOCATION` from the free-text `event.address` and the venues' addresses. `components/modules/eventIcsExport.tsx` passes only `event?.address`. `fullAddress` and the event's own point are not used, although the event page shows them (`components/modules/event.tsx` reads `fullAddress`). Since `event-place` the event suggestion form has no free-text address. So a new event with only a full address, or with its own place, exports with no venue, or with no place at all.
  - **To do:** first record the bug under the bug policy. Then the file takes the formatted `fullAddress` first, with the own point as `GEO`, and falls back to `address`.
  - **Why this score:** it affects every visitor who exports such an event, and new events go this way by default. The fix sits in one module with good unit tests (`test/events/ics.test.ts`).

- **[4] Suggestion forms: a submit during an image upload shows nothing** (owner decided; from `bugs-1`)
  - **What:** `components/modules/suggest-location.tsx` and `components/modules/suggest-event.tsx` return early from the submit while `activeUploadCounter > 0`. There is no message, and the button stays enabled. The owner chose to add either a hint or a disabled button.
  - **To do:** while an upload runs, either disable the submit button with a short reason, or show "Das Bild wird noch hochgeladen" / "The image is still uploading" on submit. Do this in both forms, with the texts in both locale files. Add a jsdom test per form that a submit during an upload sends nothing and tells the visitor why. Check the form screenshots.
  - **Why this score:** a visitor who sees no reaction will retry or give up on the suggestion. The owner has decided, so it is small and ready to build.

- **[3] Map popup: a click on "View …" navigates twice** (bug candidate; from `event-place`)
  - **What:** in `services/MapPopup.ts › show` (mouse branch), the link's click handler calls `navigate()` without `stopPropagation`. The click bubbles to `containerElem`, whose own click handler calls `navigate()` again. The result is two `router.push` calls to the same path and, for an event, two map pans. The touch branch has no container handler.
  - **To do:** record the bug, then stop the link's click from reaching the body.
  - **Why this score:** confirmed by reading the code and a one-line fix. Visitors barely notice it, but a double pan can fight with the map moves that `cluster-zoom` made strict.

- **[3] Event times: Berlin time or the visitor's zone?** (owner question; from `ics`)
  - **What:** the event page and the lists format times with the browser's zone (`toLocaleDateString` and similar in `components/modules/event.tsx`). The map popup (`docs/rules/site.md`: "in Berlin time") and the calendar file use Berlin time. A visitor outside Germany therefore sees two different times for the same event.
  - **To do:** an owner decision, written into `docs/rules/site.md`. If the answer is Berlin, the event page and the lists become a bug.
  - **Why this score:** few visitors are abroad, but the site contradicts itself today, and a single decision settles it for every page.

- **[3] Build-time reads: error answers not proven against a real client** (test gap and owner/monorepo question; from `bugs-1` and `deps`)
  - **What:**
    - An API answer whose GraphQL errors are all `NOT_FOUND` gives a 404. Only hand-made `CombinedGraphQLErrors` stubs prove this (`test/pages/backend-errors.test.ts`), and the draft slugs are not among the cases.
    - A preview read with an expired token may answer another code (for example `UNAUTHENTICATED`) and then gives a 500.
    - Under Apollo 4, a non-2xx answer that carries both `data` and `errors` rejects with `ServerError`, and the build keeps the old page. Nobody has checked whether the API ever answers that way.
  - **To do:**
    - One real-client test through the build-time read against the recorded world, with a NOT_FOUND slug and a draft slug.
    - An owner decision on what the expired-token answer should give.
    - A question to the monorepo about non-2xx answers with data.
  - **Why this score:** a wrong 404 or 500 decides what crawlers and preview users get. The facts are mostly known, so the work is a test and two questions.

- **[3] Deploy: open points of the Next 16 and deps upgrades** (deploy and owner question; from `next-16` and `deps`)
  - **What:**
    - `next.config.mjs` sets `experimental.agentUpgrade: false`, so deploy builds skip Next's advisory check against the npm registry. It is open whether deploy builds should run it, for example through an environment switch.
    - `devIndicators` is not set, so `next dev` draws its badge for developers. Whether to keep it is the owner's taste.
    - `sharp` is now a transitive dependency of `next` (for `next/image`), and the deploy host must be able to install it.
    - After the large lockfile change, `npm ci` on the host may still warn about `maplibre-gl`'s install script, which it does not need. `allowScripts` in `package.json` now covers `esbuild`.
  - **To do:** at the next deploy, check that `npm ci` and `sharp` install on the host, and decide the two settings.
  - **Why this score:** a failing `sharp` would break images on the live site. It is cheap, but it can only be checked on the deploy host.

- **[3] Calendar export and dialog: real imports and screen readers not tried** (hand check; from `ics`)
  - **What:** no exported file has been imported into Apple Calendar, Google Calendar, Outlook or an in-app browser. VoiceOver and NVDA have not been run on the export dialog.
  - **To do:** import one file with a timed date and one with an all-day date into each app. Do one VoiceOver pass on the dialog.
  - **Why this score:** this is the only feature whose result depends on outside software, and unit tests cannot prove the import. It takes an hour by hand.

- **[2] Geolocation: after an error the button shows "off" but the watch runs on** (owner question; from `bugs-1`)
  - **What:** `components/app/Map.tsx › geolocationError` resets the button and the dot but keeps the position watch on purpose (a code comment says a short error must not end it). The next position draws the dot again while the button says "off".
  - **To do:** the owner chooses. Either `clearWatch` on error, or keep the button on while the watch runs. Then add a jsdom test.
  - **Why this score:** visitors see a confusing state, and the watch uses battery. The current behaviour is deliberate, so it waits for a decision.

- **[2] Embed: `locationsEmbed.tsx` sets the map view directly, the shape of FE-909** (bug candidate; from `bugs-1`)
  - **What:** `components/modules/locationsEmbed.tsx` calls `cultureMap?.setView(...)` directly. The list page lost its view after a filter in this shape until `cluster-zoom` fixed FE-909.
  - **To do:** a page test that the embed keeps its view after a filter. If it fails, record the bug.
  - **Why this score:** if real, it affects every embed on partner sites. It is unproven, and `planning/backlog/embed-event-category.md` will touch the same file, so check it there.

- **[2] Consent banner on portrait phones** (bug candidate, needs a browser; from `bugs-1`)
  - **What:** the observation was that the banner in `components/app/UserTracking.tsx` pushes overflowing content up, where it cannot be scrolled to. The box has `overflowY="auto"` and a fixed height, so the code alone does not settle it.
  - **To do:** a page test or a screenshot at a small portrait phone size with the long text. Then either record the bug or drop the lead.
  - **Why this score:** if real, every first visit on a phone shows the banner. The code suggests the content can scroll, so the lead is probably weak.

- **[2] Map feed: the `.catch` in `CultureMap.init` also catches processing errors** (bug candidate; from `bugs-1`)
  - **What:** in `services/CultureMap.ts › init`, the fetch of `/geojson` ends in `.catch(fallBackToEmptyData)`, and that catch also covers `response.json()` and the feature filtering. A throw while a good answer is processed empties the map with no trace.
  - **To do:** narrow the catch to the request and its parse, and let processing errors surface.
  - **Why this score:** the only path left is a throw from filtering a feed that has already been checked, which is unlikely. It is hardening, not a visible bug.

- **[2] Map spider legs pan to the cluster's point, not the leaf's own point** (bug candidate, not checked; from `event-place`)
  - **What:** the legs of a mixed cluster carry only the leaf's properties, so a click moves the map to the cluster's point. For an event with its own place, that is not where the event is.
  - **To do:** check it in the spider code in `services/CultureMap.ts`, then pass the leaf's own point to the legs.
  - **Why this score:** this check did not read the spider code. The offset is small because the legs sit around that point anyway.

- **[2] Home page has no canonical link** (owner question; from `next-16`)
  - **What:** the place, tour, event and list pages emit a canonical link. `pages/index.tsx › Home` emits none, in either language. No rule in `docs/rules/site.md` covers it.
  - **To do:** an owner decision. If the home page should have one, write the rule and record a `[BUG]`.
  - **Why this score:** it only matters for duplicate addresses such as tracking parameters, so the risk is low. One decision settles it.

- **[2] Safe HTML: absolute links to the site's own host open in a new tab** (owner question; from `cluster-zoom`)
  - **What:** `utils/sanitizeHtml.ts` gives every `http(s)` link `target="_blank"` and `rel="… nofollow"`. The page's click handling routes own-host links within the site, but before hydration and for crawlers they open a new tab as `nofollow`.
  - **To do:** accept it, or rewrite own-host links to site paths in the cleaner, which would need the host. Decide before writing a test.
  - **Why this score:** a minor SEO and no-JS effect.

- **[2] Calendar dialog: select-all name does not start with the visible word** (bug candidate, accessibility; from `ics`)
  - **What:** the visible label is "All" / "Alle", but the accessible name is "Select all dates" / "Alle Termine auswählen" (`public/locales/*/common.json`, `selectAll`). Speech-input users say the visible word (WCAG 2.5.3, label in name).
  - **To do:** make the name start with the visible word in both languages, for example "All dates" / "Alle Termine". Add a jsdom test of the name.
  - **Why this score:** a text change with a small, real accessibility gain, in both languages.

- **[2] Test world: two recorded answers are not pinned** (test gap; from `joint-1`)
  - **What:** since the re-record in `joint-1`, the map data has no venue without coordinates, and the embed's answer for an empty id list is an error. No test asserts either (`test/fixtures/world/world.test.ts` checks shapes only).
  - **To do:** pin both, or ask the monorepo whether the seed should keep a venue without coordinates.
  - **Why this score:** a seed change would go unnoticed, but no visitor is affected.

- **[2] `FieldTextArea` watches by `name` but registers by `id`** (refactor; from `joint-1`)
  - **What:** `components/forms/FieldTextArea.tsx` counts the value from `useWatch({ name })` but registers the field with `register(id, …)`. Every caller passes the same value today. A caller with different values would show the counter of the wrong field.
  - **To do:** use one key for both, with a test in which `id` and `name` differ. Do it in a forms step.
  - **Why this score:** latent, and a one-line fix.

- **[2] Event links built by hand instead of `detailPath`** (refactor; from `event-place`)
  - **What:** `components/ui/ListedEvent.tsx`, `components/ui/CardEvent.tsx` and `components/ui/QuickSearchItem.tsx` build event paths from the language and the route name by hand. `utils/detailPath.ts › detailPath` exists for this.
  - **To do:** move all three to `detailPath`.
  - **Why this score:** it removes copied code with a route-twin risk, and there is no visitor-visible change.

- **[2] Monorepo: the frontend document fixture still names the old file** (monorepo; from `lint`)
  - **What:** on the monorepo's `staging`, `packages/api/test/fixtures/frontend/documents.json` still records `pageQuery` under `components/modules/page.tsx`. The query lives in `components/modules/pageQuery.ts` since `lint`. The contract itself is unchanged.
  - **To do:** report it to the monorepo, which re-records the fixture. Delete this lead once it has done so.
  - **Why this score:** only the monorepo's contract check is affected, and the fix is theirs.

- **[2] API: no length limit on suggestion text** (monorepo; from `joint-1`)
  - **What:** the site limits descriptions and directions to 2000 characters and organiser and address to 500 (`docs/rules/site.md`). The monorepo's `EventSuggestionInput` and `LocationSuggestionInput` accept strings and JSON of any length.
  - **To do:** ask the monorepo. If the API gets limits, they must match the site's.
  - **Why this score:** only a hand-made request can send more, and the work is in the monorepo.

- **[2] React Compiler: turn it on in the build** (owner question and tooling; from `lint`)
  - **What:** the compiler checks run in lint only, and `next.config.mjs` has no `reactCompiler`. The remaining `useReactCompiler` ignores are in the `round/lint` handover. `components/modules/locations.tsx › setCurrentMapView` is the exception put to the owner.
  - **To do:** an owner decision. Turning it on changes behaviour and needs the full gate and a visual run.
  - **Why this score:** a possible performance gain with no reported need, and it costs a full round of checks.

- **[2] Next.js: `/500` is not an error route for the router** (upstream; from `bugs-1`)
  - **What:** Next's `isErrorRoute` covers `/404` and `/_error` but not `/500`. The site works around it: `pages/500.tsx` marks its props with `errorStatus`, and `pages/_app.tsx` keeps the first component. Tests cover the workaround.
  - **To do:** report it upstream, and drop the workaround when Next fixes it.
  - **Why this score:** the workaround holds and is tested, so only the report is open.

- **[2] Rig: the dev-server guard does not see `next start`** (rig; from `next-16`)
  - **What:** `scripts/test/next-holders.mjs` finds a running Next through the locks that `next dev` and `next build` take. `next start` takes no lock. The page tests' main pass runs `next start` on `.next-pagetest` itself, so a server left over from an aborted run goes unseen.
  - **To do:** if a stray server ever causes a failure, add a port check for the rig's known ports.
  - **Why this score:** the cost is a confusing test failure, not a risk to visitors, and it has not happened.

- **[1] Calendar file: small gaps** (test gap; from `ics`)
  - **What:** `utils/ics.ts` builds the UID as `${event.id}-…` with no guard, so an event without an id would get a UID starting with "-". No test asserts that the blob address is revoked. The entry's `URL` is not percent-encoded, which is fine while slugs stay ASCII.
  - **To do:** add the id guard and one assertion for the revoke when the file is next touched, for example with the place lead above.
  - **Why this score:** none of these happens with today's data.

- **[1] Home page: `panTo` accepts `null` coordinates** (bug candidate; from `bugs-1`)
  - **What:** a highlight card without coordinates calls `cultureMap.panTo` (`pages/index.tsx › Home`). `services/CultureMap.ts › panTo` returns early on `undefined` (`isNaN`), but not on `null`, because `isNaN(null)` is false.
  - **To do:** use a finite-number check in `panTo`.
  - **Why this score:** the API is unlikely to send `null`, and `undefined` is already handled.

- **[1] `SafeHtmlMultiLang` repeats the missing-translation check** (refactor; from `cluster-zoom`)
  - **What:** `components/ui/SafeHtmlMultiLang.tsx` repeats the empty-translation condition of `hooks/useAppTranslations.ts › getMultilangHtml`.
  - **To do:** let the hook return the notice separately, and use it in both.
  - **Why this score:** duplicated logic with no visitor impact.

- **[1] Event page: highlight colour before the map data arrives** (note; from `event-place`)
  - **What:** `components/modules/event.tsx` takes the highlight colour from the event's pin in the map data, and shows the venue colour until that data is there.
  - **To do:** nothing unless the owner finds the colour change bothersome.
  - **Why this score:** a short colour change, probably acceptable.

- **[1] Rig: the recording clock preload inherits `Date.parse` and `Date.UTC`** (rig note; from `next-16`)
  - **What:** `scripts/test/record-clock-preload.cjs` gives its offset `Date` the statics through `Object.setPrototypeOf`. It is loaded only into the monorepo's API, so this is fine. Next copies only own properties, and the page-test preload defines them that way.
  - **To do:** if the file is ever loaded into a Next process, define `parse`, `UTC` and `now` as own properties first. Better: a one-line comment in the file, then drop this lead.
  - **Why this score:** a trap note with no action today.
