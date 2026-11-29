# Plan: round `leads`

Status: draft; the owner answered the questions on 2026-11-29 (`planning/leads/decisions.md`), approval of this plan is open
Kind: upgrade (a batch of bug fixes, test gaps and rig work)
Branch: `fix/leads` (from `staging`)
Decisions: `planning/leads/decisions.md` (`D1`…, each with its kind: rule, process or round)
Runbook: `docs/runbook.md`
Orchestrator: a new session on Opus with the `orchestrator` agent (D1). The read-in of the planning session is in §2 and in the steps; the session reads the runbook, the bug policy and the test README itself.

## 1. Goal, non-goals, contract
- **Goal:** close the bugs FE-5201, FE-5701, FE-5801 and FE-5903, with FE-5903's three siblings FE-5901, FE-5902 and FE-5904 (D2); act on every line of `planning/backlog/test-rig-follow-ups.md` that is still true; and take the three leads scored `[3]` in `planning/backlog/leads.md` as far as this machine allows. Every item ends as a fix with its test, a pinned behaviour, a rule text, or a short, checked line that stays in the backlog with the reason.
- **Non-goals:**
  - the leads scored `[2]` and `[1]`, and `planning/backlog/embed-event-category.md`;
  - `hreflang`/alternate links in the page head (the site has none; they would be a feature);
  - a change of what the tour page, the stop pages and the introduction show on the map (D5: the rule follows the code);
  - anything that needs the deploy host or outside software: `npm ci` and `sharp` on the host, imports into calendar apps, screen-reader passes. The round prepares what a person needs for them and leaves the check itself in the backlog;
  - changes in the monorepo. Questions for it are collected in the handover.
- **Contract that stays:** the rules in `docs/rules/contract.md`. No GraphQL document is added, changed or removed, and the set of reads that carry the preview token stays. Every detail document already selects `slug` in both languages.
- **Monorepo:** none planned. The questions for it are in §6.

## 2. Facts that overrule earlier documents
Read from the code on `fix/leads` on 2026-11-29; no test was run for them.

| Assumption | What the code says | Consequence |
|---|---|---|
| "Other `debounce` calls in component bodies" names six files (rig follow-ups) | Four create the debounce inside an effect today. Only `LayoutFull` (its effect depends on the handler and re-runs on every render) and `LayoutLight` (an unused debounce per render) are left; no visitor sees either. The pattern `debounce-recreated-per-call` is gone from the bug list (FE-509 and FE-1203 are closed) | A refactor in WP2, no `[BUG]` test, no entry |
| "FE-906 elsewhere: the tour page and the home page highlight" | The home page turns the fit off on purpose and a test pins that. The tour page fits and then centres on stop 1; a stop page centres on its stop; the introduction does not move the map. The rule says "for a tour the map fits the places" | D5: the rule text is rewritten to the code and tests pin it (WP2) |
| "Tour map layer: depends on which answer arrives first" | Only the embedded tour still depends on it: the three site pages call `hideCurrentView()`, `components/modules/tourEmbed.tsx` does not | D4; one call in the embed (WP2) |
| "Quick search items with shared ids … may merge" | They do. The API has one type `SearchResultItem` with table ids, the cache has no key rule for it, and Apollo reads the result back from the cache even with `network-only`. The recorded "Lichtenberg" answer holds nine ids shared by a location and an event | A bug found and fixed in WP2 |
| "An expired preview token may answer another code and gives a 500" (lead `[3]`) | The API runs an expired preview token as an anonymous caller: a published page is served, a draft answers `NOT_FOUND` (404). A revoked or malformed token is refused with `UNAUTHENTICATED`, no data, HTTP 200; the build-time read throws and the page answers 500 | D6: 500 stays and is pinned (WP4) |
| "The pinned server clock is … not proven under `next dev`"; the README's "no server-rendered date proves it yet" | `test/browser/embed/preview-clock.spec.ts` proves the running server's clock on the production test server. Under `next dev` only the preload file itself is tested; the first test of `test/browser/smoke/clock.spec.ts` says "server-rendered" of a page that renders its dates in the browser | WP4: one smoke test, the comment and the README sentence |
| "`npm ci` on the host may still warn about `maplibre-gl`'s install script" (lead `[3]`) | The lockfile marks no install script for `maplibre-gl`; only `@swc/core`, `esbuild` and `fsevents` have one, all three in `allowScripts` | That sub-point is dropped |
| `S11-n` clashes with "row S11 of the screens list" | The screens list exists only in the tag `round/test-rig`, and its decision D67 accepted the reuse | The line is deleted |
| The API of `test:e2e` "runs outside the network guards" | It gets mail on a closed port (`127.0.0.1:1`) and a dead proxy for everything else, from the monorepo's test environment. The suggestion journey does try to geocode and to send mail; both fail quietly. There is no fake | A note in the test README and a question for the monorepo |

