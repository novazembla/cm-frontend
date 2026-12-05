# Runbook

How work on this repo is planned, run and closed. It covers both kinds of round, the test round and the upgrade round. This file holds the rules. The agent definitions in `.claude/agents/` carry the rest: `orchestrator.md` adds the practical how-to (commands, known traps, what to tell the owner); `worker.md`, `reviewer.md`, `design-note.md` and `runner.md` hold the rules each kind of subagent follows (§7).

**Binding next to it:** the repo `CLAUDE.md` and `docs/testing/bug-policy.md`. Where they differ from this runbook, the bug policy wins.
**Other long-lived documents:** `docs/architecture.md` (how the site is built), `docs/rules/` (the rules the site and its contract with the API obey, one file per area), `docs/testing/README.md` (the test rig: commands, helpers, limits).

This runbook names no module, round or decision. Those belong in a round's plan and handover. It follows the monorepo's runbook; the differences come from a smaller repo: one app, a runner for jsdom tests (Vitest) and one for page, visual and end-to-end tests (Playwright), no database, and an API that lives elsewhere.

## 1. Terms

- **Round:** one goal, one plan, one commit range on one branch, one handover.
  - A round **starts** when the owner approves its plan. It **ends** when the owner accepts its handover (§15). Work found after that is a new round with the next name (`next-deps-2`).
  - A round has a **kind**:
    - **test round:** pins today's correct behaviour of an area with normal tests and proves every bug it finds with a `[BUG]` test. It does not fix bugs and changes production code only through seams the owner approved.
    - **upgrade round:** changes production code, dependencies or the toolchain: a library upgrade, a refactor into shared modules, or a batch of bug fixes. It keeps every pinned behaviour and **closes** bugs.
  - Name: a short lowercase slug (`next`, `chakra`, `tests-map`). It is used in `planning/<round>/`, in run ids, in `scripts/test/bug-scopes.mjs` and in the git tag `round/<round>`.
  - Two rounds never run at the same time on one branch.
  - A round's branch starts from `staging`, the base branch of this repo (not `main`); its range, diffs and pull request are against `staging`.
- **Step (WPn):** one unit of work inside a round, with owned paths, one working agent, one review and one gate.
  - In an upgrade round, one step is **one commit** and leaves the tree green.
  - In a test round, steps write their tests in their own new directories; the orchestrator commits each accepted step, as in an upgrade round (§14).
  - Steps are numbered `WP0`, `WP1`, … in the plan. WP0 is the baseline and the harness work. A step added later gets the next free number.
- **Run:** one execution of a test command, with its own `CM_TEST_RUN_ID` (`<round>-wpN`, plus a suffix for a re-run: `<round>-wpN-2`).
- **Spike:** a time-boxed experiment in `work/` or in a worktree. It changes no file of the tree and ends with a findings note in the plan.
- **Design note:** a read-only note written before a groundwork step (§3).
- **Ledger:** the list of `[BUG]` tests and how each fails (by assertion, crash or timeout), plus any that pass. `test:all` prints the counts and `check-bugs` writes `test-results/<run id>/bug-report.md`; compare that report between steps. It catches what counts hide: a `[BUG]` test turning green while another starts failing, or one failing for the wrong reason.

## 2. Where things live

| Place | What | Lifetime | Committed |
|---|---|---|---|
| `docs/` | architecture, the product rules (`rules/`), this runbook, `rounds.md`, templates, bug policy, the test README, the bug lists, the security view, flaky tests | as long as the code; kept current | yes |
| `planning/<round>/` | `plan.md`, `decisions.md`, `handover.md` of an open round | until the round closes (§15) | yes |
| `planning/backlog/` | plans and collected work nobody has scheduled yet | until a round takes them on, or the owner drops them | yes |
| `work/` | briefs, `_common.md`, scratchpad, design notes, baselines, logs, the owner question file (`<round>-questions.md`, §5), spike folders; every entry named `work/<round>…` | until the round closes | no (gitignored) |
| `test-results/` | run reports | until the round closes | no (gitignored) |

