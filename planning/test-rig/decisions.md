# Decisions: round `test-rig`

Each decision has a kind:
- **rule** goes into `docs/constitution.md`;
- **process** goes into the runbook or the orchestrator file;
- **round** matters only inside this round.

### D1 E2E runs against a real API in two modes
- **What:** e2e tests run in one of two modes:
  - `source` (default): the API is started from the `cm-monorepo` working tree, on whatever branch is checked out there, with a throwaway Postgres seeded for each run;
  - `url`: an already running dev install.
  
  There is no API image mode.
- **Alternatives:** an API image mode; only one of the two modes.
- **Why:** with these two modes, a feature that changes both repos can be tested before anything is pushed.
- **Who:** owner, 2026-11-24 (Q1).
- **Kind:** rule (part of D5).
- **Undo:** remove a mode from the e2e config.

### D2 Tests before the upgrade
- **What:** this test round comes first. The upgrade rounds follow, gated by its suite.
- **Who:** owner, 2026-11-24.
- **Kind:** round.
- **Undo:** none needed.

### D3 The e2e baseline is `cm-monorepo` `staging`, with the dev seed backported
- **What:** the e2e baseline is the API on `staging`. The dev seed, which exists only on `chore/upgrade`, is backported to `staging` first. That is monorepo work.
- **Alternatives:** run e2e against `chore/upgrade` once its contract test passes; or use the `staging` seed as it is.
- **Why:** the baseline should be the stable API.
- **Who:** owner, 2026-11-24 (Q2).
- **Kind:** round.
- **Undo:** point e2e at another branch.

### D4 The seed becomes independent of the weekday
- **What:** `cm-monorepo` is asked to make the dev seed produce the same feature-record IDs on every weekday. A pinned seed day (`--today`) is dropped, because the API filters by the real clock.
- **Who:** owner, 2026-11-24 (Q3).
- **Kind:** round (monorepo request).
- **Undo:** none needed.

### D5 What tests may reach
- **What:**
  - jsdom unit and component tests keep the strict rule: no network.
  - Browser tests (Playwright page tests) may reach only `127.0.0.1`: the mock API, the `cm-map` container and the Next dev server.
  - E2E tests may also reach the API on loopback, and in `source` mode they start it from the `cm-monorepo` working tree.
  - No test ever reaches production or any non-loopback host. A network guard enforces this.
- **Alternatives:** the strict rule for every layer.
- **Why:** browser and e2e tests are impossible without local servers.
- **Who:** owner, 2026-11-24 (Q4).
- **Kind:** rule. It is edited into `docs/constitution.md`, `CLAUDE.md` and `docs/testing/README.md` in WP1. The `cm-monorepo` dev-seed `DESIGN.md` row is changed there.
- **Undo:** revert the WP1 rule edits.

### D6 The map tiles stay local for now
- **What:** the tiles in `cm-map` (`berlin/`, gitignored) stay on this machine. `cm-map` `planning/backlog/stable-tile-source.md` holds the follow-up.
- **Who:** owner, 2026-11-24 (Q5).
- **Kind:** round.
- **Undo:** none needed.

### D7 Tests use the developer's map container
- **What:** tests use the same `cm-map:server` container on `127.0.0.1:4590` that is used for development, for fonts and, where a test needs them, the real style and tiles (D12). There is no separate subset image.
- **Alternatives:** a subset image with the data baked in.
- **Why:** it's one container with nothing extra to build, and the tiles don't change.
- **Who:** owner, 2026-11-24 (Q6, Q11).
- **Kind:** round.
- **Undo:** switch to the `subset` target of `cm-map`.

### D8 The Berlin Type fonts may be used in map images
- **What:** the map styling is private and the fonts belong to the client, so images may contain them.
- **Who:** owner, 2026-11-24 (Q7).
- **Kind:** round.

### D9 A test hook in the map, as a seam
- **What:** `services/CultureMap.ts` gets a test-only switch that turns off fade animations and exposes "map idle". Its exact form is in plan §5. It is inert unless the test env sets it.
- **Who:** owner, 2026-11-24 (Q8, approved in principle; the exact form is approved with the plan).
- **Kind:** round (seam).
- **Undo:** `git revert` of the WP2 commit.

### D10 Round name and cleanup
- **What:** the round is named `test-rig`. The spike's copied tiles and images are deleted (done 2026-11-24).
- **Who:** owner, 2026-11-24 (Q9, Q10).
- **Kind:** round.

