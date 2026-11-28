# Handover: round `bugs-1`

Range: `b92887e` to the handover commit, branch `chore/upgrade` (on top of `event-place` WP0+WP1).
Kind: implementing (bug fixes), run unattended overnight. Plan and decisions: `planning/bugs-1/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`.

## 1. Result in one table
| | Baseline (`b92887e`) | Now (`28b4a45`) |
|---|---|---|
| Normal tests passed | 1652 | 1794 |
| `[BUG]` tests failing by assertion | 130 | 16 |
| Regressions | – | 0 |
| Open bug entries | 95 | 7 |
| `check-bugs --final` | – | 0 errors, 0 warnings |
| `security-view --check` | – | up to date |
| `typecheck`, `lint` | clean, 32 lint warnings | clean, 34 lint warnings (new ones in `components/modules/tourIntroduction.tsx` and `pages/index.tsx`, fewer in `event.tsx` and `events.tsx`; no errors) |
| `npm run test:build` (seeded API, monorepo `staging`) | OK, 32 static pages (`4615da9f`) | OK, 32 static pages (`921412ca`) |
| `npm run test:e2e` (same checkout) | 23 passed | 23 passed |
| `test:visual` | 122 passed, 3 differ (before the round) | 122 passed, the same 3 differ |

Count check:
- `[BUG]`: 130 − 115 turned normal + 1 new (FE-5201) = 16.
- Passed: 1652 + 115 turned normal + 27 new normal tests (net of the few that were removed or merged) = 1794. The 27 is derived from the two totals, not counted test by test.

Commits after the last full run: none besides this handover. The final `verify:step` (`bugs-1-wp10`) ran on the tree of `28b4a45`.

