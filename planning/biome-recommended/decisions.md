# Decisions: round `biome-recommended`

### D1 One step with parallel workers
- **Kind:** round
- **What:** the whole switch runs as one step (WP1) and one commit; inside it a groundwork worker and then three workers in parallel on disjoint paths, one reviewer, one gate.
- **Alternatives:** one step per area (config and auto-fixes, bug rules, a11y, `noExplicitAny` by area), each with its own gate.
- **Why:** the owner's wish (2026-12-05); the risk is in the shared types, which run first and alone.
- **Who:** owner
- **Undo:** split the remaining work into further steps.

### D2 Every project rule stays on top of recommended
- **Kind:** rule (code rules in `docs/architecture.md`)
- **What:** preset `recommended`, react/next/test domains `recommended`, the two promise rules; every rule the config lists today stays at its level with its options (a tuned warn below the preset's error rises to error); plus `useThrowOnlyError`, `noUnusedExpressions`, `noLoopFunc`, `noExtendNative`, which the monorepo runs too.
- **How it is listed:** `biome.json` names only what the preset does not give: rules outside recommended, entries with options, and entries that raise a rule whose default is `info`. Entries that only repeat a recommended rule at warn or error are dropped (the 0-warning gate blocks both alike). Proof: the diagnostics of the old lists plus recommended equal those of the trimmed config on the tree. Same way as the monorepo (owner's wording there: "don't list the old eslint rules that are already covered in the recommended list explicitly just the additional ones").
- **Alternatives:** plain recommended without the ESLint carry-over.
- **Why:** owner's answer to Q1 (b), 2026-12-05.
- **Who:** owner
- **Undo:** drop the listed rules from `biome.json`.

### D3 `noComponentHookFactories` off for tests
- **Kind:** round
- **What:** the rule is off for `test/**` with a reason in `biome.json`; on in production code.
- **Alternatives:** move 80 helper components to module level.
- **Why:** components declared once per test; no remount problem. Owner, Q2 (a).
- **Who:** owner
- **Undo:** remove the override.

### D4 The share copy link is a button
- **Kind:** rule (`docs/rules/site.md`)
- **What:** "copy link" in the share icons is a `button` that looks like today's link.
- **Alternatives:** keep `<a href="#">` with an ignore.
- **Why:** it does not navigate; owner, Q4 (a). Screenshots approved by the owner.
- **Who:** owner
- **Undo:** revert the component.

### D5 Embed preview iframes have a title
- **Kind:** rule (`docs/rules/site.md`)
- **What:** "Vorschau der eingebetteten Karte" / "Preview of the embedded map"; tours "Vorschau der eingebetteten Tourenkarte" / "Preview of the embedded tour map".
- **Alternatives:** other wording.
- **Why:** screen readers name the frame; owner, Q5 (a).
- **Who:** owner
- **Undo:** remove the keys and the attributes.

### D6 `noImplicitAny` on, in this round
- **Kind:** rule (`docs/architecture.md`)
- **What:** `tsconfig.json` sets `noImplicitAny: true`, switched on at the start of WP1 so no worker can remove `: any` without a type.
- **Alternatives:** a later round.
- **Why:** owner, Q6: "do it now in both repos". 13 errors today.
- **Who:** owner
- **Undo:** set it back to `false`.