### D11 The map server lives in `cm-map`
- **What:** the Dockerfile, the nginx config and the compose file live in `cm-map`, and both READMEs document them.
- **Who:** owner, 2026-11-24.
- **Kind:** round (done: `cm-map` commit `3ce9fed`, `cm-frontend` commit `ca032eb`).

### D12 UI tests use a flat map style
- **What:** browser tests load the map style from the mock API. By default it is a flat test style: a solid background, no tiles, and the fonts from `cm-map`. Pins, clusters, highlights, tour paths, labels and map controls render normally. Tests that are about tile rendering switch to the real `cm-map` style per test (`mapStyle: "real"`).
- **Alternatives:** use the real style everywhere and mask the map in screenshots (the admin approach); use the real style everywhere without masks.
- **Why:**
  - Tile rendering is not what most tests are about, and it adds noise.
  - The app's own layers are GeoJSON circles, lines and text with no dependency on the base style's layers or icons, so they render the same on a flat background.
  - It needs no production change.
- **Who:** owner proposal, 2026-11-24. The orchestrator checked it against `services/Map*.ts`.
- **Kind:** round.
- **Undo:** make `mapStyle: "real"` the default.

### D13 Branch
- **What:** the round runs on `chore/upgrade` (from `staging`). The upgrade rounds follow on the same line.
- **Who:** owner, 2026-11-24 (Q12).
- **Kind:** round.

### D14 The orchestrator commits each accepted step in test rounds too
- **What:** the orchestrator commits each accepted step by explicit path. The owner pushes. Runbook §1 and §3 are changed to match in WP1.
- **Who:** owner, 2026-11-24 (Q13).
- **Kind:** process.
- **Undo:** the owner commits per phase again.

### D15 No Vitest browser mode for now
- **What:** Playwright page tests are the browser layer. Vitest browser mode is revisited if component-level real-layout tests turn out to be missing.
- **Who:** owner, 2026-11-24 (Q15).
- **Kind:** round.

### D16 Both clocks are pinned in page tests
- **What:** page tests and screenshots run with one pinned moment:
  - a hybrid `Date` preloaded into `next dev` (`new Date()` pinned, `Date.now()` ticking from the pin);
  - `page.clock.install` at the pin in the browser, so time runs on from the pin (changed by D24); screenshots fix it right before the shot;
  - `Europe/Berlin` on both sides.
  
  E2E keeps dates relative to today.
- **Why:** a spike showed that server and browser match to the millisecond with no hydration warnings.
- **Who:** owner, 2026-11-24 (Q16).
- **Kind:** round. The harness is described in `docs/testing/README.md`.

### D17 The mock data is recorded from the seeded API
- **What:** the mock data set is recorded from the API running the dev seed, not written by hand. Details in Q22.
- **Who:** owner, 2026-11-24 (Q17).
- **Kind:** round.

### D18 Bug ID blocks; no e2e-only proofs
- **What:** the ID blocks are as in plan §4a. A bug found in e2e also gets a jsdom or page-test proof.
- **Who:** owner, 2026-11-24 (Q18).
- **Kind:** round.

### D19 Screens list
- **What:** the pre-marked list in `work/test-rig-screens.md` is accepted as the scope, and it is copied into the plan appendix. More screens get added later, guided by bug fixes.
- **Who:** owner, 2026-11-24 (Q19).
- **Kind:** round.

### D20 Monorepo requests are under way
- **What:** the owner started a `cm-monorepo` session with the request. The order is: seed independent of the weekday, then the backport to `staging`, then the entry point, the `DESIGN.md` row and the admin map URL.
- **Who:** owner, 2026-11-24 (Q20).
- **Kind:** round.

### D21 Read-only map probe
- **What:** the WP2 seam includes `window.cmMapProbe` (plan §5), active only when `NEXT_PUBLIC_TEST_HOOKS === "1"`.
- **Who:** owner, 2026-11-24 (Q21).
- **Kind:** round (seam).
- **Undo:** `git revert` of the WP2 commit.

### D22 Recording waits for the seed on `staging`
- **What:** the mock data is recorded (WP3) only once the dev seed is on `cm-monorepo` `staging` (D20). Until then, the steps that need the recorded data wait: WP3, WP7 and WP8–WP13.
- **Alternatives:** record now from the `chore/upgrade` seed and re-record later.
- **Who:** owner, 2026-11-24 (Q22).
- **Kind:** round.

