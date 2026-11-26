# Rounds

One line per closed round, oldest first. The full record of a round (its plan, decisions and handover) is in git under the tag in the last column: `git show <tag>:planning/<round>/handover.md` reads the handover, `git log <tag>` shows the history up to the round's end. How rounds run and close: `docs/runbook.md` §15.

Open rounds have their record in `planning/<round>/` and no line here yet.

| Round | Kind | Dates | Goal | Outcome | Tag |
|---|---|---|---|---|---|
| `test-rig` | test | 2026-11-24 to 2026-11-26 | build the test rig (jsdom, page tests in the browser, visual screenshots, e2e against a local API, coverage) and pin today's behaviour across breakpoints and input types | the four test layers run on this machine; every bug found is open and proven by a `[BUG]` test; screenshot baselines approved; no production change beyond the approved test seams; follow-ups in `planning/backlog/` | `round/test-rig` |
