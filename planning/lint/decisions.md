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