### D23 Gate scripts follow `cm-monorepo`
- **What:** the gate is split into three scripts:
  - `test:gate`: jsdom plus Playwright page tests, without `[BUG]` tests;
  - `verify`: typecheck, lint and `test:gate`;
  - `verify:step`: typecheck, lint and `test:all` (all layers including `[BUG]` tests, then `check-bugs`). This is the gate of every step.
  
  `test:visual` and `test:e2e` stay separate. If `verify` takes longer than about 5 minutes, it keeps a tagged core set. E2E joins `verify:step` once the monorepo entry point exists and its runtime is known.
- **Who:** owner, 2026-11-24 (Q23).
- **Kind:** process. Runbook and orchestrator file are edited in WP1.

### D24 The browser clock runs on from the pin (changes D16)
- **What:** the browser clock starts at the pin with `page.clock.install` and runs on. It is fixed with `setFixedTime` only right before screenshots.
- **Alternatives:** always fixed, with tests advancing time by hand.
- **Why:** with a fixed clock, lodash `debounce` never fires, and the app debounces every resize handler and the location autocomplete.
- **Who:** owner, 2026-11-24 (Q24).
- **Kind:** round.

### D25 Page tests and `npm run dev` don't run together
- **What:** page tests use `.next/` in the repo root, as `npm run dev` does. Rule: no `npm run dev` in this repo while page tests run; the runner stops with a message if 4501 or 4580 is taken.
- **Alternatives:** a `distDir` switch by env in `next.config.js` (a seam).
- **Who:** owner, 2026-11-24 (Q25).
- **Kind:** round. Documented in `docs/testing/README.md`.

### D26 More owned paths for WP1
- **What:** WP1 also owns `scripts/test/check-bugs.mjs` (only the rule that counts `test/browser/` as Playwright tests), `test/browser/clock-preload.cjs`, `test/browser/net-guard-preload.cjs` and `test/app-shell/viewport-helper.test.ts`.
- **Who:** owner, 2026-11-24 (Q26).
- **Kind:** round.

### D27 Page tests run in `test:all` by default
- **What:** `run-suite` runs the page tests by default; `--skip-browser` leaves them out.
- **Alternatives:** an opt-in `--browser` flag.
- **Who:** owner, 2026-11-24 (Q27).
- **Kind:** process (part of D23).

### D28 The pinned moment
- **What:** page tests pin both clocks to `2030-03-28T10:37:00+01:00` (Thursday, Europe/Berlin, before the DST change on 2030-03-31). WP3 records the data on the pinned day (D33).
- **Why:** in the future, so the one-year consent cookie doesn't expire against the real clock; near a DST change, so date code is exercised.
- **Who:** owner, 2026-11-24 (Q28).
- **Kind:** round.

### D29 `idleCount` in the map probe
- **What:** `window.cmMapProbe` also exposes `idleCount`, which goes up on every `idle`, so a test waits for the next idle after its action.
- **Who:** owner, 2026-11-24 (Q29).
- **Kind:** round (seam).
- **Undo:** `git revert` of the WP2 commit.

### D30 WP1 also changes the bug check's failure rules and owns a few doc lines
- **What:** beyond D26, WP1 changes `scripts/test/check-bugs.mjs` so that a network-guard or unmatched-mock failure is never a proof by assertion, matches assertion patterns of Playwright rows only against the error's own message, and counts a missing **Proven by** file in a full run as an error. It adds `test/scripts/check-bugs.test.ts`, and brings `docs/templates/plan.md`, `docs/testing/bug-policy.md` and `docs/architecture.md` in line with D23.
- **Why:** the WP1 reviews found that, without these, a guard hit or a crash next to an `expect(` could pass as a `[BUG]` proof, and old gate names remained in the docs.
- **Who:** orchestrator, following the Opus reviews of WP1a and WP1b, 2026-11-24. Reported to the owner.
- **Kind:** round.
- **Undo:** revert the WP1b commit.

### D31 The map probe also reports layers and point coordinates
- **What:** beyond D21 and D29, `window.cmMapProbe` has `hasLayer(layerId)`, and `renderedFeatures` returns each point's `coordinates`. `idle` also turns false on every `render`. The test fixture waits for the app's own layer (`waitForMapReady`) before reading the map.
- **Why:** the WP2 review found that later map tests (Appendix B, M2, M4, M5, M8) could not find clusters on screen or tell "layer missing" from "no results" without them, which would have forced a second production change.
- **Who:** orchestrator, following the Opus review of WP2, 2026-11-24. Reported to the owner.
- **Kind:** round (seam).
- **Undo:** `git revert` of the WP2 commit.

