# Plan: round `bugs-1`

Status: approved by the owner on 2026-11-27 (written outside the repo while `event-place` worked there; moved to `planning/bugs-1/` at the start)
Kind: implementing (bug fixes)
Branch: `chore/upgrade` (owner decision: commits on top of `event-place`, no branch switch, nothing pushed)
Decisions: `planning/bugs-1/decisions.md` · Questions: `work/bugs-1-questions.md` · Runbook: `docs/runbook.md`
Runs unattended overnight, after the owner approves this plan.

## 1. Goal, non-goals, contract
- **Goal:** close as many open bugs of the website as can be closed reliably in one night. Each fix removes `[BUG]` from its tests and deletes its entry (with its pattern row when it was the last one).
- **Non-goals:** anything that needs a change in the API, the admin app or the seed data; a new or changed GraphQL document (contract change); FE-110 and FE-1003 (round `event-place` closes them); a canonical link on the home page (stays a lead); new features.
- **Contract that stays:** `docs/rules/contract.md`. A fix that would change a GraphQL document is dropped, and its bug stays open with a note for the monorepo. Changing only the values of existing variables is allowed.
- **Monorepo:** none. `event-place` (cm-monorepo-2b) may still have artifacts in this repo that are not marked closed (owner rule 1). Its files are never touched or staged.

## 2. Facts that overrule earlier documents
| Assumption | Fact | Consequence |
|---|---|---|
| FE-101–109 need seed pages | closed by `joint-1` | not in scope |
| FE-110, FE-1003 open | closed by `event-place` WP1 | not in scope |
| `event-place` reworks the event and venue pages, the lists, the map and the event form first | cm-monorepo-2b (2026-11-27): only its WP0+WP1 land before `bugs-1`; its suggestion page, map pins and event page wait until after `bugs-1` | `bugs-1` fixes those files on today's code; the handover lists every file it changed that `event-place` WP2–WP4 will rework |

## 3. Scope: 95 open bugs (as of 2026-11-27, with `event-place`'s uncommitted closure of FE-110 and FE-1003)
2 high (FE-709, FE-1315), the rest medium and low. Two security issues: SEC-701 (FE-709), SEC-1 (FE-1).