Rules:
- `docs/` holds no round history and no stored facts that go stale: no versions (they are in `package.json`), no counts, no line numbers (**Where** is `file › function`).
- A document in `docs/` never cites `work/`. It cites `planning/` only to point at open work, never as the home of a rule. What a later round must read moves into `docs/` or `planning/backlog/` at the close (§15).
- A handover cites nothing in `work/`. If a number or list matters, the handover states it.

## 3. Roles

- **Owner:**
  - approves the plan. After that the round runs without the owner, apart from the questions below;
  - decides every behaviour and contract question, every changed assertion or snapshot, every deleted test, every seam, every dependency or bug fix outside the plan, every exemption, and every change that needs the monorepo;
  - pushes and merges. The owner does not commit; the orchestrator commits each accepted step in both kinds of round.
- **Orchestrator** (the session running the round):
  - plans, writes briefs, starts agents, checks every result itself, keeps the shared documents and talks to the owner;
  - does **not** implement. Small fixes after a check are fine and are logged: a lint error, a reference in the bug list, and small review findings (up to about three local edits that need no new design). A fix that needs a red-first test or touches several modules goes back to the working agent;
  - **accepts and commits** each step (§14), in both kinds of round. It never pushes, amends, rebases, resets or force-pushes;
  - fixes small things that change no behaviour without asking, and logs them: stale wording in the round's documents, typing-only fixes, comment fixes, harness glitches that do not change what a test asserts. Anything a visitor, the API or a test assertion could observe goes to the owner;
  - prepares the next step while the current one is in review or in the gate.
- **Working agents** (agent type `worker`, Sonnet, one per step) write all code and tests and run the targeted checks: every step, including WP0's harness work, seams, spikes, groundwork steps, dependency bumps and rote work. A working agent that meets a judgement call (a contract doubt, test or code wrong, a gap in the design note) stops and reports.
- **Design note** (agent type `design-note`, Opus): before a **groundwork** step (the first shared module, seam, spike or design that later steps build on), it writes `work/<round>/design-WPn.md`: module interfaces, file layout, the pattern the later steps follow, and the traps the plan lists. It starts from a code map made by a Sonnet agent, not from its own reading of the tree. The working agent gets the note in its brief.
- **Reviewer** (agent type `reviewer`, Opus, fresh and read-only; **one** per step that changes behaviour or production code, not one per half of a step):
  - gets the plan step and the diff, **not** the working agent's report and not the orchestrator's conclusion;
  - for a security fix, tries bypasses: the route twin, other input paths, the copies of the pattern;
  - checks the working agent's breaking-change table against the diff and the guides, without redoing the research;
  - runs a command only to prove or disprove a specific finding. It does not re-run the step's tests or the gate;
  - a re-check after fixes goes to a fresh reviewer with a narrow brief (the finding and the fix diff), not back into the first reviewer's context.
- **Runner** (agent type `runner`, Sonnet, read-only): runs the targeted test and check commands the orchestrator names, reads logs and reports, inspects screenshot differences, and reports a summary. The orchestrator uses it instead of taking long output into its own context.
- **Advisor** (Opus): the `advisor` tool if the session has it, otherwise a read-only Opus agent. **Only the orchestrator consults it**, a handful of times per round: before the plan is final, on contract questions and seams, on test-or-code doubts and judgement calls agents report, and before the final report. No subagent calls it. Subagents inherit the tool together with a session reminder that tells them to call it, so the ban is written where each subagent reads it: the four agent definitions carry it, and the brief of any other agent (Explore, Plan, general-purpose) states it.
- Read-only agents report findings; they write no tests and no entries.
- **Only the orchestrator** (or an agent it authorises for one step) edits the pattern table in `docs/known-bugs/README.md`, `docs/testing/flaky-tests.md`, and the round's plan, decisions and handover. An agent edits its **own** bug entries.
- **Bugs the orchestrator finds** while planning become planned `[BUG]` cases with pre-assigned IDs in the plan, or an entry with `**Proven by:** pending – <reason>` that the handover lists.

