# Decisions: round `leads`

Only the orchestrator (or the owner) edits this file. Kinds: **rule** (holds after the round; also changes `docs/rules/` in the same commit as the code), **process**, **round**.

### D1 A new session on Opus runs the round
- **Kind:** round
- **What:** the plan was written by a planning session; a new session on Opus with the `orchestrator` agent runs the round from the approved plan to sign-off.
- **Alternatives:** the planning session runs it (it does not run on Opus).
- **Why:** the owner asked for an orchestrator on Opus.
- **Who:** owner, 2026-11-29.
- **Undo:** none needed.

### D2 Berlin time is fixed in all four places
- **Kind:** round
- **What:** FE-5903 is closed together with FE-5901, FE-5902 and FE-5904, with one shared helper.
- **Alternatives:** only FE-5903.
- **Why:** the same cause; the tests exist.
- **Who:** owner, 2026-11-29.
- **Undo:** `git revert` of the step.

### D3 An `embed` or `frame` with a closing tag is removed with what lies between the tags
- **Kind:** rule (`docs/rules/site.md`, rich text from the API; written in WP1)
- **What:** an `embed` or `frame` without a closing tag is removed alone and the text after it stays. With a closing tag, everything up to it is removed, as before.
- **Alternatives:** as a browser reads it: the text between the tags is shown.
- **Why:** an editor's fallback text stays hidden, and no existing assertion changes.
- **Who:** owner, 2026-11-29.
- **Undo:** `git revert` of the step.

### D4 A tour map shows stops and path only
- **Kind:** rule (`docs/rules/site.md`, map section; written in WP2)
- **What:** no tour map shows the layer of all places: not the tour page, the stop pages or the introduction, and not the embedded tour.
- **Alternatives:** the layer shows under the stops on every tour map.
- **Why:** a click on a stop must not hit a place under it; three of the four pages did this already.
- **Who:** owner, 2026-11-29.
- **Undo:** `git revert` of the step.

### D5 The tour pages keep their first view; the rule follows the code
- **Kind:** rule (`docs/rules/site.md`, map section; written in WP2)
- **What:** the embedded tour fits its stops. The tour page fits and then centres on the first stop. A stop page centres on its stop. The introduction leaves the view as it is. The sentence "for a tour the map fits the places" is rewritten to this, and tests pin it.
- **Alternatives:** the tour page and the introduction show every stop, as the old sentence said.
- **Why:** the owner keeps today's behaviour.
- **Who:** owner, 2026-11-29.
- **Undo:** the rule text.

### D6 A preview token the API refuses gives a 500
- **Kind:** rule (`docs/rules/contract.md` and `docs/architecture.md`; written in WP4)
- **What:** when the API refuses a preview token (revoked or malformed: `UNAUTHENTICATED`, no data), the page answers 500 for as long as the preview data lives. An expired token is the API's matter: it reads as an anonymous caller.
- **Alternatives:** repeat the read without the token and serve the page an anonymous visitor gets.
- **Why:** it needs a revoked account or a hand-made link, and an editor sees at once that the preview failed; no production change.
- **Who:** owner, 2026-11-29.
- **Undo:** the rule text and the test.

### D7 Deploy builds do not run the advisory check of Next.js
- **Kind:** round
- **What:** `experimental.agentUpgrade` stays `false` for every build; `devIndicators` stays unset.
- **Alternatives:** on for deploy builds through an environment switch set by the monorepo's deploy script.
- **Why:** deploy builds made no such request before the upgrade either.
- **Who:** owner, 2026-11-29.
- **Undo:** none needed.

### D8 Five steps, each with the short step check
- **Kind:** round
- **What:** the round has five steps (WP0 to WP4). WP1 to WP4 are checked with the short step check of runbook §14; the full `verify:step` runs at the baseline and in final verification, with `test:visual` once at the end.
- **Alternatives:** eleven steps; a full gate per step.
- **Why:** the owner asked for five steps and short checks only.
- **Who:** owner, 2026-11-29.
- **Undo:** none needed.