## 4. Steps
Each step is a group of fixes in shared files, with one gate and one commit. **Per-fix fallback (owner rule):** a fix whose tests stay red or that breaks other tests gets up to 3 attempts. After that its code is reverted (only that fix's lines), its `[BUG]` tests and entry stay, and the step goes on without it. The whole step fails only for a bigger problem (gate broken by something shared, or the build). A failed step's uncommitted changes are reverted file by file within its owned paths, and the round goes on with the next independent step.

### WP0 Baseline
- **Owns:** `scripts/test/bug-scopes.mjs` (`CURRENT_ROUND = "bugs-1"`, scopes `bugs-1-wp1…wp9`), `planning/bugs-1/`, `work/bugs-1*`.
- **Full test of the project (owner rule 4):** `verify:step`, `test:visual`, `test:build` and `test:e2e` (staging checkout of the monorepo), each alone under the rig locks; results → `work/bugs-1-baseline/`. A red result that comes from `event-place` (not from this round) is reported to cm-monorepo-2b and recorded; this round does not fix it.
- **Does:** checks `git status` (files of `event-place` left uncommitted → listed, never touched; steps whose owned files hold them are skipped); `CM_TEST_RUN_ID=bugs-1-wp0 npm run verify:step` → `work/bugs-1-baseline/`; 

### WP1 Security
- **Closes:** FE-709 (SEC-701), FE-1 (SEC-1), FE-710 (same link block; D11)
- **Changes:** location address, contact and links built as elements, never as HTML; links only `http`, `https`, `mailto`, `tel` (others shown as text): rule into `docs/rules/site.md` (D: rule). Preview redirects only to a slug that starts with one `/` not followed by `/` or `\`, otherwise to `/`.
- **Owns:** `components/modules/location.tsx` (the address/contact/links block), `pages/api/preview.ts`, their tests, `docs/rules/site.md`, the entries in `locations.md` and `server-routes.md`, `security-view` output.
- **Visual:** the location page may change (provisional baselines).

### WP2 FE-1315 investigation (groundwork)
- **Kind:** spike, `design-note` first (code map by a Sonnet agent).
- **Closes:** FE-1315, if the cause is found and the fix is contained (`pages/_app.tsx`, `pages/500.tsx`, or a guard in the slug modules); otherwise a design note and a lead for the owner.
- **Owns:** `pages/_app.tsx`, `pages/500.tsx`, `pages/404.tsx`, the components of the slug modules (guard only), `test/browser/shell/backend-errors.spec.ts`, `docs/known-bugs/app-shell.md`.
- **Gate for WP3:** WP3 runs only if FE-1315 is closed (owner decision).

### WP3 Backend errors: one build-time read (only after WP2 closed FE-1315)
- **Closes:** FE-1301, 1302, 1303, 1304 (`detail-error-as-not-found`), FE-1306–1311 (`settings-error-ignored`), FE-402 (guard), FE-701 (`revalidate-in-props`: the shared helper returns `revalidate` next to `props` for `pages/embed/search/*`).
- **Changes:** one function in `services/` for every build-time read, which throws on any `result.error`; a second helper for the repeated settings/translations/revalidate block; the `CultureMapApolloClient` subclass and its cast go. The detail modules keep "no data and no error → 404". `MapContextProvider` renders without settings (empty reduced-visibility list). `docs/architecture.md` (Apollo client policy) updated (D: rule). No document changes.
- **Owns:** `services/apolloClient.ts` and the new file, every `getStaticProps` (both route twins: `ort`/`location`, `veranstaltung`/`event`, `seite`/`page`, `tour`/`touren`/`tours`, `karte`/`map`, `veranstaltungen`/`events`, the suggestion pages, `embed/*`, `404`, `500`, `index`), the `Module*GetStaticProps` functions, `provider/MapContextProvider.tsx`, `test/pages/backend-errors.test.ts`, `docs/architecture.md`.
- **If WP2 fails:** only FE-402 is fixed here; the rest stays open.

### WP4 Detail pages
- **Closes:** FE-705, 706, 707, 708, 711 (location); FE-712, 713, 714, 715, 3502 (event); FE-716, 718 (content page); FE-703, 704 (tours). Patterns `canonical-tour-prefix`, `taxonomy-reduce-undefined`, `rel-no-referral`, `credits-compared-to-string`, `hard-coded-route-name` (with FE-719 in WP7).
- **Owns:** `components/modules/location.tsx`, `event.tsx`, `page.tsx`, `tourIntroduction.tsx`, `tourStop.tsx`, `components/ui/Images.tsx`, their tests, the entries.
- **Visual:** "Photo:" lines and links on detail pages (provisional baselines).

### WP5 Lists, filters, quick search
- **Closes:** FE-501, 502, 503, 2903, 905, 1313 (map list); FE-504, 505, 506, 507, 508, 512, 513, 1002 (events); FE-509, 510, 511 (quick search); FE-909 (map order, fix in `locations.tsx`; D11). Patterns `search-term-in-url`, `keyword-untrimmed`, `accordion-index-fixed`, `count-zero-singular`, `debounce-recreated-per-call`, `day-by-milliseconds` (with FE-706 in WP4).
- **Owns:** `components/modules/locations.tsx`, `events.tsx`, `locationsShared.ts`, `components/app/QuickSearchForm.tsx`, their tests (`test/map/`, `test/events/`), the entries.
- **Dates:** `TZ=Europe/Berlin`, clock pinned.

### WP6 Map services
- **Closes:** FE-906, 904, 907, 912, 913, 2911, 901, 902, 903, 1204 (D11). Patterns `event-key-split-on-dash`, `popup-touch-offset-fixed`.
- **Owns:** `services/CultureMap.ts`, `MapViewClustered.ts`, `MapViewUnclustered.ts`, `MapPopup.ts`, `MapClusterDetail.ts`, `MapUserLocation.ts`, their tests and page tests under `test/browser/map/` and `test/browser/embed/` (FE-906).
- **Visual:** map fit, popups (provisional baselines). Tour-map tests use `holdMapData`/`releaseMapData`.

### WP7 Homepage and tours
- **Closes:** FE-719, 1101, 1102, 1105 (home); FE-702, 1103, 1104, 1106 (tours). Pattern `card-index-from-places`.
- **Owns:** `pages/index.tsx` (component only; its `getStaticProps` belongs to WP3), `components/modules/tour.tsx`, `tourShared.ts`, `tourIntroduction.tsx` (back arrow), their tests.

### WP8 App shell
- **Closes:** FE-401, 403, 801, 802, 805, 406, 407, 408, 409, 410, 411, 910, 412, 803, 804, 2301.
- **Owns:** `provider/SettingsContextProvider.tsx`, `public/locales/*/common.json` (menu keys), `components/app/UserTracking.tsx`, `pages/404.tsx`/`500.tsx` (title only, after WP2/WP3), `components/ui/InlineLanguageButtons.tsx`, `MultiLangHtml.tsx`, `ShareIcons.tsx`, `components/app/Map.tsx`, `MainContent.tsx`, their tests.
- **Visual:** consent banner on a short landscape phone, drawer (provisional baselines).

### WP9 Forms and embed
- **Closes:** FE-602, 603 (`title-id-clash`), 604, 605 (`submit-ignores-upload`), 2401, 606, 608, 2902 (forms); 2001 (embed); FE-701 only if WP3 did not run. **Checked first, dropped if the fix needs a document or API change:** FE-601, 2901, 717, 1206.
- **Owns:** `components/modules/suggest-location.tsx`, `suggest-event.tsx`, `suggest-event-dates.tsx`, `components/ui/PageTitle.tsx`, `components/forms/FieldImageUploader.tsx`, `FieldAutocomplete.tsx`, `CalendarMonth.tsx`, `components/modules/locationsEmbed.tsx`, `pages/embed/search/*` (revalidate only), their tests.

### WP10 Bug list and verification
`check-bugs --final`, `security-view --check`, pattern rows, the hygiene grep, no GraphQL document changed in the round's diff (grep of the `gql` documents; `record-frontend-documents --check` from the monorepo only if one did), `verify:step`, `test:e2e` against a staging checkout of the monorepo, `test:visual` + `visual:review` (review page for the morning), `test:build`. Handover with every provisional baseline and every fix that was dropped.

## 5. Harness changes and seams
None planned. A seam a fix needs is a judgement call: logged as a decision, listed in the handover.

## 6. Owner questions (answered 2026-11-27, before the run)
- Plan approval: the owner approves this draft before leaving.
- API and document changes: out; frontend only; "close as many as possible, but reliably".
- Screenshots: update, commit as provisional, review page and list for the morning.
- Overlap with `event-place`: build on its result (in the end only its WP0+WP1 come first; its WP2–WP4 follow `bugs-1`); files with its uncommitted changes are left alone.
- Commits on `chore/upgrade`.
- FE-709 link schemes: `http`, `https`, `mailto`, `tel`.
- Backend errors: the shared function, only after FE-1315 is fixed.
- Defaults by analogy, approved as a block: the entry's "What it should do" is the behaviour; route twins always; German default; new texts get de and en keys in my wording, listed in the handover; bugs found on the way are recorded, fixed only if trivial and in owned files.
- Failure: per fix, 3 attempts, then that fix is reverted and the step goes on; a bigger problem fails the step.
- Home canonical link: not tonight.

## 7. Orchestration
- **Start signal:** a message from cm-monorepo-2b that `event-place` WP0+WP1 are committed in this repo, no files left uncommitted, and the rig lock released. It does not touch this repo again until `bugs-1` is done, but takes the rig lock for monorepo gates (announced by message; `bugs-1` waits).
- **At the signal (owner rule 4):** re-read the bug list in full (`check-bugs --summary`, every entry against this plan's step lists; bugs closed or opened by `event-place`/`joint-1` are moved in or out of the steps and logged as a decision); then the full test of the project in WP0 (below). Help comes from the advisor and spawned agents; cm-monorepo-2b is asked only about its own round's files and state.
- **Traces of the open `event-place` round are accepted (owner rule 1, repeated):** `planning/event-place/` (tracked or not), its `work/` entries, its `test-results/event-place*` folders and its scopes in `bug-scopes.mjs` stay as they are and do not block the start; the runbook's "one open round" check is waived for this pair. `bugs-1` only switches `CURRENT_ROUND` and adds its own scopes, and the handover tells `event-place` to switch it back when it resumes.
- **Shared bookkeeping files:** if `event-place` left uncommitted changes in `scripts/test/bug-scopes.mjs`, `check-bugs.mjs`, `docs/known-bugs/*`, the recorded world or any file a step owns, cm-monorepo-2b is first asked to commit them, and the round waits for it. Fallback (owner decision): after the WP0 full test, I commit them in one separate commit before WP0's own changes, its message naming `event-place` as the author of those changes.
- **Shared production files:** `location.tsx` (WP1, WP4), `page.tsx` and `tourIntroduction.tsx` (WP4, WP7), `pages/404.tsx`/`500.tsx` (WP2, WP3, WP8), `pages/index.tsx` (WP3, WP7) and the `getStaticProps` of every page (WP3, others) are owned by several steps: those steps run strictly one after the other, never as parallel workers.
- **Screenshots per step:** a step that changes what visitors see runs `npm run test:visual`, then at once `npm run visual:review`, and copies the review page to `work/bugs-1-visual-wpN/` before it updates the named specs' baselines. The handover links one review page per step.
- **Order:** WP0 → WP1 → WP2 → WP3 (if WP2 closed FE-1315) → WP4 → WP5 → WP6 → WP7 → WP8 → WP9 → WP10. Workers run one at a time (D11: shared locale files, one page-test port); gates and commits one at a time.
- **Rig locks:** every gate, page-test, visual and build run takes `/tmp/cm-test-rig.lock` and `/tmp/fe-test-rig-pw.lock` (standalone commands), and waits while cm-monorepo-2b holds them.
- **Agents:** `worker` per step; one `reviewer` per step; `design-note` for WP2; `runner` for targeted runs and logs.
- **Never:** push, amend, reset, stash, switch branches, `--no-verify`; stage files of `event-place`.

## 8. Definition of done
- [ ] each step committed (or reported as failed, with the reason), each commit naming its closed IDs
- [ ] `verify:step` RESULT OK, 0 regressions; bug report = baseline − closures + new bugs
- [ ] `check-bugs --final`, `security-view --check`, `test:build` green
- [ ] provisional baselines on the review page and listed in the handover
- [ ] handover written; the round stays open for the owner's acceptance

## 9. Addendum after the owner's answers: WP11 (block(55))
- **Why:** the owner answered Q5 (a) and Q7 ("all HTML content from the backend is made XSS-safe before it is drawn, link sanitising included; make it a new bug entry").
- **Q5 (a):** the embed search box's hidden announcement gets the translated "no results" and "loading" texts (the same words as the visible list); `test/embed/place-search-keys.test.tsx` finds the visible text inside the list, not anywhere on the page (selector change, assertions unchanged).
- **Q7:** record, do not fix. A fix needs an HTML sanitiser that runs on the server and in the browser (a new dependency; this round leaves `package.json` untouched), so it is a later round. New entries with `[BUG]` tests per place where API HTML or an API link is drawn, a shared `**Pattern:**`, `**Security:**` bullets, `security-view` regenerated; the rule in `docs/rules/site.md`.
- **IDs:** `bugs-1-wp11` = block(55): FE-5501…5519, SEC-5501…5519.
- **Owns:** `components/forms/FieldAutocomplete.tsx`, `public/locales/{de,en}/common.json` (the two keys), `test/embed/place-search-keys.test.tsx`, new jsdom tests for the HTML entries, `docs/known-bugs/*` (new entries only), `docs/known-bugs/README.md` (pattern row), `docs/known-security-issues.md` (generated), `docs/rules/site.md`.
- **Gate:** `verify:step` in a gate worktree with only this step's diff (D15), under both rig locks, after cm-monorepo-2b releases them.