## 2. Security
### Closed
- SEC-701 (FE-709): stored HTML in a venue's address, contact or links can no longer inject markup or script into the venue page. These are now React elements. A link gets an `href` only for http, https, mailto and tel.
- SEC-1 (FE-1): the preview route no longer redirects to another site. Only a path on this site is accepted (one `/`, not followed by `/` or `\`, no control characters); anything else goes to `/`.
- FE-4801 (low, found and fixed): the event page's website and social links also get an `href` only for safe schemes.
### Open
None. `docs/known-security-issues.md` lists no high or medium issue.

## 3. Closed IDs
89 of the 95 planned, plus 2 found and fixed in the round (FE-4801, FE-5301).

| Step | Commit | Closed |
|---|---|---|
| WP1 security | `154779b` | FE-709 (SEC-701), FE-1 (SEC-1), FE-710 |
| WP2 500 page | `23ebd24` | FE-1315 |
| WP3 build-time reads | `65e790c` | FE-1301–1304, FE-1306–1311, FE-402, FE-701 |
| WP5 lists | `b360e11` | FE-501, 502, 503, 2903, 905, 1313, 504, 505, 506, 507, 508, 1002, 509, 510, 511 (the commit message says 14; it is 15) |
| WP4 detail pages | `807b7ae` | FE-705, 706, 707, 708, 711, 712, 713, 714, 715, 3502, 716, 718, 703, 704, FE-4801 |
| WP6 map | `54dbcf6`, `f3ecd16` | FE-901, 902, 903, 904, 913, 907, 1204 |
| WP9 forms, embed | `cb6a650`, `5f21e9e` | FE-601, 604, 605, 606, 608, 2901, 717, 1206, FE-5301, 602, 603, 2401, 2902, 2001 |
| WP8 app shell | `2dda32e`, `776da03` | FE-401, 406, 407, 408, 409, 410, 411, 412, 403, 801, 802, 803, 804, 805 (route names only; the slug part of its entry is now FE-5201), 2301, 910 |
| WP7 homepage, tours | `f1ffa58`, `36e28d1` | FE-719, 1101, 1102, 1105, 702, 1103, 1104, 1106 |

These pattern rows are gone, because their last bug closed: `detail-error-as-not-found`, `settings-error-ignored`, `revalidate-in-props`, `search-term-in-url`, `keyword-untrimmed`, `accordion-index-fixed`, `count-zero-singular`, `debounce-recreated-per-call`, `canonical-tour-prefix`, `taxonomy-reduce-undefined`, `rel-no-referral`, `credits-compared-to-string`, `submit-ignores-upload`, `event-key-split-on-dash`, `card-index-from-places`, `hard-coded-route-name`, `title-id-clash`.

### Not closed: reverted under the per-fix fallback, or not attempted
- **FE-512, FE-513** (D17): the calendar-day bounds are correct. But on the pinned test day they change the dates sent to the API by one hour, and the recorded test world only answers the old values. The fix needs a world re-record from a monorepo commit without `event-place`'s API change, or with `--allow-commit` (your decision).
- **FE-909** (D18): three attempts. The correct behaviour leaves two page-test worlds without clusters, because `spiderWorld` and the smoke scenario do not answer `locationIds` with their own points. Those worlds need to be made consistent first.
- **FE-906, FE-912:** one attempt each. Both broke other map tests (M5-1, and M8-1 at tablet-landscape).
- **FE-2911:** not attempted (popup geometry near the edge, low confidence).

## 4. Bugs found and fixed in steps
- FE-4801 (WP4): event website links had no scheme check. Red first: a `data:` value became a link.
- FE-5301 (WP9): a hand-written embed address kept blanks around the keyword. Red first: `contains: "  kunst  "`, and `" ku "` still sent a request.
- Fixed in review with a test: the gallery credit showed a colon (`©: …`, against `docs/rules/site.md`); the faded-out map controls were focusable (now `inert`); after "Reset all filters" the map kept the old filter (WP5's own regression, test added).

## 5. New IDs
- FE-5201 (medium, app-shell): the language switch translates the route name, but keeps the slug of a detail page, so `/ort/<German slug>` links to `/location/<German slug>`. It is red by assertion. A fix needs each detail page to hand its other-language slug to the shell.

## 6. Commits
In order: `b92887e` WP0, `154779b` WP1, `23ebd24` WP2, `65e790c` WP3, `b360e11` WP5, `807b7ae` WP4, `9621363` FLAKE-1 guard, `54dbcf6` WP6 part 1, `cb6a650` WP9 part 1, `2dda32e` WP8 part 1, `f1ffa58` WP7, `5f21e9e` WP9 part 2, `f3ecd16` WP6 part 2, `776da03` WP8 part 2, `36e28d1` WP7 part 2, `28b4a45` FE-5201 and test comments, then this handover.

Every step commit was gated alone with `verify:step` (`RESULT: OK`, 0 regressions), with three exceptions that shared a gate run:
- the FLAKE-1 guard `9621363` (test-only) was gated together with WP4 (`bugs-1-wp4`);
- `36e28d1` and `28b4a45` shared the final gate `bugs-1-wp10`.

While another step was uncommitted in the tree, the gate ran in a gate worktree holding only that step's diff (D15).

## 7. Dependency versions
No change. `package.json` and the lockfile are untouched.

## 8. Rule decisions and contract
- **Rule (D4, `docs/rules/site.md`):** a venue's website and social-media addresses become links only for http, https, mailto and tel; address and contact are always text. The event page got the same check in code, but the rule names only the venue page (Q3).
- **Rule (D5 and D16, `docs/architecture.md`):** every build-time read goes through `services/queryForBuild.ts` and throws on any API error, so Next.js answers 500 and keeps the page it has. Pages prerendered at build time fail `next build` on an API error. An answer whose GraphQL errors are all `NOT_FOUND` counts as no data, so unknown and unpublished slugs stay 404. The `CultureMapApolloClient` subclass is gone.
- **The 500 page (D10):** `pages/500.tsx` marks its props `errorStatus: 500`, and `_app` keeps that page on screen after Next.js's router hands the props to the failed slug route.
- **Contract:** no GraphQL document changed. All 15 documents are identical to the baseline. These values sent to the API changed:
  - the keyword is trimmed;
  - the phone number of a location suggestion goes in `contactInfo.phone1` (it was never sent before);
  - the post code keeps a leading zero;
  - the event suggestion sends its terms without the institution check;
  - the embed sends `tacc` terms and no request for an empty id list.
  - The monorepo has nothing to change. That the API accepts `contactInfo.phone1` cannot be verified from this repo.

## 9. Review list of test changes (runbook §10)
- **`[BUG] ID` removed on closure:** 115 tests in `test/{locations,events,pages,tours,homepage,map,suggestions,embed,server-routes,app-shell}/` and `test/browser/{shell,map,embed,content}/`.
- **Support, setup and fixtures:**
  - `test/pages/worldApollo.ts` and `test/pages/failingApollo.ts` now answer the way Apollo 4 does (`error` next to `data`, no rejection).
  - `test/browser/shell/helpers.ts` gained `settled()`, moved from `backend-errors.spec.ts`.
- **Selector or wait changes with unchanged assertions:**
  - `test/events/ics-dialog.test.tsx` (FLAKE-5, and FLAKE-6 in WP11);
  - `test/browser/shell/errors.spec.ts` (FLAKE-1: wait for the map to be idle, then read the title ten times).
- **Owner-relevant assertion changes:**
  - `test/pages/backend-errors.test.ts`: one normal test now reads `result.error.errors` and expects `queryForBuild` to throw (D5).
  - `test/homepage/home-cards.test.tsx`: "the carousel moves the map to a place when another card comes into view" scrolled to a card without a place, and passed only because of FE-1101. It now scrolls to the tour card.
- **New tests:**
  - NOT_FOUND per detail module;
  - link schemes and preview redirects;
  - the 500-page guards in `error-pages.test.tsx`;
  - reset and map in `filter-map-order.test.tsx`;
  - the inert map controls;
  - the gallery credit;
  - FE-4801, FE-5301 and FE-5201.

To confirm by the owner: the two assertion changes above.

## 10. Deploy notes for the owner
- No `npm ci` needed and no new environment variables.
- A build now fails when the API answers a prerendered page (homepage, 404, 500, lists, map, suggestion and embed pages) with an error. Before, it built a page without settings.

## 11. Flakes and noise
- FLAKE-5 (new, guarded; first recorded under the number FLAKE-4, which deps-2 already used): the ics dialog test read the row boxes before they updated. Seen again in the WP11 gate; the guard now also covers the header box's flag.
- FLAKE-6 (event-place's entry): seen again in the WP11 gate; guarded with a longer wait.
- FLAKE-1 (fixed): the FE-802 title tests passed on an early read. FE-802 is now fixed, and the tests keep the sampling guard.
- FLAKE-3 (fixed with FE-1315).
- A drawer test failed once in a gate that ran while a worker was editing the tree. It passed in the clean re-run and is not recorded as a flake.

## 12. Open points for the owner
### Q1 The three location screenshots
- **Context:** `location-complete` (de on mobile and desktop, en on desktop) differed from its baseline before the round. WP4 changes the page further, by removing empty credit lines.
- **Options:** (a) update the three baselines to tonight's rendering; (b) find the cause of the older difference first.
- **Recommendation:** (a) after a look at the review page.
OWNER: PLEASE ELABORATE ON THIS QUESTION

### Q2 "Upcoming" on a weekend (FE-508)
- **Context:** on Saturday and Sunday, "upcoming" now means the running weekend up to Monday 00:00, as the entry asked "owner to confirm".
- **Options:** (a) keep it; (b) another reading.
- **Recommendation:** (a).
OWNER: A

### Q3 Safe link schemes on event pages
- **Context:** the rule in `docs/rules/site.md` names only the venue page. The event page applies the same check in code (FE-4801).
- **Options:** (a) widen the rule to every link from editorial data; (b) keep the rule as it is.
- **Recommendation:** (a).
OWNER: A

### Q4 Submit during an image upload
- **Context:** the forms no longer send while an image is uploading (FE-604/605), but the click shows nothing, and the button stays enabled.
- **Options:** (a) a hint or a disabled button (a backlog item); (b) leave it.
- **Recommendation:** (a).
OWNER: A

### Q5 The embed search box's screen-reader texts
- **Context:** the result count is now announced in the page's language (FE-2001). "No results" and "loading" stay zag's English: translating them makes the visible text appear twice, which breaks `test/embed/place-search-keys.test.tsx`.
- **Options:** (a) change that test to expect the text twice; (b) other wording for the announcement.
- **Recommendation:** (b).
OWNER: PLEASE ELABORATE ON THIS QUESTION

### Q6 A NOT_FOUND answer stays a 404 (D16)
- **Context:** D5 says every build-time API error throws (500). The API answers an unknown or unpublished slug with a GraphQL error coded `NOT_FOUND`, so D5 alone would have turned every unknown slug into a 500. The orchestrator decided overnight that an answer whose errors are all `NOT_FOUND` counts as no data (404), and wrote it into `docs/architecture.md`. A rule change is the owner's decision.
- **Options:** (a) keep it; (b) another rule (for example, map further codes such as an expired preview token).
- **Recommendation:** (a).
OWNER: A

## 13. Leads for the next round
- Re-record the world with calendar-day bounds, then apply the FE-512/513 fix in `components/modules/events.tsx`.
  - Replace the `ONE_DAY` steps with two helpers: `startOfDay(n)` (today's midnight, then `setDate(+n)`) and `nextDay(date)`. Use them for the three look-ahead copies, the today, tomorrow and seven-days windows, the own-date window and the weekend window.
  - That fix was written and passed its tests in this round. It was reverted only because the recorded world answers the old values.
- Make `spiderWorld` and the smoke scenario answer `locationIds` with their own points, then fix FE-909 by sending the filtered ids again after `setView`.
- Upstream report: Next.js's router check `isErrorRoute` covers `/404` and `/_error` but not `/500` (the cause of FE-1315).
- Probe: a page-test build older than five minutes served `/500` without the shell after its revalidation. Does a revalidated `/500` break in production too?
- NOT_FOUND: there is no real-client test, and the draft slugs are not among the cases. An expired preview token may answer with another error code, and then gives a 500.
- `pages/index.tsx › Home`: a card whose place has no coordinates still pans the map to nothing.
- `CultureMap.init`: `.catch` also catches an error thrown while a good `/geojson` answer is processed, and then empties the map.
- Geolocation: after a brief error, the watch keeps running while the button shows "off". The consent banner on portrait phones pushes overflowing content up, where it cannot be scrolled to.
- `locationsEmbed.tsx` still calls `setView` directly (the FE-909 shape).

## 14. Not verified for this handover
- **`test:build` and `test:e2e`:** both green against the monorepo's `staging` at `921412ca`. No e2e test covers the event suggestion form, so `event-place`'s `fullAddress` change in the API does not show there; the website follows it only in `event-place` WP2–WP4.
- **Not looked at in a browser:**
  - **Map list and event list:** "0 Orte/Events gefunden"; `and=1` opens "Weitere Einstellungen"; `tacc` opens the accessibility panel; the reset button after a reset; the ids error line; a keyword with `&`, `%` or `+` in the address.
  - **Detail pages:** location, event and tour without a credit (no empty "©" line); the gallery credit; "Alle anzeigen" on an event with more than 10 dates, which is now a button.
  - **App shell:**
    - the consent banner on a short landscape phone;
    - drawer swipes and resizes;
    - the language switch on `/touren`, `/karte`, `/veranstaltungen` and the detail pages;
    - the German menu labels.
  - **Homepage:** the carousel on a phone, the page scroll from 720 px, the mission link in English.
  - **The 500 page of a failing slug page:** status 500, with the shell, in both languages.
- **Files that `event-place` WP2–WP4 will rework, changed by this round:**
  - `components/modules/{events,locations,locationsShared,event,suggest-event,suggest-event-dates}.tsx`;
  - `services/CultureMap.ts`;
  - the map views.
  - `event-place` should switch `CURRENT_ROUND` in `scripts/test/bug-scopes.mjs` back when it resumes.

## 15. Addendum after the owner's answers (WP11, commits `28f0afa`, `cecc1ea`, `3842e41`)
- **Answers:** Q1 approved (D27: the three venue-page screenshots, as event-place stored them in `9739a4e`; nothing copied, the files are identical); Q2 (a) → D21; Q3 (a) → D22; Q4 (a) → D23 (backlog); Q5 (a) → D25 (done); Q6 (a) → D24; Q7 → D26 (rule; violations recorded).
- **Open bugs, now with their history:** FE-512, 513, 909, 906, 912 and 2911 carry a **Fix attempts** bullet (what was tried, why it was reverted, how to pick it up).
- **New IDs (WP11, block(55)), all high, recorded and not fixed:** FE-5501/SEC-5501 rich text drawn unsanitised (`MultiLangHtml`); FE-5502/SEC-5502 an event's free-text address and organiser; FE-5503/SEC-5503 the institution-type list a content page builds from the settings (found in review). The fix needs an HTML sanitiser for server and browser (a new dependency): a later round. A visitor's suggestion text (description via `convertToHtml`, organiser as typed) reaches these fields unescaped from the website's side; whether the API cleans it is a question for the monorepo.
- **Q5 change:** `components/forms/FieldAutocomplete.tsx` only; `test/embed/place-search-keys.test.tsx` changed selectors (one "gone from the page" check is now "gone from the list").
- **Gate:** `bugs-1-wp11` in a gate worktree on `27910bf`: RESULT FAILED with 2 regressions, both known flakes (FLAKE-5, FLAKE-6) at load average ~22. Rerun in the same worktree with FE-5503 added: full jsdom 1437 passed, 0 other failures; typecheck, lint clean; `check-bugs --final` 0 errors, 0 warnings. The flake guards are test-only waits (file 3 of 3 green). Open bug entries now: 10.
- **Not verified:** a full `verify:step` after the flake guards; no screenshot run (WP11 changes no visible pixel).
- **For the monorepo:** does the API clean or escape HTML fields (descriptions, organiser, free-text address, term names and colours) on save, and are suggestions reviewed before publishing?

