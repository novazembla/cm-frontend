# Rounds

One line per closed round, oldest first. The full record of a round (its plan, decisions and handover) is in git under the tag in the last column: `git show <tag>:planning/<round>/handover.md` reads the handover, `git log <tag>` shows the history up to the round's end. How rounds run and close: `docs/runbook.md` §15.

Open rounds have their record in `planning/<round>/` and no line here yet.

| Round | Kind | Dates | Goal | Outcome | Tag |
|---|---|---|---|---|---|
| `test-rig` | test | 2026-11-24 to 2026-11-26 | build the test rig (jsdom, page tests in the browser, visual screenshots, e2e against a local API, coverage) and pin today's behaviour across breakpoints and input types | the four test layers run on this machine; every bug found is open and proven by a `[BUG]` test; screenshot baselines approved; no production change beyond the approved test seams; follow-ups in `planning/backlog/` | `round/test-rig` |
| `chakra-3` | upgrade | 2026-11-26 | move the site from Chakra UI 2 to 3 with the look unchanged, and replace the libraries Chakra 3 covers | Chakra UI 3.38; framer-motion, downshift, the calendar, dropzone, focus-lock and Sass libraries removed; 8 bugs closed, 3 new; full gate, all screenshots and the build green; some decisions provisional until the owner reviews them | `round/chakra-3` |
| `next-16` | upgrade | 2026-11-26 to 2026-11-27 | move the site from Next 14 to 16 and React 18 to 19, tests first; lint from ESLint to Biome at today's checks | Next 16.4.6 on Turbopack, React 19.3; lint on Biome with the old checks where Biome has them (the rest in `planning/backlog/leads.md`); no bug closed or opened; full gate, all screenshots, the build and e2e green; most decisions taken by the orchestrator while the owner was away, for the owner's review | `round/next-16` |
| `deps` | upgrade | 2026-11-26 to 2026-11-27 | move the remaining outdated dependencies (Apollo, forms, i18n, TypeScript, the tooling, maplibre), tests first | Apollo Client 4 with graphql 17, yup 1 and the form libraries, next-i18next 16, TypeScript 7, vite 8, maplibre-gl 6 (spiderfier package removed, a notice without WebGL2); 5 bugs closed, 4 new; full gate, the build and e2e green; 15 map screenshots differ under maplibre 6 and wait for the owner, with the other overnight decisions (`planning/backlog/leads.md`) | `round/deps` |
