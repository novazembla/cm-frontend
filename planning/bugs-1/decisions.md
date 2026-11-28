# Decisions: round `bugs-1`

Each decision: What, Alternatives, Why, Who, Undo, Kind (rule | process | round). Owner answers given before the run, 2026-11-27.

### D1 Frontend only; API and document changes out
- **What:** no fix that needs the API, the admin app, the seed or a new or changed GraphQL document. FE-110 and FE-1003 are left to `event-place`.
- **Alternatives:** contract changes planned with the monorepo.
- **Why:** unattended run; "close as many as possible, but reliably".
- **Who:** owner. **Undo:** none needed. **Kind:** round.

### D2 Screenshots: provisional baselines
- **What:** changed baselines are updated and committed as provisional; each step keeps its review page in `work/bugs-1-visual-wpN/`; the owner reviews them in the morning; rejected ones are reverted.
- **Who:** owner. **Undo:** revert the baseline commit. **Kind:** round.

### D3 Build on `event-place`, accept its traces
- **What:** commits on `chore/upgrade` after `event-place` WP0+WP1; its traces (`planning/event-place/`, scopes, work files) stay and do not block; leftovers in shared files are committed in its name. Its WP2–WP4 follow `bugs-1`.
- **Who:** owner, with cm-monorepo-2b. **Undo:** none. **Kind:** round.

### D4 Location links: allowed schemes
- **What:** links of a location are rendered only for `http`, `https`, `mailto` and `tel`; any other value is shown as text. All address and contact values are text, never HTML.
- **Who:** owner. **Undo:** revert WP1. **Kind:** rule (`docs/rules/site.md`).

### D5 Backend errors through one build-time read, after FE-1315
- **What:** one function in `services/` for build-time reads throws on any API error (Next answers 500); detail pages keep "no data, no error → 404". Only if FE-1315 is fixed first.
- **Who:** owner. **Undo:** revert WP3. **Kind:** rule (`docs/architecture.md`).

### D6 Defaults by analogy
- **What:** the entry's "What it should do" is the behaviour; route twins always; German default; new texts get de and en keys in the orchestrator's wording, listed in the handover; bugs found on the way are recorded, fixed only if trivial and in owned files.
- **Who:** owner (block). **Kind:** round.

### D7 Failure handling
- **What:** per fix up to 3 attempts; then only that fix is reverted, its bug stays open, the step goes on. A bigger problem fails the step.
- **Who:** owner. **Kind:** round.

### D8 Home page canonical link
- **What:** not in this round; stays a lead. **Who:** owner. **Kind:** round.


### D9 ID blocks
- **What:** `event-place` holds blocks 39–43, so WP0 = block(44) and WPn = block(44+n) (WP10 = 54); recorded in `bug-scopes.mjs` in WP0 (runbook §6, mechanical). **Who:** orchestrator. **Kind:** round.

### D10 FE-1315 design
- **What:** Option A of `work/bugs-1/design-WP2.md`. `pages/500.tsx` returns the page prop `errorStatus: 500`. `_app` keeps the first-rendered 500 component when the router's replace after hydration hands those props to the slug route's component. The cause is the Next.js router's `isErrorRoute` check, which covers `/404` and `/_error` but not `/500`; it is a lead for an upstream report. WP2 also owns the `_app` sentence in `docs/architecture.md`. **Who:** orchestrator (within WP2's owned paths; advisor consulted). **Kind:** round.

### D11 Step lists adjusted after read-only research
- **What:** each fix moves to the step that owns its file: FE-710 to WP1 (the rebuilt link block), FE-909 to WP5 (`locations.tsx`), FE-1204 to WP6 (`CultureMap.ts`). WP6 also owns the two map popup keys in the locale files (FE-901), and WP8 owns `LayoutFull.tsx` (FE-802). Workers run one at a time, because the locale files and the single page-test port are shared. **Who:** orchestrator. **Kind:** round.

### D12 Bug list at the start signal
- **What:** re-read at the signal (2026-11-27, after `event-place` b2cc9ae, 6f65096, 64f66c2): 95 open entries, the same set as in the plan; FE-110 and FE-1003 are closed. No step list changes. **Who:** orchestrator. **Kind:** round.

### D13 Baseline in a gate worktree
- **What:** the rig was held by `event-place` after the start signal. WP1's worker (jsdom only) works in the main tree. The WP0 baseline runs later in a detached gate worktree at the WP0 commit, alone (the lock is free and no worker is running), and its results are copied to `work/bugs-1-baseline/`. The order baseline → WP1 gate → WP1 commit stays. **Who:** orchestrator (advisor consulted). **Kind:** process.

### D14 Monorepo checkout for test:e2e and test:build
- **What:** a throwaway monorepo worktree at `staging` HEAD (`/tmp/bugs1-mono`, removed after use), not an existing checkout. `staging` already carries `event-place` WP1, which replaces `address` with `fullAddress` in `EventSuggestionInput` (API and website ship together, its D6). The website's event suggestion therefore fails against it until `event-place` finishes its website part. These failures are recorded as `event-place`'s, not this round's. `--allow-commit` (an older commit) needs the owner and is not used. **Who:** orchestrator. **Kind:** process.

### D15 Two steps in the tree, one diff per gate
- **What:** while the rig is held by `event-place`, the next step's worker may work in the main tree if its owned paths do not overlap the step waiting for its gate. The waiting step's gate runs in a gate worktree at HEAD with only that step's diff applied (its paths listed in `work/bugs-1/wpN-paths.txt`), so every gate still tests exactly one step's diff. The step is then committed by its explicit paths, and the next step is gated in the main tree. **Who:** orchestrator. **Kind:** process.

