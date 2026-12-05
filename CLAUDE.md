# CultureMap frontend – instructions for every session

The public website of CultureMap (Next.js pages router). The API, the admin app and the database live in the sibling repo `../cm-monorepo`; this repo never changes them. How the site is built: `docs/architecture.md`.

## Bug policy (binding)

`docs/testing/bug-policy.md` is binding for every session and agent. In short: any bug you find gets, in the same working step,
- a failing test titled `[BUG] FE-<n> <intended behaviour>` that fails by assertion,
- an entry in `docs/known-bugs/<module>.md` (or `cross-cutting.md` when it names two or more modules; rules: `docs/known-bugs/README.md`), whose **Proven by** names the test as `<file> › <full test title>`,
- a `**Pattern:**` bullet when the cause is shared or copied code (route twins included),
- and, if it is a security issue, a `**Security:** SEC-n – <rating> – <what an attacker can do>` bullet. `docs/known-security-issues.md` is generated from these bullets (`node scripts/test/security-view.mjs`); never edit it by hand.

The list holds open bugs only; a fixed bug's entry is deleted. No stored counts or line numbers (**Where** is `file › function`); no bug, step or decision IDs in production code. Bugs of the API or the admin app belong to the monorepo: report them, do not record them here.

## Tests

- Commands, layout, helpers and limits: `docs/testing/README.md`.
- `npm test` runs the jsdom tests; `npm run test:browser` runs the Playwright page tests (needs Docker and the `cm-map` container on `127.0.0.1:4590`). `npm run test:all` runs both layers including `[BUG]` tests plus `check-bugs` and must end with `RESULT: OK`.
- `npm run verify` (typecheck, lint with 0 errors and 0 warnings, `test:gate` = both layers without `[BUG]` tests) is the quick gate; `npm run verify:step` (typecheck, lint, `test:all`) is the gate of every step. `test:visual` and `test:e2e` run separately.
- The gate's page tests already run a production build against the mock API. `npm run test:build` builds against a throwaway local API (runbook §12); `npm run build` renders against the API in `.env.local` and is not used in rounds.

## Documents

- **Product rules:** `docs/rules/` (`contract.md`: the contract with the API; `site.md`: pages, languages, accessibility and privacy, suggestion forms). Read the file of the area you work on. A rule change is an owner decision and edits the file in the same commit as the code.
- **How the site is built, and the code rules:** `docs/architecture.md`.
- **How rounds run:** `docs/runbook.md`; closed rounds and their `round/*` tags: `docs/rounds.md`. Multi-step work runs as a round with the `orchestrator` agent, which starts `worker`, `reviewer`, `design-note` and `runner` agents (`.claude/agents/`).
- Round records live in `planning/<round>/` while the round is open and are deleted when it closes; unscheduled work is in `planning/backlog/`. Scratch goes to `work/` (gitignored).
- No versions, counts or line numbers in long-lived docs; `docs/` never cites `work/`.

## Standing rules

- **`staging` is the base branch for all work**, not `main`: branch from it, compare against it, and open pull requests into it. `main` is a separate line; never merge, rebase or open a pull request against it unless the owner asks.
- Never read, print or copy `.env`, `.env.local` or other `.env*` files (except `.env.example`).
- jsdom tests make no network request; page tests reach only `127.0.0.1` (the dev server and mock API they start, and `cm-map`); e2e tests also a loopback API. No test contacts a live or development API, and tests never read `../cm-monorepo`.
- Page tests start their own `next dev` on port 4501 and share `.next/`: never run `npm run dev` or `npm run build` while they run.
- A new, changed or removed GraphQL document is a contract change for the API: owner decision, planned with the monorepo (`docs/rules/contract.md`).
- Most routes exist twice (German and English names, e.g. `pages/ort/` and `pages/location/`): a change to one usually needs its twin.
- Agents do not commit, stage, stash, reset or switch branches unless the owner asks. The orchestrator commits each accepted step (`docs/runbook.md` §14); working agents never do.
- Production code changes in test work only through seams agreed with the owner.