More facts the steps build on:
- **Language switch:** `components/ui/InlineLanguageButtons.tsx › pathForLanguage` swaps the first path segment through its own `routePairs` table and copies the rest. Its one render site is `components/app/Header.tsx`, mounted by `LayoutFull`; the embeds have no switch. No provider carries a path or slug from a page to the shell, and `LayoutFull` does not get the page props. `utils/detailPath.ts › detailPath` covers location and event only. The tour pages have one route name for both languages; only the slug differs. The page tests S4-1 and S4-2 do not assert the slug after the switch.
- **Cleaner:** `DROPPED_WITH_CONTENT` in `utils/sanitizeHtml.ts` holds `embed` and `frame`; `readTag` has no self-closing flag, so `<embed … />` is read like `<embed …>`.
- **Berlin time:** no shared helper exists. `services/mapPins.ts › pinDateText` and `utils/ics.ts` each have their own Berlin code and are correct. The tests of `test/events/event-time-zone.test.tsx` set `TZ=America/New_York` and expect today's format without leading zeros.
- **Popup:** `services/MapPopup.ts › MapPopup.show` is the only popup builder (pins, highlights, tour stops, spiderfy legs). With a mouse the box and the link both navigate; the link's handler does not stop the click. In an embed `onMapPointNavigate` opens a new window, so the double call opens two.
- **Build-time reads:** `test/pages/worldApollo.ts › stubWorldClient` spies on `client.query`, so the real links and error classes never run in the `NOT_FOUND` tests. The recorded world has `does-not-exist` for location, event, tour and page, and drafts for location, event and tour in both languages (answers equal to the unknown slug); no draft page. No recorded answer has a status other than 200.

## 3. Dependency map
No dependency changes.

## 4. Steps
Five steps (D8). One step is one commit and leaves the tree green. A step with several parts may give its parts to up to three workers with disjoint paths; it still has one review, one check and one commit. Step run ids are `leads-wpN`.

**Check per step (D8):** the short step check of runbook §14 step 7 for WP1 to WP4: `typecheck`, `lint`, `TZ=Europe/Berlin npm test`, one main-pass run of the step's own spec files plus the core set, the visual files of the pages the step changes, and `check-bugs --report` on that run when the step touched a bug entry. The full `verify:step` runs at the baseline (WP0) and in final verification, with `test:visual` once at the end.
**Core set:** `test/browser/content/home.spec.ts`, `location.spec.ts`, `tours.spec.ts`, `tour-stops.spec.ts`; `test/browser/events/list.spec.ts`, `detail.spec.ts`; `test/browser/map/filters.spec.ts`; `test/browser/forms/validation.spec.ts`; `test/browser/shell/quick-search.spec.ts`, `menu.spec.ts`, `language.spec.ts`, `consent.spec.ts`, `errors.spec.ts`; `test/browser/embed/creators.spec.ts`.