## 4. Phases

1. **Read in.** The newest entries in `docs/rounds.md` and the handover of any open round, this runbook, the bug policy, the test README, the product rules of the area (`docs/rules/`), the bug-list entries of the area (`check-bugs --module <name>`) and the code. For an upgrade, also the library's current release notes. If the round touches GraphQL documents, read the monorepo's `docs/rules/contract.md`.
2. **Plan** (`planning/<round>/plan.md`, from `docs/templates/plan.md`):
   - goal, non-goals and the contract the round must keep; facts that overrule earlier documents; steps, each with **Kind**, **Changes**, **Owns** (exact paths), **Closes**, **Keeps**, **Test changes expected**, **Contract impact**, **Gate** and **Undo**; harness changes and seams; owner questions; orchestration; definition of done.
   - **Test rounds** add one appendix per step with numbered cases (`M-A1`, …; the case ID ends the test title), `[BUG]` marked where a bug is expected, and the **pre-assigned new IDs** each step may use.
   - **Order:** fixes into shared modules on the current stack come before stack changes. Risky or unverified items get a spike first.
   - **Ask the owner every behaviour and contract question up front** (§5). Group "defaults by analogy" in one block; ask the rest one by one.
3. **Owner approval.** The round starts from a clean tree. If `git status` shows changes the round did not make, ask the owner whether to commit them first or leave them out of every commit. The approved plan and decisions file are committed.
4. **WP0, alone.**
   - **Baseline on the untouched tree, first**, saved in `work/<round>-baseline/`: `npm run verify:step` (counts and the bug report), for an upgrade also `npm run test:build` (§12) and `npm ls` of the packages the round changes. Never reuse numbers from an earlier round.
   - **Scopes and ID blocks:** set `CURRENT_ROUND` and add the round's scopes in `scripts/test/bug-scopes.mjs` (§6), so `npm run test:bugs -- --wp WPn` shows each step's targets.
   - The harness changes and seams the plan lists, each with its smoke test.
   - Then the full run again: same bug report, passed = baseline + smokes.
5. **Steps WP1…n.**
   - **Upgrade rounds** run steps one after the other by default, because production changes share files. Steps may run in parallel (at most three) only when their owned paths are disjoint. A step that changes dependencies, the lockfile or the build always runs alone.
   - **Test rounds** run at most three steps at the same time, each in its own **new** test directories.
   - Each step: runs its targets red (`npm run test:bugs -- --wp WPn`), does the work, runs its targeted checks (§7), handles bugs (§8, §9), gets lint and `tsc` clean, reports. The orchestrator then accepts it (§14).
   - A step that needs an owner decision waits; its question goes into `work/<round>-questions.md`. Independent steps go on.
6. **Bug-list step:** cross-step proofs, pattern rows, `security-view`, `check-bugs --final`.
7. **Verification** (one agent, alone, checks only): `npm run verify:step` once; test rounds: `test:browser` and `test:visual` where the plan asks, each twice; `test:coverage` once, with its summary and lowest files in the handover (the browser layers and the merged total, `test:coverage:browser`, `:e2e`, `:total`, only where the plan asks); `check-bugs --final`; `security-view --check`; for an upgrade also `npm run test:build` and `npm ls` of the changed packages; the hygiene grep (§14); test rounds: every case ID has a test and the diff holds no production change beyond approved seams; upgrade rounds: every test change classified (§10), one commit per step with its closed IDs, nothing outside the owned paths.
8. **Open points → owner → follow-up steps** inside this round, before the handover. Any change after verification needs a new verification.
9. **Handover** (`planning/<round>/handover.md`, from `docs/templates/handover.md`). Security first.
10. **Close** (§15), once the owner has accepted the handover.

