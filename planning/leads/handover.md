# Handover: round `leads`

Range: `023dee8` to `88258e1` (after the owner's plan commit `3f5dca7`), branch `fix/leads` from `staging` (`35473a6`).
Kind: upgrade (bug fixes, test gaps, rig work). Plan and decisions: `planning/leads/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes it is read from the tag `round/leads`.

## 1. Result in one table
| | Baseline (before the round, `023dee8`) | Now (`44af638`) |
|---|---|---|
| Normal tests passed | 2190 (jsdom 1649, page main 464, page dev 77) | 2309 (jsdom 1761, page main 470, page dev 78), run `leads-final-3` |
| `[BUG]` tests failing by assertion | 21 (jsdom 19, page 2) | 8 (jsdom 6, page 2: FE-2911) |
| Regressions | – | 0 (`leads-final-3`: RESULT OK) |
| `check-bugs --final` | – | 0 errors, 0 warnings; 5 entries, all proven |
| `security-view --check` | – | up to date |
| `typecheck`, `lint` | clean | clean (0 errors, 0 warnings) |
| `npm run test:build` | not run (no dependency or build change, plan §4 WP0) | not run |
| `test:e2e` | – | 23 passed (see §11) |
| `test:visual` | – | 131 passed, no shot changed (nothing to approve) |

Count check:
- `[BUG]`: 21 − 13 turned normal (FE-5701 ×1, FE-5901 ×3, FE-5902 ×3, FE-5903 ×3, FE-5904 ×1, FE-5801 ×1, FE-5201 ×1) + 0 new = 8.
- passed: 2190 + 13 turned normal + 106 new tests − 0 deleted = 2309 (100 in WP0–WP4, 6 in WP5).

Final runs: the first full `verify:step` (`leads-final`) ended **FAILED** with one non-assertion failure, `test/browser/map/real-map.spec.ts › real map R-1 …` (a 10 s wait for the map to be ready), while another session ran the monorepo's integration tests (load average 32 to 41; the dev pass took 256 s against about 100 s before). Under the same load a repeat of `real-map.spec.ts` failed all four tests the same way; under normal load right after it passed 4 of 4, so it is recorded as FLAKE-9 (load, not the code: the code under test was unchanged since WP4's full page-test run, where the file passed). The second full `verify:step` (`leads-final-2`), alone under normal load, ended `RESULT: OK` with 0 regressions, and `test:visual` ran after it. After WP5 (tests only, added at the owner's request after verification) the full `verify:step` ran again (`leads-final-3`): `RESULT: OK`, 0 regressions. `test:visual` was not repeated for WP5: it changed no production code. WP6 (owner decision after verification: the calendar notes take the description first) ran the short step check (`leads-wp6b`: typecheck, lint, jsdom 1764 passed, main page pass 135 passed); no full `verify:step` after it; no screen changes (the calendar file is not drawn).
Commits after the last full run, and what was re-run for them: none besides the documents of this handover.

## 2. Security
### Closed
None (no SEC entry was open in the round's scope).
### Open
Unchanged by the round; see `docs/known-security-issues.md` (generated). The cleaner change (§3, FE-5701) was reviewed for bypasses: text after an unclosed `embed`/`frame` goes through the normal escaping loop, and `script`, `style`, `iframe` and the other dropped tags keep removing their content, also self-closed.

## 3. Closed IDs and patterns
| ID | Step | How |
|---|---|---|
| FE-5701 | WP1 | `utils/sanitizeHtml.ts`: an `embed` or `frame` without a closing tag, or self-closed, is removed alone and the text after it stays; with a closing tag it is removed with what lies between the tags (D3). A search that found no closing tag is not repeated, so the cleaner stays linear (a review found the first version quadratic) |
| FE-5901, FE-5902, FE-5903, FE-5904 | WP1 | one helper `utils/berlinDate.ts` (Berlin day, time, day number, hour) used by the event page, the event list card and the event card (D2) |
| pattern `event-date-browser-zone` | WP1 | row deleted with its last entry |
| FE-5801 | WP2 | `services/MapPopup.ts › MapPopup.show`: the link's click stops at the link, so one click navigates once; in an embed one click opens one window |
| FE-5201 | WP3 | the language switch on a detail page leads to the other language's slug (new provider `provider/LanguageSwitchContext.ts`) |

`docs/known-bugs/cross-cutting.md` and `docs/known-bugs/app-shell.md` were deleted with their last entries.

## 4. Bugs found and fixed in steps
- **Quick search rows of different types with the same table id merged (WP2).** The API's `SearchResultItem` carries table ids; the Apollo cache normalised them under `SearchResultItem:<id>`, so a row showed another result's title and link (in the recorded "Lichtenberg" answer: location/event, location/page, event/page, event/tour and page/tour share ids). Fix: `SearchResultItem: { keyFields: false }` in `services/apolloClient.ts`. Red first by assertion through the real client: `test/map/quick-search-shared-ids.test.tsx` (page rows showed "Café Klösnack" at `/seite/cafe-kloesnack` and similar).
- **The embedded tour kept the layer of all places when the map was ready first (WP2, D4).** `components/modules/tourEmbed.tsx` now calls `hideCurrentView()` like the site's tour pages. Red first: `test/tours/tour-embed.test.tsx` (`expected [] to have a length of 1`).
- **`LayoutFull` re-added its resize listener on every render (WP2, refactor).** The debounced handler is built once; the measurement of `--locationBarHeight` and the `--vh` update still run after every render, as before. Red first: `test/app-shell/layout-resize.test.tsx` (`expected [ …(2) ] to have a length of 1`).

## 5. New IDs
None.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| – | `023dee8` | plan status: approved |
| WP0 | `9724df7` | round scopes (`leads-wp0…4`, blocks 77–81), `test/pages/worldFetch.ts` (the real Apollo client against the recorded world) with its smoke test |
| WP1 | `ececf88` | cleaner's void `embed`/`frame`; event dates in Berlin time. Closes FE-5701, FE-5901–FE-5904 |
| WP2 | `e5c0a59` | popup link, quick search ids, embedded tour layer, tour map rule and pins, resize handlers. Closes FE-5801 |
| WP3 | `1d645b3` | language switch with the other language's slug. Closes FE-5201 |
| WP4 | `1550028` | build-time reads through the real client, rig follow-ups, backlog |
| WP5 | `44af638` | owner request after verification: every card (venue, event, tour, tour stop) pins that the paragraphs of its description are joined by one space (tests only; the code already did it) |
| WP6 | `6010529` | owner decision after verification (option b): the calendar file's notes take the event's description first, the meta description only when the description shows no text; new rule "The calendar file's notes" |
| – | `88258e1` | this handover |

## 7. Dependency versions
No dependency changed.

## 8. Rule decisions and contract
- `docs/rules/site.md`:
  - rich text: an `embed` or `frame` without a closing tag is removed alone; with one, together with what lies between the tags (D3);
  - new paragraph "The first view of a tour map": a tour map shows stops and path only; the embedded tour fits its stops; the tour page fits and then centres on the first stop, a stop page on its stop, each in the part of the screen the drawer or the list of stops leaves free; the introduction keeps the view (D4, D5). "For a tour the map fits the places" is gone from "The view after a filter";
  - new rule "The language switch leads to the same page";
  - new rule "The calendar file's notes" (WP6): the event's description as plain text with its line breaks, over 300 characters cut at the last space within the first 300 with "…"; the meta description only when the description shows no text.
- `docs/rules/contract.md` and `docs/architecture.md`: a preview token the API refuses (`UNAUTHENTICATED`, no data) gives a 500; an expired token reads as an anonymous caller (D6). `docs/architecture.md` also: `SearchResultItem` is not normalised; the new provider.
- Contract: no GraphQL document added, changed or removed; the reads that carry the preview token are unchanged. Nothing for the monorepo to deploy.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure (assertions unchanged): `test/events/sanitize-html.test.ts`, `test/events/event-time-zone.test.tsx`, `test/map/popup-navigate.test.ts`, `test/locations/location-detail.test.tsx`.
- support, setup, fixtures or config: `test/pages/worldFetch.ts` (new helper); `scripts/test/bug-scopes.mjs` (round scopes).
- selector or setup changes with unchanged assertions:
  - `test/events/api-html-safety.test.tsx`: the event list card test finds the address paragraph without its exact text. The shared fixture `HOSTILE_HTML` has an unclosed `<embed>` followed by links; they used to vanish with it and now stay (without their unsafe address), so the paragraph reads "Textjsdatavb". The same `unsafeFindings` assertion now also checks those links. (Made by the orchestrator; reviewed.)
  - `test/map/quick-search.test.tsx`: the stub's `__typename` is the API's `SearchResultItem` (was `QuickSearchItem`).
  - `test/map/popup-navigate.test.ts`: the helper takes a leg and an embed option; the `maplibre-gl` mock gains `setWorkerUrl` so the real `CultureMap` loads.
  - `test/browser/shell/language.spec.ts`: S4-1/S4-2 gained a URL check of the slug for location, event, tour and content page (added assertions; titles and existing assertions unchanged); comments follow the new behaviour.
  - `test/browser/smoke/clock.spec.ts`: comment only.
- rewritten at behaviour level: none.
- owner-decided behaviour changes: none beyond D3–D6 (no existing assertion changed).
- new tests: `test/pages/world-fetch.test.ts`, `test/events/berlin-date.test.ts`, new cases in `test/events/sanitize-html.test.ts` (self-closed, closing tag, embed in a paragraph, linear time on 40 000 tags, unclosed then closed), `test/map/popup-navigate.test.ts` (leg, box, embed), `test/map/quick-search-shared-ids.test.tsx`, `test/tours/tour-embed.test.tsx`, `test/app-shell/layout-resize.test.tsx`, `test/browser/content/tours.spec.ts` T2-13, `test/browser/content/tour-stops.spec.ts` T3-7, T3-8 (desktop and mobile), `test/app-shell/language-switch.test.tsx`, `test/pages/build-reads-real-client.test.ts`, `test/scripts/monorepo-checkout.test.ts`, `test/browser/smoke/preview-clock.spec.ts`; WP5: six cases in `test/app-shell/card-description.test.tsx` (the owner's two paragraphs on the venue, event, tour and tour stop cards; a line break and a list on the venue card), shown red against tag-stripping without a space. WP6: in `test/events/ics.test.ts` three new cases (the description wins over a meta description; a description without text falls back to it; a long description is cut with "…"), shown red on the old order; two assertions changed to the new order (the recorded German event's notes, the fallback case retitled); setup change in `test/events/ics-dialog.test.tsx` › English twin: the file is unfolded before its `toContain` checks, because the longer teaser moved a fold into a venue address.

Orchestrator edits after a review, each re-checked by a fresh reviewer: the `api-html-safety` lookup (above); `LayoutFull` split into a listener effect and an after-every-render measurement effect (the first review found that the stable handler would have measured the address bar only once); the tour-map rule's heading and qualifier; the T3-7 and spec comments; the language-switch rule wording ("where the page has one"); the backlog pointers to this handover.

To confirm by the owner:
- An event date that cannot be read now takes the existing fallback (no label on the card, "TBD" on the event page, no time) instead of showing "Invalid Date". Only malformed API data reaches it.
- D6's "an expired token reads as an anonymous caller" is the plan's reading of the API; no test of this repo covers it. The refused-token case is pinned for location and event (both languages), not for tour and page.
- On a phone, `T3-7` pins the stop page's position when the tour page was the first page of the visit; after a client navigation to the tour page the stop page uses another offset (§13).

## 10. Deploy notes for the owner
- No lockfile change, no new environment variable, no contract change: a normal frontend deploy. Nothing needs the API to deploy together.
- The deploy host checks are done: the owner reports that the deploy scripts work and `sharp` installs on the server (2026-11-29); the backlog lead is deleted.
- **The staging site showed old code after a deploy.** A venue card on staging read "Kulturlandschaft.Das" for two paragraphs, although `staging` has joined paragraphs with a space since round `joint-1` (`1b32caa`); the card text is drawn in the browser, so the site served an old bundle. The deploy log showed a good build of `35473a6` and then `'frontend' failed to stop (exit status 0) -- no output`: the script swapped the folders under a server that may have kept running, and the next deploy would build inside its folder. After that deploy a `next-server` started at 15:21 runs; whether it serves the new build is to be confirmed on the host (`readlink /proc/<pid>/cwd` → `cm-frontend-live`, and the page's `"buildId"` = `35473a6e3c082b7d21e4f932594083394dcd677d`).
- **Deploy scripts changed in the monorepo, at the owner's request** (`scripts/cm_frontend_staging_deploy.sh`, `scripts/cm_frontend_deploy.sh`; committed there by the owner): after `monit stop` they wait until no `next-server` of the user runs, end a left-over one with SIGTERM, and abort before the swap if it does not stop; after `monit start` they check that a server runs from `cm-frontend-live` and that its `.next/BUILD_ID` is the new build, and, with `CHECK_URL` set, that the site serves that build id. Every failure ends the script with `FAILED: …` and exit 1. The owner's staging deploy with the new script worked: it found the server that `monit stop` left running, ended it, and the new server runs build `35473a6…` from `cm-frontend-live`. `monit stop frontend` still reports a failed stop on every deploy (monorepo: `bin/stop-frontend` and the monit check).

## 11. Flakes and noise
- FLAKE-9 (new, open): the real-map specs time out waiting for the map under heavy machine load (another session's integration tests); `docs/testing/flaky-tests.md`.
- `test:e2e` ran against a copy-on-write copy of the monorepo at staging `9cd6fe08` without its untracked `scripts/cm_frontend_staging_deploy.sh`, because the new checkout check refuses your checkout with that file (Q8). 23 passed, no network-guard refusal; a SIGTERM to `run-e2e` during a run stopped Playwright, the API and its database container, and freed ports 4502 and 4599.
- The page tests' network guard now accepts `127.0.0.1` and unix sockets only: both page-test passes and `test:e2e` showed no refusal apart from the guard's own test.
- `npm run test:visual` lists the two desktop event-list shots as cut at the height cap; the phone shots cover the full lists.

## 12. Open points for the owner
### Q8 Untracked files in the monorepo checkout and the rig scripts
- **Context:** `test:e2e`, `test:build` and the world recorder share one checkout check (`scripts/test/monorepo-checkout.mjs`): a clean tree, HEAD = the local `staging` commit. "Clean" is git's notion, so an untracked file counts as dirty, as it already did for the recorder. During the round your `../cm-monorepo` had the untracked `scripts/cm_frontend_staging_deploy.sh` (since committed), so `npm run test:e2e` and `npm run test:build` refused it, naming the file; the two deploy scripts changed at your request are uncommitted there now and are refused the same way until committed. An untracked migration or seed file could change what the API runs; a stray script does not.
- **Options:** (a) untracked files count as dirty for all three (as now): commit, move or ignore the script there, or pass `--monorepo` a clean checkout; (b) untracked files are ignored for `test:e2e` and `test:build`, the recorder keeps the strict rule (a small change with one test case).
- **Recommendation:** (b).
- **Answer:** no change: (a) stands. 2026-11-29

### Q9 The event list hides past events by default
- **Context:** asked by the owner during final verification. The default view of the event list ("Alle"/"All", `components/modules/events.tsx`) sends only an upper limit (dates before today + `eventLookAheadDays`), no lower one, so events whose last date is over are listed (6 of the first 50 in the recorded first load). A lower limit is one more condition in the same `where` (variables only, no contract change); the list's recorded answers must be re-recorded, and the rule goes into `docs/rules/site.md`. To decide with it: an event stays until the end of the day of its last date in Berlin time (a running multi-day event stays), and whether "Alle" keeps its label.
- **Options:**
  - (a) a follow-up step in this round before the handover is accepted (test first, fix, re-record, check);
  - (b) the next round, together with the `[2]` backlog lead on the list's day windows in the browser's zone (same code, FE-512/FE-513).
- **Recommendation:** (b), unless it must ship with this deploy.
- **Answer:** a backlog entry ("[3] Event list: past events in the default view", `planning/backlog/leads.md`). 2026-11-29

### Q10 Homepage highlight cards lose the space between paragraphs (API) — handed to the monorepo
- **Context:** the homepage's highlight cards get `homepage.highlights` as JSON with `description` already plain text; `cm-monorepo/packages/api/src/schema/homepage.ts › asTrimmedText` trims it with `htmlToTrimmedString(val, 300, true)`, whose fast path deletes tags without a space, so two paragraphs arrive as "…Kulturlandschaft.Das…" (seen on staging with build `35473a6`). `packages/api/src/schema/search.ts` trims the same way. The website cannot restore the break; its own cards, which get HTML, join paragraphs with a space (WP5).
- **Answer:** handed to a monorepo session (fix in the API with a test there, a seed highlight with two paragraphs). The website part follows after the API fix: re-record the world, a jsdom test on the recorded homepage answer, the homepage screenshots for the owner's approval. No GraphQL document changes. The owner reports the API fix done in the monorepo session (2026-11-29); the website part is the backlog lead "[3] Home page: pin the highlight card's paragraph space".

Questions for the monorepo, answered by a monorepo session from its code (2026-11-29):
- **Non-2xx together with `data`:** not for the website's read documents. The API answers 400 only when there are errors and no data; a resolver error such as `NOT_FOUND` answers 200 with data. The only non-2xx with data is a rate-limited mutation (login, password request, verification mail, signup: 429). A proxy or CDN in front of the API is unchecked (server side).
- **HTTP status of `NOT_FOUND`:** done in the monorepo (uncommitted there until the owner commits): a test sends the website's `event`, `location`, `tour` and `page` reads with an unknown slug and `Accept: */*`; the answer is HTTP 200, `data: null` (the fields are non-null) and one `NOT_FOUND` error.
- **Preview tokens:** decided by the owner and done in the monorepo (uncommitted there until the owner commits): on the preview reads, a preview token that is expired, revoked or wrongly signed, and a Bearer that cannot be read, run as an anonymous caller (published page served, draft not found); only a token that claims to be an access token is still refused. No GraphQL document change. The website's `docs/rules/contract.md` and `docs/architecture.md` now say so (`build-reads-real-client.test.ts` keeps pinning the 500 for a refusal that still reaches the website).
- **Seed drafts:** slug = slugified title: `location-draft-de`/`-en`, `event-draft-de`/`-en`, `tour-draft-de`/`-en`, `page-draft-de`/`-en`. A draft content page exists already ("Kiezporträt Wartenberg" / "Neighbourhood Portrait Wartenberg"); its slug is to be read from the recorded world.
- **`test:e2e` network:** confirmed: mail goes to `127.0.0.1:1`, every HTTP(S) proxy variable points at `127.0.0.1:9` with Node's environment proxy on, so neither mail nor the geocoder can leave the machine; cron jobs are off.
- **Deploy host for `sharp`:** not recorded in the repo; the owner reports that `sharp` installs on the server.
- **Deploy scripts:** committed in the monorepo (`7b52fa14`). `bin/stop-frontend` and the monit check live on the server, not in the repo: with the owner.
- **The highlight fix (Q10):** every place where the API strips HTML keeps word breaks now (homepage highlights, tour teasers, quick-search excerpts), with the rule in the monorepo's `docs/rules/contract.md`. The seed has a new venue "Location: two paragraph description (DE)/(EN)" as the second of six homepage highlights, without image or map point; other seeded records keep their ids and texts. The fix is uncommitted there until the owner commits it; re-record the world after that.

## 13. Leads for the next round
- The monorepo has fixed the homepage highlight description (Q10): re-record the world from its `staging`, pin the space on the recorded homepage highlight card in jsdom, and update the homepage screenshots with the owner.
- Plan facts that did not hold: the quick search shares ids across five type pairs, not only location/event (fixed generally); Playwright stops its web servers only after SIGINT, so `run-e2e` passes every signal on as SIGINT; `LayoutLight`'s debounce was used by its mount effect, not unused.
- A stop page on a phone pans with the drawer's offset only when it has no previous path (`components/modules/tourStop.tsx`, `scrollState.getPreviousPath()`); after a client navigation to the tour page it uses the tour page's offset, and its back button uses `router.push` instead of `router.back`. Not shown to be a visible bug; worth a look with a phone.
- Route twins differ in their `key`: `pages/ort/[slug].tsx` and `pages/page/[slug].tsx` remount their module on every path change, `pages/location/[slug].tsx` and `pages/seite/[slug].tsx` do not. Not shown to be visible.
- `test/browser/content/head.spec.ts`, "head: a place": its comment says the canonical link "points to a tour address"; the code builds the place's own address and a jsdom test pins that. The comment is stale.
- `pages/index.tsx` adds a `DOMContentLoaded` listener it never removes.
- `components/modules/tour.tsx`: the scroll-restore timers re-arm whenever `scrollState` changes (a new value on every `LayoutFull` render), so the fade-in can come up to about 260 ms later after a layout re-render.
- `test/tours/tour-pages.test.tsx` builds `asPath` with an `/en` prefix, which Next.js never does.
- `test/app-shell/language-switch.test.tsx` has no test that proves the language switch's path guard on its own (the cleanup already covers the cases it guards).
- `components/ui/ListedEvent.tsx › readDate` duplicates `utils/berlinDate.ts`'s date check.
- `tourStop.number` versus the route's stop index: the switch, the canonical link and the "all stops" link all use the number; a tour with gaps in its numbers would be wrong in all three (older than the round).

## 14. Not verified for this handover
- `npm run test:build` (no dependency or build change).
- The hand checks are done: the calendar imports and the VoiceOver pass (owner, 2026-11-29) and the deploy host checks (§15).
- Real phone behaviour of `--locationBarHeight` after the `LayoutFull` refactor (kept per render by design; emulated browsers have no address bar).
- Pages to look at in a browser: an event page and the event list from a browser in another time zone (dates must be Berlin's); a location page with English slug, switch DE→EN and back; a tour stop page on a phone.

## 15. Hand-check kit
The kit of `.ics` files was handed over with the round. To make the files again, save the script in §15.4 outside the repo (for example `/tmp/make-ics.mjs`) and run it from the repository root: `npx tsx --tsconfig tsconfig.json /tmp/make-ics.mjs "$PWD" /tmp/ics-kit`. It reads `test/fixtures/world/recorded/frontendSettings+event.json` and writes the files with the site's own `utils/ics.ts`. The test world's dates are in 2030.

| File | What it is | Expected in the calendar (Berlin times, shown in your zone) |
| --- | --- | --- |
| `01-timed-single.ics` | one timed date | "Event: 1 date (DE)", 4 Apr 2030, 19:00 to 21:00 |
| `02-several-dates-umlauts.ics` | four dates, three venues, umlauts in the address | "Event: complete (DE)": 30 Mar 18:00–21:00, 6 Apr 18:00–21:00, 13 Apr 18:00–21:00, 20 Apr 11:00–14:00 |
| `03-several-dates-english.ics` | the same event in English | "Event: complete (EN)", same times, English texts and `/en/` links |
| `04-clock-change-weekend.ics` | two dates either side of the clock change (31 Mar 2030) | 30 Mar 15:00–18:00, 31 Mar 11:00–13:00; neither an hour off |
| `05-multi-day-range.ics` | one date over three days | 7 Apr 10:00 to 9 Apr 18:00, one entry |
| `06-all-day-HAND-MADE.ics` | all-day date (the world has none; made by giving the export begin = end = 00:00 Berlin on 5 Apr) | an all-day entry on 5 Apr 2030 only |

The export treats a date as all-day when begin and end are the same Berlin time of day before 06:00 (`utils/ics.ts › isAllDay`). To check a real one: in the admin give an event a date with start and end both at 00:00, export it from the event page and import the file.

### 15.1 Calendar apps
Done by the owner (2026-11-29).
Apple Calendar, Google Calendar, Outlook, and one in-app browser (for example Instagram's; note if it cannot open `.ics`). Import all six files into a test calendar of each app. For every file:
- [x] imports without an error or a warning
- [x] the title is the event title, without `&amp;` or other markup
- [x] the times match the table, shown in your zone; files 01–05 not an hour off, file 04 on both sides of the clock change
- [x] file 06 is an all-day entry on 5 Apr 2030 only
- [x] several dates (02, 03, 04) arrive as separate entries; in Outlook they may land in a separate calendar, as the dialog says
- [x] the location is the venue name and address on one line (file 02: Kulturhaus Karlshorst, Treskowallee 112, 10318 Berlin, then the three venues)
- [x] umlauts intact: "Möllendorffstraße", "Türrschmidtstr." (file 02)
- [x] description: the short text, an empty line, the event page address, then one line per venue with its address; line breaks kept, no literal `\n`
- [x] the URL field (where the app has one) holds the event page address and opens it
- [x] importing a file twice does not duplicate the entries (fixed ids), or the app asks

### 15.2 VoiceOver on the export dialog
Done by the owner (2026-11-29).
Event page with several dates, German and once English (German names in brackets); VoiceOver (Cmd+F5) in Safari.
- [x] "Export date(s) as iCal/ICS" ("Termin(e) als iCal/ICS exportieren") is reachable by keyboard and read as a button
- [x] opening it moves focus into a dialog named "Export date(s) to your calendar" ("Termin(e) in den Kalender exportieren")
- [x] the close button reads "Close dialog" ("Dialog schließen")
- [x] the header checkbox reads "Select all dates" ("Alle Termine auswählen"), mixed when only some are ticked
- [x] each date's checkbox reads "Select <date and time>" ("<Datum Uhrzeit> auswählen") with its state
- [x] each download icon reads as a button "Download <date and time> as .ics" ("<Datum Uhrzeit> als .ics herunterladen")
- [x] the column headings Date, Time, iCal (Datum, Uhrzeit, iCal) are announced in the table
- [x] the hint is reachable; with two or more dates it includes the Outlook note
- [x] the bottom button says "Export N dates" ("N Termine exportieren"), dimmed when nothing is ticked, and follows the ticks
- [x] Tab and Shift+Tab stay in the dialog; Escape closes it and focus returns to the opening button
- [x] nothing is announced twice or as "group" or "blank"
- [x] (optional) the same with NVDA on Windows

### 15.3 Deploy host
Done: the owner reports all good on the server (2026-11-29). From a clean checkout of the branch on the host:
- [x] `npm ci` finishes without errors (only `@swc/core`, `esbuild` and `fsevents` have an install script; `allowScripts` in `package.json` names all three)
- [x] `sharp`'s binary for Linux x64 with glibc installs (`node -e "console.log(require('sharp').versions)"` prints versions)
- [x] `next/image` serves a resized image: a `/_next/image?url=…&w=…&q=…` address answers 200 with an image smaller than the original

### 15.4 The generator
```js
// Makes the hand-check calendar files with the site's own utils/ics.ts from the recorded world.
// Run:  cd <repo> && npx tsx --tsconfig tsconfig.json <path of this file> <repo> <outDir>   (keep the file outside the repo, e.g. /tmp)
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [repo, out] = process.argv.slice(2);
const { JSDOM } = createRequire(path.join(repo, "package.json"))("jsdom");
globalThis.DOMParser = new JSDOM("").window.DOMParser;
const { buildIcs, icsFileName } = await import(pathToFileURL(path.join(repo, "utils/ics.ts")).href);

const recorded = JSON.parse(readFileSync(path.join(repo, "test/fixtures/world/recorded/frontendSettings+event.json"), "utf8"));
const bySlug = (slug) => recorded.entries.find((e) => e.data?.event?.slug?.de === slug && e.label.endsWith("(de)")).data.event;
const pick = (v, l) => (v && typeof v === "object" ? v[l] ?? "" : v ?? "");
const toIcsEvent = (ev, l) => ({
  id: ev.id, title: pick(ev.title, l), slug: pick(ev.slug, l) || pick(ev.slug, "de"),
  address: ev.address ?? "", metaDesc: pick(ev.metaDesc, l), description: pick(ev.description, l),
  venues: (ev.locations ?? []).map((x) => ({ title: pick(x.title, l), slug: pick(x.slug, l) || pick(x.slug, "de"), address: x.address ?? null })),
});
const now = new Date("2030-03-28T09:37:00.000Z");
const siteUrl = "https://culturemap.example";
mkdirSync(out, { recursive: true });
const make = (file, slug, language, pickDates, override) => {
  const ev = bySlug(slug);
  const dates = override ?? ev.dates.filter((_, i) => !pickDates || pickDates.includes(i)).map((d) => ({ begin: d.begin, end: d.end }));
  const text = buildIcs(toIcsEvent(ev, language), dates, { language, siteUrl, now });
  writeFileSync(path.join(out, file), text);
  console.log(file, "<-", slug, language, dates.length, "date(s); site's own name would be", icsFileName(pick(ev.slug, language) || slug, dates));
};
make("01-timed-single.ics", "event-1-date-de", "de", null);
make("02-several-dates-umlauts.ics", "event-complete-de", "de", null);
make("03-several-dates-english.ics", "event-complete-de", "en", null);
make("04-clock-change-weekend.ics", "event-this-weekend-de", "de", null);
make("05-multi-day-range.ics", "event-multi-day-de", "de", null);
// all-day: not in the seed; begin = end at 00:00 Berlin (22:00 UTC the evening before, CEST) is what the page and the export read as all-day
make("06-all-day-HAND-MADE.ics", "event-1-date-de", "de", null, [{ begin: "2030-04-04T22:00:00.000Z", end: "2030-04-04T22:00:00.000Z" }]);

```
