# Backlog: Biome lint rules to the recommended set

Status: backlog, not planned. Decided by the owner on 2026-12-05: the switch is done **in one go**, as one round, not rule by rule.

## The goal
- Every rule of Biome's **recommended** set is on, at its default severity or stricter.
- In addition **`noFloatingPromises`** and **`noMisusedPromises`** are on (both nursery rules of the `types` domain, not part of the recommended preset).
- The gate stays as it is: `npm run lint` with 0 errors and 0 warnings, so every finding is fixed (or the rule is set off for a named file with a reason, as `biome.json` already does in its overrides).

## Where it stands (measured 2026-12-05, Biome 2.6.10)
- `biome.json` uses `"preset": "none"` and lists its rules by hand: 102 rules in the base and nine overrides. Of the 218 recommended rules (non-nursery, outside a domain) 67 are on and 151 are off. Another 67 rules are recommended only through a domain (react, next, test, ...); the config sets those domains to `"none"` and has 16 of them on by name.
- A throwaway run of the recommended preset found about 1,440 findings on today's code. The large ones:

| Rule | Findings | Default | Note |
|---|---|---|---|
| `noExplicitAny` | 873 | warn | about 60 % of all findings; needs real types for the API data (see "Order of work") |
| `useImportType` | 107 | warn | `import type`; Biome fixes it (`--write`) |
| `useOptionalChain` | 46 | warn | Biome fixes it |
| `useParseIntRadix` | 34 | info | |
| `noAccumulatingSpread` | 26 | warn | performance, spreads in `reduce` |
| `noUnusedFunctionParameters` | 25 | warn | |
| `useIterableCallbackReturn` | 20 | error | `map`/`filter` callbacks without a return |
| `noArrayIndexKey` | 19 | error | react domain |
| `noGlobalIsNan` | 10 | warn | |
| `noImplicitAnyLet` | 9 | error | |
| `useButtonType` | 9 | error | a11y |
| `noThenProperty` | 7 | error | |
| `noUnsafeOptionalChaining` | 4 | error | real crash pattern |
| `useValidAnchor`, `useIframeTitle` | 3, 3 | error | a11y |

- About 30 more recommended a11y rules and the security rules (`noBlankTarget`, `noGlobalEval`, `noScriptUrl`) have 0 findings today: they cost nothing to switch on.
- `noFloatingPromises`: 27 findings, `noMisusedPromises`: 2.

## The promise rules cost no time
They use Biome's own type inference (the `types` domain), not the TypeScript compiler. Measured on a copy of the tree, three runs each: `biome lint` of the 549 files takes about 0.38 s with today's config and about 0.42 s with both rules on. That is no reason for a separate slow check at the end of a round: they go into the normal lint and the gate. If a later Biome version makes them slow (for example by reading `node_modules` type definitions), move them into a separate config run at round end then, and say so in `docs/testing/README.md`.

## Traps
- **Tuned options:** switching to `"preset": "recommended"` (or `"recommended": true`) turns rules this config tuned back to their defaults unless they are declared again: the ignore list of `noUnusedVariables` (`err`, `e`), `noRestrictedTypes`, `useComponentExportOnlyModules`, and the severities the config raised to error. Keep every existing entry and its overrides; check with `biome rage` or a diff of the effective rules before and after.
- **Domains:** `"domains": { "react": "none", "next": "none", ... }` stays unless the round decides to turn the react and next domains to `"recommended"`. **Owner question at planning:** do the domain-recommended rules (react, next) count as "all recommended"? `noArrayIndexKey` and the hook rules are in that set.
- **Nursery rules** change between Biome versions; pin the version (already exact) and read the changelog when Biome moves.
- **Auto-fixes** (`biome lint --write`, and `--unsafe` for some rules) change many files at once: run them as their own commit with no other change, then the gate, so a behaviour change is easy to find.
- **`noExplicitAny` is the bulk of the work.** The API data is typed `any` throughout (the GraphQL answers in components and services). Fixing it means types for the answers (generated from the documents or written by hand); `unknown` plus narrowing where a type is not worth it. Tests use `any` widely for fixture data; decide at planning whether `test/**` gets the rule at the same severity.

## Order of work (suggestion for the plan)
1. Config: preset recommended plus the two promise rules, every tuned entry kept; record the findings per rule as the baseline.
2. Free rules and auto-fixes (`useImportType`, `useOptionalChain` and the other fixable ones), one commit.
3. Bug-pattern rules (`noUnsafeOptionalChaining`, `noThenProperty`, `useIterableCallbackReturn`, the promise rules, `noImplicitAnyLet`, `useParseIntRadix`, `noGlobalIsNan`): each finding read by hand; a real bug found here goes through the bug policy (test first).
4. a11y rules (`useButtonType`, `useValidAnchor`, `useIframeTitle`): visible markup, so `test:visual` for the touched pages.
5. `noExplicitAny`: by area (services, components, pages, utils, tests), with types for the API answers.
6. Gate: `verify:step` and `test:visual` at the end; the lint is at 0 errors and 0 warnings.

The sibling monorepo made the same comparison for its own config in the same week; plan both repos with the same Biome rule set where they share code style.