### D16 A NOT_FOUND answer stays a 404
- **What:** the API answers an unknown or unpublished slug with `data: null` and a GraphQL error coded `NOT_FOUND` (non-null root field; the recorded world shows it). `queryForBuild` treats an answer whose GraphQL errors all carry `extensions.code === "NOT_FOUND"` as "no data", so the detail modules return `notFound` (404, `revalidate: 240`) as before. Every other error still throws (D5). This keeps the existing, tested 404 behaviour (S10-3 to S10-6). **Who:** orchestrator (found by the WP3 review; D5 did not name the API's not-found answer). **Kind:** rule (`docs/architecture.md`).

### D17 Calendar-day bounds of the event list wait for a world re-record
- **What:** FE-512 and FE-513 (calendar-day bounds in `events.tsx`) are correct, but they change the date values sent to the API by one hour on the pinned test day, and the recorded world only answers the old values (event list page tests fail as "not recorded"). Re-recording is out tonight: `staging` carries `event-place`'s API changes, and an older commit needs `--allow-commit` (owner). The fix is reverted under the per-fix fallback; its code is kept in `work/bugs-1/fe508-512-513-events-calendar-days.patch` for a round that re-records the world. FE-508 follows the same rule if its values change. **Who:** orchestrator (advisor consulted). **Kind:** round.

### D18 FE-909 waits for consistent page-test worlds
- **What:** three attempts at FE-909 (the map draws exactly the filtered places): a remembered view per map, the same until the map exists, and the filtered ids sent again after each `setView`. The correct behaviour (the map draws only the ids of the filter) leaves the page-test worlds without clusters: `spiderWorld` and the smoke scenario replace the map's points without answering `locationIds` with their ids, so a map that obeys the filter draws none of them (spiderfy SG-2/3/5, the map-style smoke test). FE-909 is reverted under the per-fix fallback; its fix needs those worlds made consistent first (a test-rig change). **Who:** orchestrator. **Kind:** round.

### D19 One screenshot run for the round's later steps
- **What:** WP1 had its own screenshot run (identical to the baseline). The later steps share one `test:visual` run and one review page at the final verification, instead of one per step: each run takes about nine minutes on the shared rig, and the night is spent on page-test parts and gates. The review page names the spec of each changed shot, and the handover maps each spec to the step that changed it. Baselines are updated as provisional (D2). **Who:** orchestrator. **Kind:** process (deviates from plan §7 "screenshots per step").

### D20 The location screenshots stay for the owner
- **What:** the final screenshot run: 122 shots match their baselines, 3 differ (`location-complete` de on mobile and desktop, en on desktop). These 3 already differed before the round, and WP4 changes the location page further (credit lines). Their baselines are not updated: the owner judges the old and the new difference together. No other shot changed, so no provisional baseline was committed in the round. **Who:** orchestrator. **Kind:** round.

### D21 "Upcoming weekend" on a weekend is the running weekend (Q2)
- **What:** the owner keeps FE-508's reading: on Saturday and Sunday the range "weekend" runs from today 00:00 to Monday 00:00. Written into `docs/rules/site.md`. **Who:** owner. **Kind:** rule (`docs/rules/site.md`).

### D22 Safe link schemes on the event page as well (Q3, part 1)
- **What:** the owner widens the rule to every link from editorial data. Part 1, written now: the rule in `docs/rules/site.md` names the venue page and the event page (the event page already checks, FE-4801). Part 2 is open (Q7): whether links and markup inside the HTML fields (rich text, the event's organiser and free-text address, menu links from the settings) fall under it. **Who:** owner. **Kind:** rule (`docs/rules/site.md`).

### D23 A hint for a submit during an upload, later (Q4)
- **What:** the owner wants a hint or a disabled button when a form is submitted while an image uploads. Not in this round: a backlog item in `planning/backlog/leads.md` ("From `bugs-1`"). **Who:** owner. **Kind:** backlog.

### D24 A NOT_FOUND answer stays a 404 (Q6)
- **What:** the owner keeps D16: an answer whose GraphQL errors are all `NOT_FOUND` counts as no data, so the detail page answers 404; any other error throws (500). The rule is already in `docs/architecture.md`. **Who:** owner. **Kind:** rule (`docs/architecture.md`, unchanged).

### D25 The embed search box announces "no results" and "loading" in the page's language (Q5)
- **What:** the owner chose (a): the hidden announcement uses the same translated words as the visible list, and the test that looks for the visible text looks inside the list. Done in WP11. **Who:** owner. **Kind:** behaviour.

### D26 All HTML from the API is made XSS-safe before it is drawn (Q7, D22 part 2)
- **What:** the owner: every HTML content from the backend is sanitised against cross-site scripting before the site draws it, links included (only safe schemes). Written into `docs/rules/site.md`. Today's code breaks the rule wherever API HTML is inserted unchecked; WP11 records that as new bugs with `[BUG]` tests (block(55)). The fix needs a sanitiser that runs on the server and in the browser, a new dependency, so it is a later round. **Who:** owner. **Kind:** rule (`docs/rules/site.md`).

### D27 The three venue-page screenshots are approved (Q1)
- **What:** the owner approved every change in `location.png` (desktop, mobile) and `location-en.png` (desktop) of `content.visual.spec.ts`: Twitter → Bluesky (joint-1), "©:" → "©" (bugs-1 WP4), other map pins and the events block (event-place). The approved images are the baselines event-place stored in `9739a4e`; the golden files are byte-identical to them, so nothing is copied. Closes D20. **Who:** owner. **Kind:** round.