### WP0 Baseline, scopes, shared test helper
- **Kind:** groundwork (no design note: one test helper)
- **Changes:** none in production
- **Owns:** `scripts/test/bug-scopes.mjs`; `test/pages/worldFetch.ts` (new) with its smoke test `test/pages/world-fetch.test.ts` (new)
- **Scopes and ID blocks:** `CURRENT_ROUND = "leads"`; `leads-wp0` = `block(77)` … `leads-wp4` = `block(81)`; `ids` name the planned closures per step
- **Harness:** `worldFetch` stubs the global `fetch` and answers each GraphQL request from `world.answer(…)` as a real `Response` (status 200 with `data` and `errors`, or the recorded status and body), with overrides for a hand-made body and status. The real Apollo client, its links and its error classes then run in jsdom tests
- **Baseline:** `npm run verify:step` counts and bug report → `work/leads-baseline/`. No `test:build`: the round changes no dependency and no build setting
- **Gate:** the full run again: same bug report, passed = baseline + the helper's smoke test

### WP1 Text and dates: the cleaner's void tags, event dates in Berlin time
- **Kind:** implementing; two parts with disjoint paths
- **Changes:**
  - **Cleaner (FE-5701, D3):** in `utils/sanitizeHtml.ts`, an `embed` or `frame` without a closing tag is removed alone, also in the self-closed form (`<embed … />`); with a closing tag, everything up to it is removed as today
  - **Berlin time (FE-5901 to FE-5904, D2):** one shared helper for the Berlin day and time of an event date (`utils/berlinDate.ts`, new), used by `components/ui/CardEvent.tsx`, `components/ui/ListedEvent.tsx` and `components/modules/event.tsx`. For a browser in Berlin every shown text stays as it is (no leading zeros, the German "UHR" suffix)
- **Owns:** `utils/sanitizeHtml.ts`, `test/events/sanitize-html.test.ts`; `utils/berlinDate.ts`, `components/ui/CardEvent.tsx`, `components/ui/ListedEvent.tsx`, `components/modules/event.tsx`, `test/events/event-time-zone.test.tsx`, `test/events/berlin-date.test.ts` (new); `docs/known-bugs/cross-cutting.md`, `docs/known-bugs/events.md` (the five entries), `docs/rules/site.md` (one sentence on `embed` and `frame` in the rich-text rule). Route twins: the card is on `/` and `/en`, and on `pages/ort/[slug].tsx` and `pages/location/[slug].tsx` through `components/modules/location.tsx`; the event page is `pages/veranstaltung/[slug].tsx` and `pages/event/[slug].tsx`; the list is `pages/veranstaltungen/` and `pages/events/`
- **Closes:** FE-5701, FE-5901, FE-5902, FE-5903, FE-5904; pattern `event-date-browser-zone` (the orchestrator deletes the row)
- **Keeps:** every other test of `test/events/sanitize-html.test.ts` unchanged, among them "removes style, iframe, object, embed, … with their content"; `test/events/api-html-safety.test.tsx`; `test/events/event-list.test.tsx`, `test/events/event-detail-page.test.tsx`, `test/locations/event-detail.test.tsx`, `test/homepage/`; the calendar tests; `services/mapPins.ts › pinDateText` and `utils/ics.ts` keep their own code
- **Test changes expected:** `[BUG]` tags come off (§9 of the runbook); new cases: `frame`, the self-closed form, an `embed` between two paragraphs; one test per helper function with a browser west and one east of Berlin
- **Contract impact:** none
- **Check:** the short step check, with `test/browser/events/` and the visual files of the event list, the event page and the home page (the texts must not change)
- **Undo:** `git revert <commit>`

### WP2 Map and tours: popup link, quick search results, tour maps, layout resize
- **Kind:** implementing; three parts with disjoint paths (popup; quick search; tours and layouts together, because both touch `components/modules/tour.tsx`)
- **Changes:**
  - **Popup (FE-5801):** in `services/MapPopup.ts › MapPopup.show`, a click on the link with a mouse no longer also runs the box's handler. Touch stays as it is
  - **Quick search (a bug found while planning, fixed in the step; red-first normal test, no ID, no entry):** `services/apolloClient.ts` stores a `SearchResultItem` inside its group, not under its id (`keyFields: false`), so a location and an event with the same id stay two results
  - **Tour maps (D4, D5):** `components/modules/tourEmbed.tsx` hides the layer of all places as the site pages do. No other change of what a tour map shows. `docs/rules/site.md` says: a tour map shows stops and path only; the embedded tour fits its stops; the tour page fits and then centres on the first stop; a stop page centres on its stop; the introduction leaves the view as it is
  - **Layouts (refactor; nothing a visitor sees):** `components/app/LayoutFull.tsx` and `LayoutLight.tsx` build their debounced resize handler once; `components/modules/tour.tsx` and `pages/index.tsx` cancel a pending call and their timer on unmount