After each phase: update the scratchpad, log decisions, report to the owner in plain words.

## 5. Owner questions and decisions

**Owner questions:**
- Every question to the owner lives in one file per round: `work/<round>-questions.md` (deleted at close). The orchestrator also gives each question in the chat, in the same form.
- Format: one section per question, bullets, **never a table**:
  ```markdown
  ### Q<n> <short title>
  - **Context:** what was found, the facts behind it and why it matters. Self-contained.
  - **Options:**
    - (a) … what it means and what it costs
    - (b) …
  - **Recommendation:** the option, and why.
  - **Answer:** (empty until the owner answers; then the answer, its date, and the decision ID)
  ```
- "Defaults by analogy" stand as one bullet list at the top of the file, approved as a block.
- Ask only what changes what happens next. Numbers run on through the round.
- The plan's question section and the handover's open points may hold a compact copy; the question file wins when they differ.

**Decisions:**
- During a round, decisions go into `planning/<round>/decisions.md`, numbered `D1`, `D2`, … Only the orchestrator (or the owner) edits the file.
- Each decision: **What**, **Alternatives**, **Why**, **Who**, **Undo**, and its **Kind**:
  - **rule:** a product, behaviour, contract, security or architecture rule that holds after the round. It also changes the rule's file in `docs/rules/`, in the same commit as the code it governs;
  - **process:** a change to how rounds run. It also changes this runbook or an agent definition;
  - **round:** only matters inside this round.
- Documents outside the round folder never cite a round decision. They state the rule itself.

## 6. Briefs

- One shared `work/<round>/_common.md` per round with what is specific to the round (the contract it keeps, its run ids and ID blocks, its traps) and one short brief per step: owned paths, ID block, pre-assigned IDs, existing entries, leads to probe.
- **Check every path in a brief with `ls` or `grep`.**
- Name the existing tests of the same area, so agents copy their setup and do not duplicate them.
- **Choosing the test layer** (every brief that writes tests repeats it):
  - **jsdom by default:** presence and content of a page, how data is rendered, texts in both languages, logic (dates, ranges, filters, URL and code strings), the request variables sent to the API, form validation and payload, upload state with fake timers, and the results of `getStaticProps` / `getServerSideProps`.
  - **Page test (Playwright), only with a browser-only reason**, named in the `describe` or a one-line comment: applied styles and layout, breakpoints, visibility and overflow; focus, keyboard, scroll lock, pointer and touch gestures, animations; the real map (WebGL); real routing across the stack (client-side navigation, server rendering, not-found, each route pair once); cookies and storage; the clock across the stack; file pickers, `beforeunload` and new tabs.
  - **Render check:** every page type has one page test per band where its look differs, at least phone and desktop. It checks no console or hydration error, visible landmarks with a real size inside the viewport, no horizontal overflow, and a few computed styles taken from the theme. A component or styling upgrade that breaks rendering then fails the gate, even where the content tests live in jsdom.
  - **Bands:** per-band tests only for the components that look different per band (e.g. the header, the drawer, the homepage, the consent banner, the quick-search overlay, the phone menu). A component that switches once at a width gets one band on each side of the switch. Everything else runs at one band (`@desktop`), plus `@mobile` only where the code branches on touch or width.
  - **Languages:** one language per behaviour (German, the default). The other language gets one test per route pair (address, texts, language switch), not a copy of every case.
  - **No duplicates:** a page test that a jsdom test already pins is not written. A `[BUG]` test lives in one layer only.
  - **Budget:** the page-test part of `verify:step` stays at about five minutes. A step whose page tests break the budget is triaged (keep, move to jsdom, drop) before it is gated.