### D32 The recording API runs from a separate monorepo worktree on `staging`
- **What:** the recording run uses a `git worktree` of `cm-monorepo` on `staging`, in a directory outside both repos, with its own `npm install` and core/Prisma build. The main monorepo checkout never switches branch.
- **Why:** another session works in the main checkout on `chore/upgrade`, and `e2e:serve-api` serves whatever is checked out.
- **Temporary:** only so that both repos can work in parallel. The recorder and the e2e runner take the monorepo path as a setting, not a fixed worktree path. The worktree is removed at the latest when the round closes.
- **Alternatives:** an export with `git archive`; checking out `staging` in the main checkout (ruled out).
- **Who:** owner, 2026-11-25.
- **Kind:** round.
- **Undo:** `git worktree remove` of that worktree.

### D33 The recording API runs on the pinned clock
- **What:** the recorder starts the API with an offset clock that starts at the pin (D28), through a preload from this repo in `NODE_OPTIONS`. No date is shifted. A self-check stops a run whose API ignored the clock. Shifting after recording stays as a fallback mode of the recorder.
- **Why:** a whole-day shift moves the weekdays the seed relies on, and the app's list queries send dates computed from "today".
- **Alternatives:** shift after recording, only on Thursdays or on any weekday.
- **Who:** owner, 2026-11-25 (Q31). Rewords D28.
- **Kind:** round.

### D34 One source image per photo
- **What:** the repo keeps one file per photo: the seed's source image (the owner resized them to about 300 kB or less). Every size URL in the recorded answers points at that file, served by the mock.
- **Why:** small repo; the sizes look the same to the tests.
- **Alternatives:** the 480 px variants; every variant.
- **Who:** owner, 2026-11-25 (Q32).
- **Kind:** round.

### D35 The recorded world is the default scenario
- **What:** `world` becomes the default scenario of the page tests; each smoke spec gets `test.use({ scenario: "smoke" })`, with no assertion change.
- **Who:** owner, 2026-11-25 (Q33).
- **Kind:** round.

### D36 WP3 owns extra paths
- **What:** besides the plan's list, WP3 owns the `{ unmatched }` hook in `test/mock-api/server.mjs`, `test/mock-api/scenarios/world.mjs` and the registry line in `index.mjs`, `test/mock-api/world.test.ts`, `scripts/test/record-clock-preload.cjs`, `test/browser/world/`, the default in `test/browser/fixtures/index.ts`, the smoke `test.use` lines and the README rows. The fixture check runs as a Vitest file inside the gate.
- **Who:** owner, 2026-11-25 (Q34).
- **Kind:** round.

### D37 Missing seed pages are known bugs; page tests check presence, not content
- **What:** nav and footer pages without a seed page are recorded as not found and listed as known bugs, each proven by a `[BUG]` test that expects the page with its title. The seed gets the pages in a later round. In general, page tests check that content is present (and maybe its title), not the content itself, unless rendering that content is the subject of the test.
- **Who:** owner, 2026-11-25 (Q35).
- **Kind:** rule (tests): `docs/testing/README.md` gets the second sentence in WP3b.

### D38 WP4 and WP5 run now, in parallel with WP3
- **What:** the round goes on past WP3. WP4 (app shell) and WP5 (lists and filters) start while WP3 is still running. They are jsdom steps with small inline inputs, so they need no recorded data (plan §7). Each step still gets its own gate and commit, one gate at a time.
- **Why:** the owner asked to prepare the next steps in advance and to speed up delivery (2026-11-25).
- **Who:** orchestrator, on the owner's request; the owner confirmed on 2026-11-25 that the stop after WP3 no longer applies (Q36).
- **Kind:** round.

### D39 Up to five agents at once; WP8 is prepared ahead
- **What:** up to five agents run at once (this replaces "one page-test agent and two jsdom agents" in plan §7). WP6 starts now. WP8 is prepared now: case list and specs written against the recorded world, typechecked, but not run. Its first Playwright run waits until WP3b is committed. Only one agent runs Playwright at a time; until WP3b, no agent runs it.
- **Why:** the owner asked to speed up delivery, with at most five agents (2026-11-25). Page tests still share one port and one `.next` folder.
- **Who:** owner (the limit and WP8), 2026-11-25; the run order is the orchestrator's.
- **Kind:** round.

