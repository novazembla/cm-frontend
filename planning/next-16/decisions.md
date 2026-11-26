# next-16: decisions

Round opened 2026-11-26 at the owner's go, after chakra-3 closed (`03cc8ea`). Questions and full texts: the round's questions file (Q1–Q13).

- **D-Q8 (round):** Biome/fallow/format, the monorepo deploy script and e2e coverage on Turbopack move to `planning/backlog/tooling.md`. The tests-first pins stay as WP0: an upgrade round is verified by all tests.
- **D-Q9 (round):** lint moves to Biome (linting and formatting) instead of ESLint 9. How far: D-Q13.
- **D-Q10 (round):** the round runs on `chore/upgrade`.
- **D-Q11 (round):** WP1's gate is typecheck, lint and one production build through the main page-test pass with one smoke file; WP1 is committed without other test runs, and the commit message says so. Baseline = chakra-3's final verification (`chakra-3-wp10`, `chakra-3-wp10-visual`, test:build on `77a6766`); HEAD differs from it by docs and planning only.
- **D-Q12 (round):** WP1 goes from Next 14 straight to 16.4.6 together with React 19; the 15 and 16 upgrade guides are both read.
- **Versions at go (registry 2026-11-26):** `next` 16.4.6, `react`/`react-dom` 19.3.1, `@types/react` 19.3.3, `@biomejs/biome` 2.6.9 (monorepo uses 2.6.8).
- **D-Q13 (round):** WP1 replaces ESLint with Biome (`@biomejs/biome`), rule set equal to today's checks (Biome's Next and React rules), today's scope `pages/` and `components/`, 0 errors. ESLint, `eslint-config-next` and `.eslintrc.json` go. Biome's formatter is configured with the monorepo's settings but not run; no `format:check`. The monorepo rule set, the reformat and the pre-commit hook stay in `planning/backlog/tooling.md`. Today's Next-specific checks Biome lacks are listed in WP1's report.
- **D-auto (process), 2026-11-26:** the owner is away until the round's sign-off and asked the orchestrator to work independently: it decides open questions itself, with the advisor's feedback, records each here as "orchestrator decision", and lists them in the handover for the owner's review. The owner signs off and closes the round. The next session expects Next.js 16 on `chore/upgrade`.
- **D-W0a (orchestrator decision):** the sitemap `-` file pattern is not pinned separately; `-` and `_` go through the same rewrite pattern in `next.config.js`, and `/sitemap_index.xml` exercises it.
- **D-W0b (orchestrator decision):** the new route checks let FE-806's console message through (the same `known` pattern as `render/events.spec.ts` and `render/embed.spec.ts`), because the dev pass runs every render check.