- **Upgrade steps** also get: the IDs the step closes with their Proven-by tests (`check-bugs --only <IDs>`) and **What it should do**; the **Keeps** tests; the sentence "behaviour outside the listed IDs stays unchanged; a normal test that fails is a regression of this step, not a new bug"; for dependency steps the exact versions, the upgrade guides and the plan's breaking-change list.
- **Run ids, scopes and ID blocks:** each step gets its own run id (`CM_TEST_RUN_ID=<round>-wpN`), its scope in `bug-scopes.mjs` and an ID block (`block(n)`: `FE-n01…n19`, `SEC-n01…n19`, the next free n above the highest ID in use). The owner approves the blocks with the plan.
- A **"lead to probe, report only"** checks a suspicion without committing to a test.
- The report format is in the agent definition; a brief changes it only where the step needs more.

## 7. Rules every agent follows

The rules are in the agent definitions, which each subagent gets as its own instructions: `.claude/agents/worker.md` (working agents: git, environment, isolation, web reading, scope, production code, assertions, selectors, races, bugs, targeted runs, `rm`, checks before reporting, report format), `reviewer.md`, `design-note.md` and `runner.md`. A brief does not repeat them.

Start subagents by these types and pass no `model`: the definition sets it. An agent of another type (Explore, Plan, general-purpose) carries none of these rules, so its brief states them: read-only, no git state changes, no `.env*`, no `advisor` tool, the direct-`rm` rule; start it with `model: sonnet`.

## 8. Bugs, lists and the bug report

- **Bug policy §3.1** applies in the same step as the test: an entry in the right file of `docs/known-bugs/`, a Security bullet for security issues, then `node scripts/test/security-view.mjs`.
- **Pattern rows:** agents use existing slugs only; new rows are reported, the orchestrator writes them.
- **Shared lists:** Edit tool only, targeted inserts, re-read before each edit, only own entries.
- If a pre-assigned `[BUG]` test passes, the code is correct: keep it as a normal test, the ID stays unused, report it.
- `check-bugs --final` needs the reports of a full run (`npm run test:all`).

**New bugs in an upgrade round:**
- **Inside the step's scope, fixed in the step:** test first, red **by assertion** on the unfixed code (the report shows the output), then the fix. A normal test from the start; no ID, no entry; the commit message and the handover describe the bug.
- **Outside the step's scope:** the full §3.1 record (ID from the step's block). Do not fix it; the owner decides.
- **A failure the step's own uncommitted change causes** in a test that passes on the baseline is unfinished work, not a bug.

**The bug report** after every step must equal **baseline − the step's planned closures + new bugs recorded in the step**. Every other difference is a finding:

| The run shows | Meaning | What happens |
|---|---|---|
| A planned `[BUG]` test still fails | the step is not done | finish the fix |
| An **unplanned** `[BUG]` test passes | really fixed by a side effect, or passing **for the wrong reason** | read the test and the code path; really fixed: close it under §9 and mark it "unplanned"; wrong reason: a regression, fix it |
| A `[BUG]` test now fails by crash or timeout | the setup no longer reaches the code | adapt the setup (§10); the assertion stays |
| A normal test fails | a regression | fix the code in the step |
| A normal test is missing | deleted, renamed away or not collected | only allowed under §10 and listed; otherwise restore it |

## 9. Closing a bug (checklist)

1. **Precondition:** the fix delivers the entry's **What it should do**; for an entry with a pattern, every listed copy is fixed or the row is shrunk.
2. **Find every test carrying the ID:** `git grep -n -F "[BUG] <ID> " -- test`.
3. **Rename each test:** remove `[BUG] <ID> ` from the title, keep the rest. Do not change its assertion.
4. **Add variant tests** where the fix covers more than the test proves (the route twin, other inputs).
5. **Delete the entry** (the whole `### <ID> …` block; a file left without entries is deleted).
6. **Security:** run `node scripts/test/security-view.mjs`.
7. **Pattern row** (orchestrator): delete it when the last entry naming the slug is gone; shrink it after a partial fix.
8. **References:** `git grep -n -w "<ID>" -- docs ':!docs/known-security-issues.md'`; rewrite sentences that cite the ID so they state the rule.
9. **Partial fix:** prefer finishing. Otherwise the entry keeps its ID for the open part, with updated **What the code does**, **Where** and **Proven by**.
10. **Checks:** `git grep -F "[BUG] <ID> "` and `grep -rn "### <ID> " docs/known-bugs` print nothing; `check-bugs --final` 0 errors after the full run.
11. **Record:** the commit message names every closed ID and pattern (`closes FE-1`).