### D40 Test layer: jsdom by default
- **What:** jsdom covers presence and content of a page, rendered data, texts in both languages, logic, request variables, form validation and payload, upload state with fake timers, and `getStaticProps` / `getServerSideProps` results. A page test needs a browser-only reason, named in its `describe` or a one-line comment: applied styles and layout, breakpoints, visibility and overflow; focus, keyboard, scroll lock, gestures, animations; the real map; real routing across the stack; cookies and storage; the clock across the stack; file pickers, `beforeunload`, new tabs.
- **Why:** the prepared page tests were 363 tests but 926 runs; the gate would have grown to 30–40 min.
- **Who:** owner, 2026-11-25 (replan after WP7).
- **Kind:** rule (tests): `docs/runbook.md` §6 "Choosing the test layer"; `docs/testing/README.md` "Which layer" (WP8r).

### D41 Bands: per band only where the look differs
- **What:** per-band layout and interaction tests only for the header, the drawer (with the desktop chevron), the homepage, the consent banner, the quick-search overlay and the phone menu. A component that switches once at a width gets one band on each side. Everything else runs at `@desktop`, plus `@mobile` where the code branches on touch or width.
- **Who:** owner, 2026-11-25.
- **Kind:** rule (tests), as D40.

### D42 Languages: German per behaviour, English once per route pair
- **What:** one language per behaviour (German). English gets one test per route pair (address, texts, language switch).
- **Who:** owner, 2026-11-25.
- **Kind:** rule (tests), as D40.

### D43 Gate budget and a parallel-execution trial
- **What:** the page-test part of `verify:step` stays at about 5 min or less. After WP8r, Playwright is tried with 3 and 4 workers and `fullyParallel` against the one `next dev` and mock API, once the mock is checked (or made) free of state shared between tests. The fastest setting that passes `--repeat-each=3` of the whole browser folder with 0 flakes is committed as its own step; if none passes, 1 worker stays and the reason is logged.
- **Who:** owner, 2026-11-25.
- **Kind:** process: `docs/runbook.md` §12.

### D44 Coverage, as in cm-monorepo (step WPcov)
- **What:** `@vitest/coverage-v8` at the vitest version, `npm run test:coverage`, reports in `test-results/<id>/coverage/`, `scripts/test/coverage-report.mjs` ported from the monorepo (read with `git show`, no checkout there), `docs/testing/coverage-exclusions.md`. Not in the gate; runs alone. Defaults until the owner answers: no target yet, baseline first (Q52); jsdom only (Q53).
- **Who:** owner, 2026-11-25.
- **Kind:** process: `docs/runbook.md` §4 step 7, §12.

### D45 Render check per page type and band
- **What:** `test/browser/render/` holds one page test per page type, at each band where its look differs (at least `@mobile` and `@desktop`): no console or hydration error and no failed request, visible landmarks with a real size inside the viewport, no horizontal overflow, and a few computed styles taken from the theme. Route twins once per pair, in English. `test:visual` (WP13) stays the screenshot layer outside the gate; every UI, styling or rendering library upgrade runs it and the owner reviews changed screenshots.
- **Why:** owner: jsdom tests the DOM tree, not the applied styling.
- **Who:** owner, 2026-11-25.
- **Kind:** rule (tests): `docs/runbook.md` §6 and §11.

### D46 WP8 stays committed; WP8r follows on top
- **What:** WP8 (7ae691e) was committed before the replan arrived. WP8r triages it as a follow-up commit; no revert, no amend.
- **Who:** orchestrator, confirmed with the forked session; owner said "please continue", 2026-11-25.
- **Kind:** round.

### D47 No Next.js test mode (`experimental.testProxy`) for parallel page tests
- **What:** the parallel trial (D43) uses public APIs only. The mock keeps the `world` scenario for the whole run; smoke tests run in their own serial projects before the parallel group (amended after the trial: Playwright skips the dependents of a project with a failed test, and the parallel group always holds failing `[BUG]` tests, so smoke cannot come after it; therefore no `[BUG]` test may live in `smoke/`). Per-test state the browser can carry (map style, unmatched requests caused by the browser) is keyed by a test id in a cookie or header. Unmatched server-side requests go into one run-level list that fails the run and names the request (also at one worker, where they used to fail the test that caused them; accepted). A parallel test cannot override a request the Next server makes; such specs go in `smoke/`. If the trial still flakes, the gate stays at one worker with the triaged test set.
- **Why:** `testProxy` has been experimental since Next.js 13.4.16 (2023), is not in the official docs, has no stated plan to become stable, and regressed in a 16.3 minor release; this round's upgrade work moves Next.js towards 16. It would also need a seam in `next.config.js`.
- **Who:** owner raised it and had it researched, 2026-11-25; decided by the orchestrator in the chat.
- **Kind:** round.