- **Owns:** `services/MapPopup.ts`, `test/map/popup-navigate.test.ts`, `docs/known-bugs/map.md` (the FE-5801 entry); `services/apolloClient.ts`, `test/map/quick-search.test.tsx`, `test/app-shell/quick-search.test.tsx`; `components/modules/tourEmbed.tsx`, `components/modules/tour.tsx`, `pages/index.tsx`, `components/app/LayoutFull.tsx`, `components/app/LayoutLight.tsx`, `test/tours/`, `test/app-shell/layout-resize.test.tsx` (new), `test/browser/content/tours.spec.ts`, `test/browser/content/tour-stops.spec.ts`; `docs/rules/site.md` (map section), `docs/architecture.md` (Apollo client policy)
- **Closes:** FE-5801. Found and fixed: the "locations" row of a search showed an event's title and led to `/ort/<event slug>` when both shared an id
- **Keeps:** the other tests of `test/map/popup-navigate.test.ts`, `test/map/map-services.test.ts`, `test/browser/map/` (markers, spiderfy, popup anchor); `test/map/quick-search-min-length.test.tsx`, `test/browser/shell/quick-search.spec.ts`, the event and location list tests (their cache rules are untouched); `test/tours/tour-pages.test.tsx`, `test/browser/embed/tour-layers.spec.ts`, `test/browser/embed/embedded-map.spec.ts`, `test/browser/map/filters.spec.ts` M8-1; `test/homepage/`, the render checks under `test/browser/render/`
- **Test changes expected:**
  - the `[BUG]` tag comes off; variants: the link of a spiderfy leg's popup, a click on the box beside the link (still one navigation), an embed (one click opens one new window)
  - a new test on the recorded "Lichtenberg" answer through `worldFetch`: every row shows its own title and link, red by assertion first; the stub of `test/map/quick-search.test.tsx` uses the API's type name (setup only)
  - new: the embedded tour with the map ready first shows no layer of all places (jsdom, on `CultureMap` with the map ready; the page tests can only force the other order); the tour page ends at the fit's zoom centred on the first stop, a stop page centred on its stop, the introduction with the view unchanged (page tests at `@desktop` and `@mobile`: the code branches on width and scroll position; green on today's code)
  - new: `LayoutFull` adds its resize listener once across re-renders and removes it on unmount (red on today's code)
- **Contract impact:** none
- **Check:** the short step check, with `test/browser/map/`, `test/browser/embed/` and the visual files of the tour pages, the embedded tour and the quick search (no picture may change)
- **Undo:** `git revert <commit>`

### WP3 Language switch: the other language's slug on detail pages (FE-5201)
- **Kind:** groundwork (design note first, from a code map by a Sonnet agent: the first way for a page to tell the app shell something)
- **Changes:** a small provider through which a detail page names its address in the other language; `components/ui/InlineLanguageButtons.tsx` uses it and falls back to today's route-name swap on every other page. The detail modules register the address: location, event, content page (two route names each), tour, tour stop and tour introduction (one route name, the slug differs). The addresses come from `utils/detailPath.ts`, extended to tours and content pages. A page whose other-language slug is empty uses the slug its own links use in that case; a query string and a hash are kept, as today
- **Owns:** `provider/` (the new provider and its export), `pages/_app.tsx` (mounting it), `components/ui/InlineLanguageButtons.tsx`, `utils/detailPath.ts`, `components/modules/location.tsx`, `event.tsx`, `page.tsx`, `tour.tsx`, `tourStop.tsx`, `tourIntroduction.tsx` (the registration only), tests under `test/app-shell/`, `test/locations/location-detail.test.tsx`, `test/browser/shell/language.spec.ts`, `docs/known-bugs/app-shell.md` (its entry), `docs/rules/site.md` (the sentence on the switch), `docs/architecture.md` (the provider). Route twins: `pages/ort/` and `pages/location/`, `pages/veranstaltung/` and `pages/event/`, `pages/seite/` and `pages/page/`; `pages/tour/[slug].tsx` and `pages/tour/[slug]/[stop].tsx` serve both languages
- **Closes:** FE-5201
- **Keeps:** `test/app-shell/header.test.tsx`, `test/browser/shell/language.spec.ts` S4-1 to S4-3, `test/browser/map/markers.spec.ts` M9-1, the canonical-link tests, every page's own links
- **Test changes expected:** the `[BUG]` tag comes off; one jsdom test per page type and direction (the link's address); S4-1 and S4-2 also assert the slug in the address after the switch for location, event, tour and content page (an added assertion; browser-only reason: real routing across the stack). The recorded world holds both slugs
- **Lead to probe, report only:** `test/browser/content/head.spec.ts` has a comment that a place's canonical link "points to a tour address"; the code and a jsdom test say otherwise
- **Contract impact:** none
- **Check:** the short step check, with `test/browser/content/` and `test/browser/shell/`
- **Undo:** `git revert <commit>`

### WP4 Tests, rig and documents
- **Kind:** implementing; three parts with disjoint paths. No production code
- **Changes:**
  - **Build-time reads against real answers (lead `[3]`, D6):** through `worldFetch` and the real client: an unknown slug and a draft slug give 404 with `revalidate: 240`, for location, event, tour and tour stop, in both languages where a twin exists, and for the content page with the unknown slug; an answer with `UNAUTHENTICATED` and no data rejects, so the page answers 500 (D6); a non-2xx answer that carries `data` and `errors` rejects (today's behaviour, pinned). `docs/rules/contract.md` and `docs/architecture.md` each get the sentence on the refused preview token
  - **Rig:**
    - `test/browser/net-guard-preload.cjs` accepts `127.0.0.1` and unix sockets only. Kept only if both page-test passes and `test:e2e` show no refusal; otherwise the hosts stay and the README says which one Next.js needs
    - `scripts/test/run-e2e.mjs` runs Playwright as a child it can stop: `SIGINT`, `SIGTERM` and `SIGHUP` are passed on, so the API, the Next.js server and the database container end with it
    - one shared check of the monorepo checkout for `run-e2e.mjs`, `run-build.mjs` and `record-world.mjs`: the commit of the local `staging` branch, as today, and a clean tree (today only the recorder refuses a dirty tree)
    - `scripts/test/run-visual.mjs` prints every shot that was cut at the height cap after the run
    - a smoke test of `/api/preview` in the dev pass proves the server clock under `next dev`; the comment in `test/browser/smoke/clock.spec.ts` is corrected
    - `docs/testing/README.md`: the server clock sentence; the two cut shots (the desktop event lists); what the API of `test:e2e` does with mail and geocoding
  - **Documents:** a checklist for the hand checks of the calendar export, with the files to import made from the test events (`work/leads-ics-kit/`, handed to the owner, not committed; the seed has no all-day date, so the checklist says how to make one); `planning/backlog/test-rig-follow-ups.md` is deleted; `planning/backlog/leads.md` loses the build-time lead, and its deploy and calendar leads shrink to what only a person can do (D7: the advisory check stays off; `devIndicators` stays unset)
- **Owns:** `test/pages/backend-errors.test.ts`, `test/pages/build-reads-real-client.test.ts` (new), `docs/rules/contract.md`, `docs/architecture.md`; `test/browser/net-guard-preload.cjs`, `scripts/test/run-e2e.mjs`, `scripts/test/run-build.mjs`, `scripts/test/record-world.mjs`, `scripts/test/run-visual.mjs`, `scripts/test/monorepo-checkout.mjs` (new) with its test, `test/browser/smoke/preview-clock.spec.ts` (new), `test/browser/smoke/clock.spec.ts` (the comment), `docs/testing/README.md`; `planning/backlog/leads.md`, `planning/backlog/test-rig-follow-ups.md`
- **Closes:** none
- **Keeps:** every existing case of `test/pages/backend-errors.test.ts` and `test/tours/static-props.test.ts`; every page test; `test/browser/embed/preview-clock.spec.ts`
- **Contract impact:** none
- **Check:** the short step check, with the dev pass of `test/browser/smoke/` and one `npm run test:e2e` (the guard and the runner changed)
- **Undo:** `git revert <commit>`

## 5. Harness changes and seams
| File | Change | Why | Smoke test that proves it |
|---|---|---|---|
| `test/pages/worldFetch.ts` (new, WP0) | a `fetch` stub that answers from the recorded world as real responses | the real Apollo client must run in the build-read tests (WP4) and the quick search test (WP2) | `test/pages/world-fetch.test.ts`: a recorded answer, a recorded error answer and a hand-made status come back as given |

No seam in production code.

## 6. Owner questions
All answered on 2026-11-29; the answers are decisions D1 to D8 in `planning/leads/decisions.md`. Defaults by analogy, applied because the owner did not object:
- "all [3] issues in the backlog" means the three leads scored `[3]` in `planning/backlog/leads.md`.
- The language switch on a detail page whose other-language slug is empty uses the slug the page's own links use in that case; it keeps a query string and a hash.
- `devIndicators` stays unset.
- The desktop event-list screenshots stay cut at the height cap; the cut is printed and documented, and the phone shots cover the full list.
- The checkout check of the rig scripts compares with the local `staging` branch, as today; it only gains the clean-tree check.
- The backend-error page tests keep their `S11-n` ids.
- The deploy host checks and the calendar and screen-reader hand checks stay with the owner; the round hands over a checklist and the files.

Questions for the monorepo, for the handover:
- Does any deployed setup (the API, the proxy, a CDN) answer non-2xx together with `data`? From the API's code, none does.
- A test that pins the HTTP status of a `NOT_FOUND` answer for the `event`, `location`, `tour` and `page` reads with `Accept: */*`.
- The intended answer for a revoked or malformed preview token on the preview documents; the code refuses it with `UNAUTHENTICATED`, and no test covers it for the website's documents.
- The slugs of the seed's drafts, and a draft page for the recorded world.
- Confirmation that the API of `test:e2e` can reach neither a mail server nor a geocoder (it tries both in the suggestion journey).
- The deploy host: Linux x64 with glibc, for the `sharp` binary the lockfile lists.

## 7. Orchestration
- **Order:** WP0; WP1; WP2; WP3 (its design note and code map can be made while WP1 and WP2 run); WP4. WP2 and WP3 both touch `components/modules/tour.tsx`, so they run one after the other.
- **Run alone:** WP0, every check, `test:visual`, `test:e2e`. One test or lint run at a time on the machine, under the round's run lock `/tmp/leads-run.lock`; every long run also holds `/tmp/cm-test-rig.lock` and `/tmp/fe-test-rig-pw.lock`.
- **Agents:** `worker` implements (one per part, at most three at a time); `design-note` writes the note before WP3; one `reviewer` per step (WP1 to WP4); `runner` for targeted runs, log reading and screenshot differences.
- **Final verification:** `npm run verify:step`, `test:visual` (every changed picture goes to the owner on the review page; none is expected), `check-bugs --final`, `security-view --check`, the hygiene grep, the test-change classification. A breakage found there is bisected across the four short-checked commits.

## 8. Definition of done
- [ ] every step committed, each with its closed IDs in the message
- [ ] `npm run verify:step` RESULT OK, 0 regressions; bug report = baseline − closures + new bugs
- [ ] `test:visual` once at the end; every changed screenshot approved by the owner
- [ ] `check-bugs --final`, `security-view --check`
- [ ] every test change classified and on the handover review list
- [ ] every **rule** decision is in `docs/rules/`, every **process** decision in the runbook or an agent definition
- [ ] `planning/backlog/` holds only what is still open
- [ ] handover written from `docs/templates/handover.md`, with the monorepo questions and the hand-check kit
