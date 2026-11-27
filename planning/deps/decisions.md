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
- **Formatting (2026-11-26, cm-monorepo graphql-17 finding):** graphql 17 prints inline object literals with different spacing and line breaks. The AST is the same and the documents still validate.
  - The mock API's keys come from the operation name or the root fields, so they don't depend on formatting.
  - `record-frontend-documents.mjs` prints with the monorepo's own graphql, so this repo's version doesn't affect it.
  - So a pure formatting difference in the query text sent does **not** trigger the fallback. Only a key change or a different AST does.
- **Packaging:** on Node 24, graphql 17 resolves both `import` and `require` to `index.mjs`. Any alias or mock that points at `index.js` makes a second copy, so WP2 checks `npm ls graphql` and the Apollo jsdom tests for "a second copy".
- **Undo:** pin 16.15.x.

### D7 TypeScript 7 (round)
- **What:** TypeScript 7.0.x in WP2, with the `tsconfig.json` edits typecheck asks for (`target: es5` and `baseUrl` were deprecated in 6 and removed in 7) and type fixes, with no runtime change. If a package needs the JS compiler API and breaks under 7, it is 6.0.3 instead, and 7 is held with its reason. If the edits grow beyond `tsconfig.json` and type fixes, WP2 skips TypeScript (D9).
- **Alternatives:** 6.0.3 (the first answer, while `typescript-eslint` capped TypeScript below 6.1); stay on 5.9.3.
- **Who:** owner, 2026-11-26. Q5 said "TS6". Once next-16 replaced ESLint with Biome: "please raise your target to TS 7 then. no reason to stay with 6".
- **Undo:** revert WP2, or pin 6.0.3.

### D8 Branch `chore/upgrade` (round)
- **What:** the round runs on `chore/upgrade`, continuing after `chakra-3` and `next-16` on the same branch. The orchestrator neither creates nor switches branches. Each step is one commit there. The owner pushes and merges into `staging`.
- **Alternatives:** `chore/deps` from `staging` after next-16 is merged; `chore/deps` from next-16's last commit.
- **Who:** owner, 2026-11-26 (Q6: "chore/upgrade").
- **Undo:** none needed.

### D9 Overnight run without the owner (round)
- **What:** the owner is away for the night of 2026-11-26 and told the orchestrator to "make your own decisions, use the advisor for feedback, skip tasks if you're blocked". The orchestrator follows these rules. Each one is recorded in the morning report.
  - **Start:** on the `next-16` session's "done" message, or failing that, once a final next-16 commit is in `git log` and both test-rig locks are free. The round runs alongside the still-open `planning/next-16/`; the owner closes both in the morning. That pre-authorises the run, so the "another open round" stop does not apply.
  - **Go checks:**
    - `scripts/test/bug-scopes.mjs`, `planning/next-16/*` and next-16's new specs are committed. Another session's uncommitted file is never staged; if this round needs it, it waits or skips.
    - The blocks after next-16's last one.
    - `npm view` for every target version.
  - **WP1 spiderfy baselines:** committed as **new, pending owner approval**. The orchestrator looks at every shot before the commit. The review page and its images are copied to `work/deps/visual-wp1/` straight away. If the owner rejects them, WP3's comparison is rerun.
  - **WP2 screenshot differences:**
    - Differences that come only from D5: proceed.
    - Any other difference: WP2 is not committed. The review page is kept, and WP2 and WP3 are skipped. The uncommitted WP2 work stays in the tree for the owner.
    - The WP3 spike may still run in a throwaway worktree.
  - **WP2 gate red without a clear cause:** split by library group (Apollo, forms, i18n, tooling) without asking. A group that stays blocked is held at its current version and skipped. The other groups are committed.
  - **WP3:**
    - The code is committed with `verify:step` green.
    - The canvas baselines are **not** updated: no `--update-snapshots` outside the new no-WebGL shots. `test:visual` stays red on the known differences, and their review page is kept in `work/deps/visual-wp3/`.
    - The D3 notice text uses the proposed wording, pending the owner's approval.
  - **D6:** a key change falls back to `graphql` 16.15 without asking.
  - **Behaviour questions:** the option that keeps today's behaviour. If there is none, the item is skipped. No rule change beyond D2 and D3; no contract change.
  - Never push, merge or close the round.
- **Who:** owner, 2026-11-26 (delegation), rules by the orchestrator with the advisor.
- **Undo:** the owner reviews the morning report; every step is its own commit.

### D10 Judgement calls of the night (round, under D9)
Taken by the orchestrator while the owner was away, each keeping today's behaviour. Owner review in the handover, §12.
- **react-icons held at 5.3.0:** 5.7.0 redraws the X share icon on 12 shots (handover Q2).
- **Email check:** yup 0.32's pattern is kept for `string().email()`, set once next to `setLocale`. yup 1's would change verdicts (Q3). URL verdicts are unchanged.
- **`client.query`:** keeps Apollo 3's split through a client subclass. Network and server errors reject; GraphQL errors resolve with their data. Otherwise a failing API at build time would become a cached 404.
- **FE-1004:** closed with FE-1312 and FE-1314 under D5 (the events twin, same cause).
- **D5's reach:** limited to lists and the quick search. The image status poll and the embed autocomplete ignore GraphQL errors as before.
- **`clusterMaxZoom`:** unchanged despite maplibre 6's warning (Q6).
- **Screenshots:** the WP1 spiderfy baselines are committed provisionally (Q1). The maplibre 6 differences are not accepted (Q4). The D3 notice text and place are pending (Q5).
- **Undo:** each item is in its own commit (handover §6).