### D48 Coverage: target and layers
- **What:** the target is 80–90 % of lines and branches of the include set, measured on jsdom, at the end of the testing programme (Q52 A). Coverage is collected three ways: jsdom, the browser layers (page tests and e2e), and a merged total (Q53 A and B); the browser and total collection is a later step (WPcov2), with its own dev dependency and install.
- **Who:** owner, 2026-11-25.
- **Kind:** process.

### D49 The coverage install's moves of build-time packages are accepted
- **What:** `@babel/parser`, `@babel/types`, two Babel helpers and `source-map-js` moved within their semver ranges through the `@vitest/coverage-v8` install (Q56 A). A `npm run build` checks them before the round ends, run against the mock API in the gate worktree, so no development API is needed.
- **Who:** owner, 2026-11-25 (the build target is the orchestrator's choice).
- **Kind:** round.

### D50 Owner answers Q37–Q55
- **What:** Q37–Q41, Q43–Q45, Q54 confirmed as assumed. Q42 A: English pages use British English formats (DD/MM/YYYY), never the US order. Q46: SEC-701 stays as recorded, no fix this round. Q47: possibly a bug; a read-only look at the monorepo decides what the best empty id filter is. Q49: intended, a possible feature. Q50 B: `next.config.js` gets `distDir: process.env.NEXT_DIST_DIR || ".next"` (a build-config seam) so e2e and page tests can run side by side. Q51 B: embeds are German only by design, so FE-1202 and FE-1205 are not bugs. Q55 B: no " UHR" on the event detail page is intended.
- **Who:** owner, 2026-11-25.
- **Kind:** round; Q51 and Q55 also go to "Decided as intended" in `docs/known-bugs/README.md`.

### D51 The empty id list of the embedded map is a frontend bug
- **What:** for `ids=` the embedded map sends `where: { id: { in: 0 } }`. The API's `where` is a free JSON scalar passed to Prisma, so the wrong type is never checked and the result depends on Prisma's coercion (unverified, may differ on Prisma 7). Recorded as a low bug in WP12 phase 2 (ID FE-1206): the map with an empty id list shows no locations without asking the API, or asks with `in: []`. API notes go to the monorepo.
- **Who:** owner asked for the check (Q47); decided by the orchestrator from the monorepo reading, 2026-11-25.
- **Kind:** round.

### D52 Past events are the API's job, not a frontend bug
- **What:** the API unpublishes an event once it has no date from today on (owner, Q48). FE-1001 is withdrawn: its test becomes a normal test pinning that the unfiltered list sends no lower bound, and "Decided as intended" gets a bullet. The recorded "Event: past" goes to the monorepo notes.
- **Who:** owner, 2026-11-25.
- **Kind:** round.

### D53 Page tests run in two passes: production build in parallel, smoke on next dev
- **What:** `test:all` and `verify:step` (and `test:gate`, `test:browser`) run two Playwright passes, both required:
  - **main pass:** `next build` into `.next-pagetest` (the `distDir` seam of D50) and `next start`, at the parallel worker count, for every page-test folder except `smoke/`;
  - **dev pass:** `next dev`, one worker, for `smoke/` plus the render check at `@desktop` (React's development warnings, such as hydration warnings, show only there).
  FE-806 (a React development warning) moves to jsdom. In the production pass the render check lists the data prefetches of the missing seed pages as known, tied to FE-101–109 (the English twins are prefetched too).
- **Why:** measured: production build 24 s plus 1:23 at 4 workers with no flake, against 5:45 on `next dev` at one worker, and `next dev` reloads pages mid-test under parallel load.
- **Who:** owner, 2026-11-25 ("have a smoke test run separated from the other playwright tests; both should at least be run at a test:all or verify:step run").
- **Kind:** rule (tests): `docs/testing/README.md`, `docs/runbook.md` §12.

### D54 Production-pass findings of the render check
- **What:**
  - FE-802 (error pages keep the generic title) stays: a first check suggested it does not reproduce on the production build, but the gate showed it does (corrected the same day).
  - The 500 page's language link prefetches the other language's 500 page data, which Next answers with status 500: listed as known, by exact path, in the 500-page render check only.
  - `/karte` prefetches the detail of a location the recording lacks (`agentur-ostlicht`): a gap in the recorded world. Superseded by D56.
- **Who:** orchestrator, 2026-11-25.
- **Kind:** round.

### D55 One run, no repeat runs, to accept the worker count
- **What:** the parallel setting is accepted after one clean run; no `--repeat-each` checks. A flake seen later goes into `docs/testing/flaky-tests.md` and can lower the worker count. Replaces the `--repeat-each=3` rule of D43.
- **Who:** owner, 2026-11-25 ("please only run the tests once. we will learn of any flakiness in subsequent rounds").
- **Kind:** process: `docs/runbook.md` §12.

### D56 The recorded world holds every detail page its lists and tours link to
- **What:** the record set records the detail of every location, event and tour (with its stops) that a recorded list, tour or page links to, in both languages, so production-build prefetches and server-side rendering find an answer. The known-prefetch entries for single missing locations in the render check are removed. Recorded after the monorepo session's verification, from the staging worktree.
- **Why:** in the production pass, `next/link` prefetches run the target's `getStaticProps` on the server; the gate test-rig-wppar showed 404s and unmatched server requests for linked details missing from the recording, varying by viewport.
- **Who:** owner, 2026-11-25 (option A).
- **Kind:** round.

### D57 Block prefetches in page tests; record searches, filters and map results instead of every detail
- **What:** replaces D56. Page tests stop the browser's prefetch requests (`/_next/data/…` marked as prefetch) in a fixture, so the production pass behaves like `next dev` and never asks for linked details nobody visits; the render check keeps its full failed-request rule, and the known lists for missing locations and for the FE-101–109 prefetches go. The record set does not grow by detail pages; it grows by what the owner wants covered: search queries (quick search, keyword searches), filter lists (each taxonomy filter, combined filters, event date ranges) and map results (geojson and location ids per filter), in both languages where the request differs.
- **Why:** recording every linked detail would add about 330 records and take the recorded data from about 8 MB to about 23 MB; prefetching is Next.js behaviour, not the site's.
- **Who:** owner, 2026-11-25.
- **Kind:** round.

### D58 Error pages for unknown routes and for backend errors are covered
- **What:** a new step WPerr (after the two-pass rig, before WP9 phase 2) makes sure the site shows the 404 page for unknown routes and the 500 page for backend errors:
  - **routes (exist, checked for gaps):** an unknown path, an unknown slug on every route pair, an unknown tour stop answer 404 with the not-found page;
  - **backend errors (new):** when the API answers HTTP 500, a GraphQL error, or cannot be reached while a page renders on the server, the page answers 500 with the 500 page (not a crash, not a 404, not an empty page); jsdom pins what each `getStaticProps` / `getServerSideProps` does with such an answer; page tests in the production pass check the status and the page;
  - **client-side lists:** a failed list or search request shows the error message (FE-1004 for events; the same for locations and quick search).
  The mock gets stateless failure triggers (reserved slugs or variables that always answer 500, a GraphQL error or a dropped connection), so the tests run in parallel without overrides. Wrong behaviour found becomes `[BUG]` tests and entries.
- **Who:** owner, 2026-11-25.
- **Kind:** round.

### D59 WPerr and WP9–WP12 phase 2 run in parallel
- **What:** the working agents of WPerr, WP9, WP10 and WP11 work at the same time (WP12 when a slot frees), each in its own folders and with its own ID block. Playwright runs one at a time behind a lock directory (`mkdir` as the atomic take, `rmdir` as the release); the orchestrator's gates and holds for other sessions take the same lock. Gates and commits stay one step at a time, in the order the steps finish.
- **Why:** the owner asked to parallelize. Only the ports 4501/4580 are shared; the production build depends on app code, which no step changes.
- **Who:** owner request, orchestrator decision, 2026-11-25.
- **Kind:** round.

### D60 The map test probe gets `jumpTo`
- **What:** `window.cmMapProbe` (only with `NEXT_PUBLIC_TEST_HOOKS`, frozen) gains one method, `jumpTo(lng, lat, zoom)`, which calls `map.jumpTo`. Page tests set the camera exactly and find a pin by its id instead of dragging the map until some pin is free. `docs/architecture.md` describes the probe as able to set the camera for tests. A jsdom test in `test/app-shell/map-test-hook.test.ts` pins the method.
- **Why:** where the map starts varies (initial fit, a render delay), so drag-based helpers landed on different pins; 18 of 43 map tests failed even at 1 worker. WP12's embed tests have the same need.
- **Who:** owner (Q57, A), 2026-11-25.
- **Kind:** seam.

### D61 Coverage of the browser layers (WPcov2)
- **What:** Q58 A: `next.config.js` gets an env-gated coverage build: `CM_COVERAGE_BUILD=1` turns on server source maps and turns off server and client minification; the coverage build uses its own folder `.next-pagecov`; without the flag the config resolves as before. Q59 A: dev dependencies `monocart-coverage-reports` and `vitest-monocart-coverage` in one install, exact versions; the move of `acorn` in the production tree, within semver, is accepted and checked with one `npm run build` against the mock. Q60 A: e2e is measured in the browser only if a spike shows the `next dev` bundles map back, otherwise not measured; the page tests' dev pass is not measured. Defaults: one shared include module for jsdom and browser coverage, a root `mcr.config.mjs`, `[BUG]` tests counted, coverage outside the gate, extra tabs not measured.
- **Why:** D48 asks for coverage of jsdom, the browser layers and a merged total; the server build has no source maps without the switch.
- **Who:** owner, 2026-11-25.
- **Kind:** process (seam: build config).

### D62 Screenshots include open interactive states (WP13)
- **What:** `test:visual` also shoots open comboboxes and autocompletes, the open date selector, the open quick search with results, the homepage highlights (carousel and card list) and the opened embed selectors. The component states are taken on desktop only (owner); the homepage highlights in both of their layouts (carousel below 720 px, card list from 720 px).
- **Why:** owner: the resting pages alone do not show what a styling upgrade breaks in these widgets.
- **Who:** owner, 2026-11-25.
- **Kind:** scope.

### D63 Screenshots: header at every breakpoint, the whole content of a page
- **What:** `test:visual` shoots the header on both sides of every threshold that changes it (theme breakpoints and the header's own 1360 px rule), including the width where the primary navigation goes into one line; English once at the widest width. Page shots capture the whole content: on desktop the viewport is made as tall as the scrolling content panel, on mobile the same or the full page; map shots stay at the viewport. The embedded tour shots (embed page and tour creator preview) show the tour itself: the map canvas with stops and path, made deterministic by a forced answer order. Element clips leave at least 20 px around the element on every edge.
- **Why:** owner: the desktop band misses the header's own breakpoint, and most important content was below the fold in the baselines.
- **Who:** owner, 2026-11-26.
- **Kind:** scope.

### D64 One visual run writes the reworked baselines
- **What:** after the D63 rework, a single `test:visual` run writes the new baselines; the two repeat runs with no differences (plan WP13 gate) are not done for this set. The earlier set passed them.
- **Why:** owner: time.
- **Who:** owner, 2026-11-26.
- **Kind:** process. Consequence: the waits, the fixed clock and the hiding of moving parts passed repeat runs twice before (the first set and the creator re-shoot). Unrepeated are only the new mechanisms: header shots via a resized viewport, the content-tall viewport, and the embedded tour with its canvas visible (a known race held by a forced answer order). These go to the handover's "Not verified".

### D65 The WP13 baselines are approved
- **What:** the owner approves the full set of WP13 screenshot baselines in `test/browser/__screenshots__/` as the reference for `test:visual`.
- **Why:** reviewed in the slideshow of the set.
- **Who:** owner, 2026-11-26.
- **Kind:** scope.

### D66 Repeat runs in the final verification
- **What:** the plan's "test:browser and test:visual pass, each run twice" is met as follows. `test:browser`: the three consecutive full gates on the final tests (WP13, hardening, WPcov2), each green with no regression, count as the repeat runs; the final `verify:step` adds one more. `test:visual`: one compare run against the approved baselines in the final verification; it is also the first repeat of the mechanisms D64 lists.
- **Why:** owner, for the visual set: "one run is enough"; the browser tests already ran green three times in a row on the final code.
- **Who:** orchestrator, 2026-11-26 (owner unattended; logged).
- **Kind:** process.

### D67 Case rows tested without their ID in the title
- **What:** the must-have rows M3, E1, E3, F3, F4 and V1 count as covered by tests that do not carry the row ID in their titles: M3 `test/map/filter-map-order.test.tsx` and `test/map/locations-filter.test.tsx`; E1 `test/events/events-date-ranges.test.tsx`; E3 `test/events/events-filter.test.tsx`, `events-filter-panels.test.tsx`; F3 `test/suggestions/location-form-flow.test.tsx`, `event-form.test.tsx`; F4 `test/suggestions/event-dates-pick.test.tsx`; V1 `test/browser/visual/*.visual.spec.ts`. The titles are not renamed. `test/browser/shell/backend-errors.spec.ts` uses `S11-n` for backend errors although row S11 is the loading bar; left as is and named in the handover.
- **Why:** the tests exist and pin the rows; renaming titles changes `[BUG]` Proven-by lines and the review list for no gain.
- **Who:** orchestrator, 2026-11-26 (owner unattended; logged).
- **Kind:** process.