## 10. What may change in tests during an upgrade

| Change | Allowed? | Who decides |
|---|---|---|
| `[BUG] <ID> ` removed from a title on closing | yes, under §9 | the step |
| A new normal test for a bug found and fixed in the step | yes, red-first (§8) | the step; the reviewer checks the red-first output |
| Support, setup or fixture files adapted because the code under test moved | yes, if the plan lists it or the orchestrator approves | orchestrator; a seam needs the owner |
| A test's setup changed (import, helper, how it reaches the code), assertions untouched | yes | the step; the reviewer checks the assertions |
| An implementation-coupled test rewritten at behaviour level with the same intent | yes, if the intent is kept | the reviewer |
| An assertion that pins a detail of the library being replaced, not behaviour a visitor sees | yes, in the step that replaces it | the reviewer confirms |
| A normal test's **assertion** changed | only for an owner-approved behaviour change (a **rule** decision, §5) | owner |
| A test deleted | only when its subject is removed, never to get green | owner |
| A snapshot updated | only with an owner decision; never a blanket `vitest -u` | owner |

Everything in this table is logged in the step's report and the handover's review list.

**Count rule:** normal tests passed = baseline passed + closed `[BUG]` tests + new tests − tests deleted with an owner decision.

## 11. Contract, dependencies

