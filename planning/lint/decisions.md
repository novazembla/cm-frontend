# Decisions: round `lint`

### D1 Scope of the round
- **What:** the round runs `planning/backlog/tooling.md` §1–§5: Biome lint with the monorepo sets and the React Compiler checks, fallow, Biome format instead of Prettier, the monorepo deploy script, coverage on Turbopack.
- **Alternatives:** §1 only (the orchestrator's first default).
- **Why:** the owner: "all in planning/backlog/tooling.md all your 1 to 4", read as the backlog's whole file plus a yes to the four defaults below; then "i also want you to look at the coverage issue" (§5).
- **Who:** owner, 2026-11-28. **Kind:** round. **Undo:** drop the steps not yet committed.

### D2 Strict lint, exceptions
- **What:** 0 errors and 0 warnings with `--error-on-warnings`. Exceptions only for Next.js and named app exceptions, narrowed by options before a rule is turned off, by file not folder; otherwise a `biome-ignore` with a reason on the one line. `noDangerouslySetInnerHtml` stays a rule in `biome.json` with the file-scoped override for `components/ui/SafeHtml.tsx`.
- **Who:** owner, 2026-11-28 (outside the round, carried in). **Kind:** rule (`docs/architecture.md`, code rules). **Undo:** relax `biome.json`.

### D3 React Compiler checks on, compiler off in the build
- **What:** `nursery/useReactCompiler` (infer) and the four React rules at warn on the app code, not `test/`. `reactCompiler` in `next.config` stays off.
- **Who:** owner (checks on, 2026-11-28); orchestrator default (build option off), accepted by the owner's "all your 1 to 4". **Kind:** rule. **Undo:** remove the rules.

### D4 The shared map in `MapContextProvider`
- **What:** one shared `CultureMap` stays. It is created outside render if that keeps behaviour; otherwise a `biome-ignore` with the reason, listed in the handover for the owner's approval as a specific app exception.
- **Who:** orchestrator default, accepted with "all your 1 to 4". **Kind:** round. **Undo:** revert WP4.

### D5 Commits
- **What:** one commit per accepted step on `fix/linting`, never pushed; WP11 commits on the monorepo branch `chore/frontend-deploy-npm-build` in a worktree outside `../cm-monorepo`'s checkout, not pushed.
- **Who:** orchestrator default, accepted with "all your 1 to 4". **Kind:** round.

### D6 Biome patch update
- **What:** `@biomejs/biome` 2.6.8 → 2.6.9 in WP0, after the baseline.
- **Why:** the owner: "you can update dependencies if you need to, i saw that there is a biome patchlevel update available." The monorepo stays on 2.6.8 until it follows.
- **Who:** owner, 2026-11-28. **Kind:** round. **Undo:** pin 2.6.8.

### D7 fallow version
- **What:** `fallow` 3.48.0, the monorepo's version (3.50.0 is out), so both repos read the same config the same way.
- **Who:** orchestrator. **Kind:** round. **Undo:** bump later together with the monorepo.

### D8 Short step check, one full gate at the end
- **What:** steps are checked with typecheck, `node work/lint/check.mjs <owned paths>`, `TZ=Europe/Berlin npm test`, and a main-pass run of the step's own page-test specs only where the step changes browser-tested behaviour. The full `verify:step`, `test:build` and `test:visual` (with a review page for the owner) run once, in final verification; a breakage they find is bisected across the step commits. The baseline is the only other full run.
- **Why:** the owner: "do not have full validation runs after each step, this would mean hours of test runs. I expect that the final step is fully gated and visually inspected."
- **Who:** owner, 2026-11-28. **Kind:** round (the runbook's "short step check, owner's choice per round"). **Undo:** gate each step.

### D9 Three attempts, then an Opus review
- **What:** a working agent gets three attempts at a failing check or a finding. After the third it stops and reports. A fresh Opus `reviewer` then reviews the failed attempts and proposes the fix or the skip. A step that is still stuck is skipped and listed in the handover.
- **Why:** the owner: "please give subagent 3 attempts to fix things (so they don't get stuck in an endless fixing loop). have a opus based subagent review failed fixing attempts."
- **Who:** owner, 2026-11-28. **Kind:** round. **Undo:** none needed.

### D10 Production bugs found on the way
- **What:** a production bug found in the round is fixed in the step if the fix is local and safe (red-first normal test, "found and fixed" in the commit message); otherwise it is filed under the bug policy (`[BUG]` test and entry) and listed in the handover.
- **Why:** the owner: "also if you note production bugs, fix them if you can otherwise file a bug."
- **Who:** owner, 2026-11-28. **Kind:** round.

### D11 One test or lint run at a time on the machine
- **What:** every vitest, typecheck, target-lint and Playwright run of any agent holds `/tmp/fe-lint-run.lock`; workers run only their own test files, never the full suite; the orchestrator runs the full jsdom suite once per step, and the gates alone.
- **Why:** the owner: "you know that subagtent can't run test suites in parallel. this kills the system". The first briefs let three workers run `npm test` next to the baseline gate.
- **Who:** owner, 2026-11-28. **Kind:** process (goes into `.claude/agents/orchestrator.md` and `worker.md` at the close).

### D12 Baseline: map failures under load, `test:build` only at the end
- **What:** the baseline `verify:step` (run `lint-wp0`) ended with 10 map page tests failing outside `[BUG]` (real style, labels, spiderfy legs, a popup after the language switch) while three workers ran jsdom suites at the same time; the same five spec files run alone passed 41 of 41. They count as load failures, not regressions or flakes of the code; the final gate runs alone and decides. Baseline numbers: jsdom 1546 passed, 5 `[BUG]` failing; page tests main 454 + 10 load failures, 2 `[BUG]` failing; dev 77; check-bugs 5 entries proven. `npm run test:build` runs once, in final verification (D8), not at the baseline.
- **Who:** orchestrator. **Kind:** round.

### D13 One extra full gate before the reformat
- **What:** `verify:step` runs once after WP9 (fallow) and before WP10 (the whole-repo reformat), in addition to the final gate. No production build or page test ran since WP2; a regression found after a whole-repo reformat would have to be bisected through it.
- **Alternatives:** only the final gate (D8).
- **Why:** the advisor's review of the round; the one deliberate exception to D8, about 15–20 minutes.
- **Who:** orchestrator. **Kind:** round.

### D14 The pre-commit hook is added but not turned on
- **What:** WP10 adds `.githooks/pre-commit` and the `prepare` script; nobody runs them in this round, so `core.hooksPath` stays unset until the owner runs `npm install` or `npm run prepare`.
- **Why:** the setting is repo-local and would apply a strict `biome check --staged` to every session's commits mid-work.
- **Who:** orchestrator. **Kind:** round.
