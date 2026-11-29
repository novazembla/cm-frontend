# Backlog: leads

Status: backlog, not planned. Loose ends that closed rounds left behind, each with enough context to pick it up without the round's record. A lead moves into a round's plan, or into another backlog file, when it is scheduled; it is deleted here when it is done or dropped. The full record of the round named in each lead is under its `round/*` tag (`docs/rounds.md`).

The list was rebuilt on 2026-11-29 from a read of the code (no tests run): leads that were done or obsolete were removed and duplicates were merged. Each lead was checked against the code on `staging` unless the lead itself says it was not checked or needs a browser. Leads are ordered by score, highest first.

**Score:** 5 = do it in the next round; 4 = real visitor impact and cheap, plan soon; 3 = worth a slot in a round of its area; 2 = small, latent or waits for a decision; 1 = a note, take it along when the file is touched anyway. **Kind:** bug candidate (record under the bug policy before fixing), owner question, hand check, test gap, refactor, rig, deploy, monorepo, upstream.

- **[3] Deploy: host checks of the Next 16 and deps upgrades** (deploy; from `next-16` and `deps`)
  - **What:**
    - `sharp` is a transitive dependency of `next` (for `next/image`), and the deploy host must be able to install it.
    - `npm ci` on the host must install without errors. Only `@swc/core`, `esbuild` and `fsevents` have an install script in the lockfile, and `allowScripts` in `package.json` names all three; `maplibre-gl` has none.
    - Decided, as they stand: `experimental.agentUpgrade` stays `false` in `next.config.mjs` (deploy builds skip Next's advisory check against the npm registry), and `devIndicators` stays unset (`next dev` draws its badge).
  - **To do:** at the next deploy, check on the host that `npm ci` installs without errors, that the `sharp` binary for Linux x64 with glibc installs, and that `next/image` serves a resized image. The steps are in the checklist of the handover of round `leads` (`git show round/leads:planning/leads/handover.md`).
  - **Why this score:** a failing `sharp` would break images on the live site. It is cheap, but it can only be checked on the deploy host.

- **[3] Calendar export and dialog: real imports and screen readers not tried** (hand check; from `ics`)
  - **What:** no exported file has been imported into Apple Calendar, Google Calendar, Outlook or an in-app browser. VoiceOver has not been run on the export dialog.
  - **To do:** import the files into each app and do one VoiceOver pass on the dialog. The checklist, and how to make the calendar files with the site's own export, are in the handover of round `leads` (`git show round/leads:planning/leads/handover.md`; files: timed, several dates, around the clock change, a multi-day range and an all-day date; the recorded world has no all-day date, so that one is hand-made).
  - **Why this score:** this is the only feature whose result depends on outside software, and unit tests cannot prove the import. It takes an hour by hand.

- **[3] Event list: past events in the default view** (owner question; asked by the owner in round `leads`)
  - **What:** the default view of the event list ("Alle"/"All", `components/modules/events.tsx`) sends only an upper date limit (before today plus `eventLookAheadDays`), no lower one, so events whose last date is over are listed. The owner wants them hidden by default.
  - **To do:** add a lower limit to the same `where` (variables only, no contract change); test first, re-record the list's answers, write the rule into `docs/rules/site.md`. To decide with the owner: an event stays until the end of the day of its last date in Berlin time (a running multi-day event stays), and whether "Alle" keeps its label. Do it together with the `[2]` lead "Event list filters … use the browser's day" and FE-512/FE-513: same code, same re-recording.
  - **Why this score:** visible on the main list, a small change, but it needs a re-recording.

- **[3] Home page: pin the highlight card's paragraph space** (test gap; from `leads`)
  - **What:** the homepage highlight cards get `description` as plain text from the API, which joined paragraphs without a space ("Kulturlandschaft.Das"). The monorepo fixed the API's trimming (also tour teasers and quick-search excerpts) and added the seed venue "Location: two paragraph description (DE)/(EN)" as the second of six homepage highlights, without image or map point. The website has no test on it yet.
  - **To do:** once the monorepo fix is committed, re-record the world from a clean checkout of the monorepo's `staging` (`node scripts/test/record-world.mjs --monorepo <checkout>`), add a jsdom test on the recorded homepage answer that the highlight card reads "…. Das …", check the tour teaser and the quick-search excerpt the same way, and update the homepage screenshots with the owner (one more highlight card). Deploy the API before or with the website.
  - **Why this score:** the owner saw it on staging; cheap once the API fix is on `staging`.

- **[2] Event list filters: "today", "tomorrow" and "weekend" use the browser's day** (owner question; found while recording FE-5901–FE-5904)
  - **What:** `components/modules/events.tsx` builds the day windows with `setHours(0,0,0,0)` and `getDay()`, and `formatDate` builds the own-date filter from `getFullYear`/`getMonth`/`getDate`, all in the browser's zone. The rule "Event times are Berlin time" (`docs/rules/site.md`) covers shown times, not filters.
  - **To do:** an owner decision whether the filters also follow Berlin days; if yes, record the bug (it shares code with FE-512/FE-513, pattern `day-by-milliseconds`).
  - **Why this score:** only visitors outside Berlin's zone near midnight see another day's list; one decision settles it.

- **[2] Event suggestion form: picked times in the browser's zone** (owner question; found while recording FE-5901–FE-5904)
  - **What:** `utils/dateHelpers.ts › parseDateToTime`, used by the date fields of the event suggestion form, formats a picked time in the browser's zone, so a suggester abroad enters a time that is sent shifted.
  - **To do:** an owner decision whether the form's times are Berlin times; if yes, record the bug.
  - **Why this score:** suggesters are almost all local; a wrong time reaches the editors, who check suggestions anyway.

- **[2] No English event suggestion page** (owner question; found in the review of the upload change)
  - **What:** the location suggestion form has two routes (`pages/ort-vorschlagen.tsx`, `pages/suggest-a-location.tsx`); the event suggestion form has only `pages/veranstaltung-vorschlagen.tsx`, and `next.config.mjs` names no English address for it.
  - **To do:** ask whether an English route twin is wanted (and whether the English site links to the German one today); if yes, record it as a bug.
  - **Why this score:** English visitors reach a form at a German address, if at all; cheap once decided.

- **[2] Map feed: the `.catch` in `CultureMap.init` also catches processing errors** (bug candidate; from `bugs-1`)
  - **What:** in `services/CultureMap.ts › init`, the fetch of `/geojson` ends in `.catch(fallBackToEmptyData)`, and that catch also covers `response.json()` and the feature filtering. A throw while a good answer is processed empties the map with no trace.
  - **To do:** narrow the catch to the request and its parse, and let processing errors surface.
  - **Why this score:** the only path left is a throw from filtering a feed that has already been checked, which is unlikely. It is hardening, not a visible bug.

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

- **[1] Map: the position watch is not cleared on unmount** (bug candidate; found in the review of the position-button change)
  - **What:** `components/app/Map.tsx` starts `navigator.geolocation.watchPosition` from the button and has no effect cleanup that calls `clearWatch`. The map stays mounted across page changes inside `LayoutFull`/`LayoutLight`, so it matters only when the layout itself unmounts (for example between the full and the light layout).
  - **To do:** check whether a layout switch unmounts the map while a watch runs; if yes, record it and clear the watch on unmount.
  - **Why this score:** rare, invisible (battery only), and older than the change.

- **[1] Calendar file: small gaps** (test gap; from `ics`)
  - **What:** `utils/ics.ts` builds the UID as `${event.id}-…` with no guard, so an event without an id would get a UID starting with "-". No test asserts that the blob address is revoked. The entry's `URL` is not percent-encoded, which is fine while slugs stay ASCII.
  - **To do:** add the id guard and one assertion for the revoke when the file is next touched, for example with FE-5702.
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