- **Contract:** `docs/rules/contract.md`. A step that adds, changes or removes a GraphQL document, or changes which reads carry the preview token, is a contract change: owner decision, planned with the monorepo, deployed together. Check from the monorepo with `node scripts/test/record-frontend-documents.mjs --check` (read-only on this repo).
- **Versions:** exact pinned versions for what a round adds. Read the upgrade guide of every major the step crosses; list each breaking change in the plan step with how it is handled.
- **Rendering libraries:** a step that upgrades a UI, styling or rendering library (component library, CSS-in-JS, animation, Next.js, React, the map library, fonts) also runs `test:visual`. The owner looks at every new or changed screenshot before the step is accepted, on the review page (`scripts/visual-review/`): the orchestrator builds it with `npm run visual:review` (differences) or `npm run visual:review:new` (new baselines) into `work/<round>…`, sends the owner its `file://` link, and turns the downloaded review into `review.md` with `npm run visual:review:extract`. Approved new baselines are committed; approved differences are updated with `--update-snapshots` for those specs only, after the owner's yes; rejected shots become fixes or bug records.
- **Majors per step: the blast radius decides.** Small (few call sites, behaviour pinned by tests): straight to the target major. Large (Next.js, React, Chakra, Apollo, the map library, routing or i18n): write the missing tests first, then stop at an intermediate major or split by area. A multi-major step that fails its gate is split, not retried blindly.
- **Installs** (`npm install`) run alone; the lockfile changes only in that step. Check the lockfile diff for production packages the step did not plan to move (a dev tool's peer range can pull a production dependency up). After a dependency, build or toolchain change, the gate's production build (the main pass of the page tests) is the build check; `npm run test:build` runs where §12 says.
- **Removing dependencies:** with the last use, in the same step.

## 12. Running things in parallel, flakiness

- **Parallel page tests:** two passes, both required (`docs/testing/README.md`, "Two passes"): the main pass runs a production build with several workers, the dev pass runs `next dev` with one worker for `smoke/` and the render check at `@desktop`. The mock keeps no state shared between tests (per-test ids). The worker count of the main pass is set in `playwright.config.ts` and changed as its own step. A change of the worker count is accepted after one clean run (only `[BUG]` tests failing, by assertion); a flake seen later goes into `docs/testing/flaky-tests.md` and can lower the count.
- **One long run at a time:** `verify`, `verify:step`, `test:all`, `test:browser`, `test:visual`, `test:e2e`, `test:coverage`, `test:coverage:browser`, `test:coverage:e2e`, `test:coverage:total` and `build` run alone; nobody runs `npm run dev` during page tests. At most three working agents at a time.
- **One test or lint run at a time on the machine, including jsdom.** Parallel suites overload the machine, and earlier rounds hit this several times. Working agents that run at the same time never run test suites at the same time:
  - every agent run of `vitest`, `npm test`, `typecheck`, a lint probe or Playwright holds one round-wide run lock (`mkdir /tmp/<round>-run.lock` with an `owner` file, released with its own standalone `rm -r`), and the gates hold it too;
  - working agents run only their own test files, never the full jsdom suite; the orchestrator runs the full suite and the gates, one at a time;
  - the lock and these two rules go into the round's `_common.md` before the first parallel worker starts.
- **Shell calls are capped at 10 minutes:** long commands run in the background with a log under `work/`; wait for each to finish before starting the next.
- **Builds never use the API in `.env*`.** Pages are rendered at build time, so a build talks to an API. Two builds count:
  - **The gate's build:** the main pass of the page tests runs `next build` and `next start` against the mock API and the recorded world (`docs/testing/README.md`, "Two passes"). Every `verify:step` therefore proves that the code compiles and renders the tested pages. This is the build check of every step.
  - **`npm run test:build`:** a production build against a throwaway API on this machine. It starts the monorepo's `e2e:serve-api` from a staging worktree (a throwaway Postgres in Docker, the dev seed, `127.0.0.1:4599`), passes every setting the app reads on the command line so `.env*` values never take effect, builds into its own folder, and stops the API. It renders every page the seed knows, not only the ones the mock answers.
    - **When:** an upgrade round runs it at the baseline, after the step that changes the core stack (the plan names it), and at final verification.
    - **How:** it runs alone and holds the test-rig lock.
  - `npm run build` (the API in `.env.local`) is not used in rounds. A build against a development or the live API needs the owner's yes.
- **Flakiness:** a flake is never retried into green. Every non-assertion failure that does not reproduce goes into `docs/testing/flaky-tests.md` (`FLAKE-n`), written by the orchestrator.

## 13. Checking an agent's result

1. `git status --short`: only the step's owned paths and its own entries changed; nothing staged.
2. `node scripts/test/check-bugs.mjs --wp WPn --report <its report>` → 0 errors; `security-view --check` up to date.
3. Read the report's doubts and requests into the scratchpad.
4. Seams: read the diff yourself and confirm behaviour is unchanged.

## 14. Accepting and committing a step (both kinds of round)

After §13:
1. **Read the diff yourself**, production and tests.
2. **Hygiene grep** on production code (added lines and new untracked files; both must print nothing):
   ```sh
   R='\b(FE|SEC|FLAKE|KB)-[0-9]+|\bWP[0-9]+\b|\b[A-Z]{1,3}-D[0-9]+\b'
   git diff -U0 -- . ':!test' ':!scripts' ':!docs' ':!planning' | grep '^+' | grep -nE "$R"
   git ls-files --others --exclude-standard -- . ':!test' ':!scripts' ':!docs' ':!planning' | xargs grep -nE "$R"
   ```
3. **Silencing grep:** new `.only`, `.skip`, `it.fails`, `biome-ignore`, `fallow-ignore`, `@ts-ignore`, `@ts-expect-error` each have a reason, or go.
4. **Classify every changed test file** under §10. An assertion change without an owner decision sends the step back.
5. **Bug report** for the step's scope, then §9 step 10.
6. **Review** by one fresh `reviewer` (§3), before the gate. A re-check after fixes is a new reviewer with the finding and the fix diff.
7. **Gate:** `CM_TEST_RUN_ID=<round>-wpN npm run verify:step`, alone: `typecheck`, `lint`, `test:all` (jsdom and page tests, `[BUG]` included, then `check-bugs`). It must end `RESULT: OK`. Add `npm run test:build` where the plan names it (§12).
   - **Short step check (owner's choice per round):** when the owner asks for it, the steps after the core step run, instead of `verify:step`: `typecheck`, `lint`, `TZ=Europe/Berlin npm test`; one main-pass page-test run (`npm run test:browser -- --pass main <files>`) of the step's own spec files plus a core set the plan names (home, location, tours, tour stops, event list and detail, map filters, form validation, quick search, menu, language, consent, error pages, embed creators); `CM_VISUAL=1 npx playwright test <visual files of the pages the step changes>`; and `check-bugs` with `--report` on that run's reports when the step touched a bug entry. The full `verify:step` and `test:visual` then run once in final verification; a breakage they find is bisected across the short-checked commits.
8. **Bug-list edits** the step reported, then `check-bugs --final` and `security-view --check`.
9. **Commit**, only when 1–8 passed and no agent is running:
   - `git status --short` shows only the step's changes. Anything else stops the commit until you know whose it is.
   - Stage by explicit path (`git add -- <paths>`); never `-A`, `.` or `-u`; never `.env*`, `work/` or `test-results/`. Confirm with `git diff --cached --stat`.
   - Message: the step's title and what changed; `closes <IDs>`; `found and fixed: <one line per bug>`; `new <IDs>`; dependency versions before → after; the attribution lines the session requires.
   - Never `--no-verify`.
   - Record the commit hash in the scratchpad.

## 15. Closing a round

Once the owner has accepted the handover and no run of the round is still going:

1. **Sort the decisions** (§5): every **rule** decision is in `docs/rules/`, every **process** decision in this runbook or an agent definition; no long-lived document cites the round's decisions, plan or handover.
2. **Move what lasts into `docs/`:** a new trap or lesson into the orchestrator file or the agent definition it concerns, new flakes into `flaky-tests.md`, an architecture change into `docs/architecture.md`. Unfinished items the owner wants kept go into `planning/backlog/` or the next round's plan.
3. **Make the handover self-contained:** it cites nothing in `work/`.
4. **Commit** these changes. Then **tag** that commit `round/<round>`; the owner pushes tags with the branch.
5. **Delete** `planning/<round>/` in the next commit.
6. **One line in `docs/rounds.md`:** name, kind, dates, goal, outcome, tag.
7. `CURRENT_ROUND` in `bug-scopes.mjs` stays; the next round's WP0 switches it. The round's scopes stay too.
8. **Clean up test results:** `node scripts/test/clean-results.mjs <round>` lists the round's `test-results/<round>…` folders (dry run); check the list, then run it again with `--yes`. `--except <prefix>` keeps another round whose name starts the same. Add `--builds` to delete the test build folders as well (`.next-pagetest`, `.next-pagecov`, `.next-e2e`, `.next-e2ecov`; the next run builds them again), but only while no test run of any session is going.
9. **Clean up work files:** `ls -la work/` and assign every entry; delete the round's entries (`work/<round>*` and unprefixed entries the round made or consumed), one direct `rm -rf <absolute path>` each; ask the owner about entries nobody's open round made. Agent worktrees: `git worktree list`, `git worktree remove --force <absolute path>`, `git branch -D <its branch>`. Check: `ls work/` and `git worktree list` show nothing of the round.

To read an old round: `git show round/<round>:planning/<round>/handover.md`.
