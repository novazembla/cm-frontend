# Decisions: round `deps`

Status: taken 2026-11-26. D1–D3 were answered for the backlog maplibre plan and carry over. D4, D7 and D8 are the owner's answers to Q4–Q6. D5 and D6 are defaults by analogy, accepted as a block (`work/deps-questions.md`). The decisions file is committed with the plan when the round starts.

### D1 One maplibre jump, 2 → 6 (round)
- **What:** maplibre-gl goes from 2 to the latest 6.x in one step, with no stop at 5.x.
- **Alternatives:** stop at 5.24 first: finer isolation, but two canvas reviews.
- **Why:** the API changes are small. The spike and the canvas-free spiderfy shots take the risk out.
- **Who:** owner, 2026-11-26 (backlog Q1 (a)). The v2-side preparation of the backlog plan now happens inside WP3 rather than as a step of its own.
- **Undo:** revert WP3.

### D2 Browser floor: WebGL2 and ES2022 (rule)
- **What:** `docs/rules/site.md` names the browser floor: WebGL2 and ES2022, roughly browsers from 2022/2023 on.
- **Alternatives:** leave the floor unwritten.
- **Who:** owner, 2026-11-26 (backlog Q2 (a)).
- **Undo:** revert WP3 and remove the rule.

### D3 A visitor without WebGL2 (rule)
- **What:** the page works without the map. A short notice (de/en) stands in the map area. Lists, detail pages and the embed keep working.
- **Alternatives:** leave it as it is (an empty map area, or a page error).
- **Who:** owner, 2026-11-26 (backlog Q3 (a)).
- **Undo:** revert WP3.

### D4 Tests first as a step of their own: three steps (round)
- **What:** WP1 writes the missing pins (Apollo, forms, i18n) and the map tests and spiderfy baselines on today's code, with no dependency or production change. WP2 upgrades everything but the map, and WP3 upgrades the map. No stop at an intermediate major. If WP2's gate goes red without a clear cause, it is split by library group after telling the owner.
- **Alternatives:** two steps with the tests first inside WP1; no new tests.
- **Why:** every pin is committed before the code it guards changes, with a clean history.
- **Who:** owner, 2026-11-26 (Q4: "third step to fill in the missing tests first").
- **Undo:** none needed. It is the order of work.

### D5 Apollo error policy `"all"`: network errors keep their message, GraphQL errors now show it too (round; default by analogy, accepted 2026-11-26)
- **What:** `watchQuery.errorPolicy` moves from `"ignore"` to `"all"`, because Apollo 4 would otherwise hide network errors. This is a visible change: a list or the quick search whose API answers with GraphQL errors shows the error message, where today it shows nothing. If this turns `[BUG] FE-1312`, `FE-1313` or `FE-1314` green (a GraphQL error then shows the error message), those bugs are closed under runbook §9.
- **Alternatives:** keep `"ignore"` and route network errors through an `ErrorLink`. That is more code and keeps the three bugs open.
- **Undo:** revert WP2.

### D6 `graphql` 17 only if printed documents stay the same (round; default by analogy, accepted 2026-11-26)
- **What:** `graphql` becomes a direct dependency at 17.x. If the mock-API key test or `record-frontend-documents.mjs --check` shows a difference, it is 16.15.x instead and 17 is held.
- **Undo:** pin 16.15.x.

### D7 TypeScript 6.0.x; 7 held (round)
- **What:** TypeScript 6.0.x in WP2, with the `tsconfig.json` edits typecheck asks for (`target: es5` and `baseUrl` are deprecated) and type fixes, with no runtime change. TypeScript 7 is held until `typescript-eslint` accepts it. If the edits grow beyond `tsconfig.json` and type fixes, WP2 stops and asks.
- **Alternatives:** stay on 5.9.3.
- **Who:** owner, 2026-11-26 (Q5: "TS6").
- **Undo:** revert WP2, or pin 5.9.3.

### D8 Branch `chore/upgrade` (round)
- **What:** the round runs on `chore/upgrade`, continuing after `chakra-3` and `next-16` on the same branch. The orchestrator neither creates nor switches branches. Each step is one commit there. The owner pushes and merges into `staging`.
- **Alternatives:** `chore/deps` from `staging` after next-16 is merged; `chore/deps` from next-16's last commit.
- **Who:** owner, 2026-11-26 (Q6: "chore/upgrade").
- **Undo:** none needed.
