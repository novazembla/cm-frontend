# Handover: round `next-16`

Range: `51da875` to the round's handover commit (after `af8482b`), branch `chore/upgrade`.
Kind: upgrade. Plan and decisions: `planning/next-16/`. Runbook: `docs/runbook.md` §4 step 9.
This file is self-contained: it cites nothing in `work/`. After the round closes, read it from the tag `round/next-16`.

The owner was away from WP0 onwards and asked the orchestrator to decide on its own (decision D-auto). Every decision the orchestrator took is listed in `decisions.md` as "orchestrator decision", and §12 below collects the ones to review.

## 1. Result in one table
| | Baseline (chakra-3 final, Next 14) | Now (`dca03dd` gate `next-16-wp2c`, Next 16) |
|---|---|---|
| Normal tests passed | 1229 (1279 after WP0's new tests, gate `next-16-wp0b`) | 1279 |
| `[BUG]` tests failing by assertion | 149 | 149 |
| Regressions | – | 0 (`RESULT: OK`) |
| `check-bugs --final` | – | 149 `[BUG]` tests, 107 entries, 107 proven, 0 errors, 0 warnings |
| `typecheck`, `lint` | 0 errors; ESLint 0 warnings | 0 errors; Biome 0 errors, 32 warnings (§11) |
| `npm run test:build` | BUILD: OK (monorepo staging `782829d`) | BUILD: OK, 0 warnings (monorepo staging `577f1c37`, graphql 17) |
| `test:visual` | 116 passed | 116 passed, no baseline changed (after D-W2f) |
| `test:e2e` | no baseline | 23 passed (monorepo staging `577f1c37`) |

Count check:
- `[BUG]`: 149 − 0 turned normal + 0 new = 149.
- Passed: 1229 + 0 turned normal + 50 new (WP0: 41 in the main pass, plus the 9 route checks again in the dev pass) − 0 deleted = 1279, as the WP0 gate showed on Next 14.

Commits after the last full run, and what was re-run for them: the visual-fix commit (a screenshot-only style sheet, D-W2f) came after the last `verify:step`. `test:visual` ran on it (116 passed) and so did typecheck and lint. The style sheet is applied only while a visual test takes its screenshot, so the gate's tests do not load it.

## 2. Security
### Closed
None.
### Open
The round left them unchanged; see `docs/known-security-issues.md`.

## 3. Closed IDs and patterns
None.

## 4. Bugs found and fixed in steps
None.

## 5. New IDs
None. The blocks FE-2601…2659 (`block(26)`–`block(28)`) stay unused.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| WP0 | `51da875` | Round opened; 7 new test files on Next 14 pin config rewrites/CORS/robots, `<head>` tags, extra routes, images and logos, locale, build outputs and preview |
| WP1 | `5f3f457` | Next 16.4.6 on Turbopack, React 19.3.1, Biome lint; next-images, bundle analyzer, webpack hook, postcss/autoprefixer pins removed; `next-env.d.ts` untracked. Checked by the short gate only (D-Q11) |
| WP2 | `dca03dd` | Tests and rig green on 16: clock preload, registry version-check stub, dev-lock guard helper, Turbopack warm-up, HMR path, React 19 message texts; `agentRules: false`; `start-next-on-passenger.js` deleted; docs |

| WP2 follow-up | `af8482b` | The dev-tools badge of `next dev` is hidden in screenshots (D-W2f); handover |

A commit of the deps round (`31321a7`, planning only) sits between WP1 and WP2 on the same branch.

## 7. Dependency versions
| Package | Before | After |
|---|---|---|
| `next` | 14.2.33 | 16.4.6 (exact) |
| `react`, `react-dom` | 18.3.1 | 19.3.1 (exact) |
| `@types/react` | 18.3.26 | 19.3.3 (exact) |
| `@types/react-dom` | 18.3.7 | 19.3.0 (exact) |
| `@biomejs/biome` | – | 2.6.8 (exact; the monorepo's version) |
| `eslint`, `eslint-config-next` | 8.57.1, 14.2.33 | removed |
| `next-images`, `@next/bundle-analyzer` | 1.8.4, 12.0.8 | removed |
| `postcss`, `autoprefixer` (direct), `overrides.postcss` | 8.4.31, 10.4.2, pin 8.4.31 | removed; `postcss` resolves to 8.5.23 through Next |

New transitive production packages: `sharp` 0.35.5 with its `@img/*` platform packages, `detect-libc`, `@img/colour`. Next 16 brings them for image optimisation. Next's own `@next/env`/`@next/swc-*`, `@swc/helpers`, `styled-jsx`, `scheduler` and `nanoid` moved with it.

## 8. Rule decisions and contract
None. No GraphQL document changed, and visitors see no change of behaviour that the tests know of.

## 9. Review list of test changes (runbook §10)
- `[BUG] ID` removed on closure: none.
- Support, setup, fixtures or config: `test/browser/clock-preload.cjs` (the pinned `Date` keeps `parse`/`UTC` as own properties; Next 16 copies only own properties), `test/browser/net-guard-preload.cjs` (answers Next's registry version check locally, D-W2a), `test/browser/fixtures/global-setup.ts` (Turbopack warm-up settle signal: no new static chunk and no `turbopack-message`/`reloadPage` frame on `/_next/hmr`), `test/mock-api/preflight.mjs`, `scripts/test/run-e2e.mjs`, `scripts/test/run-build.mjs`, `scripts/test/next-holders.mjs` (new: detects a running Next of this repo by `<distDir>/lock` and `<distDir>/dev/lock`), `playwright.config.ts` (`--no-lint` gone), `vitest.config.mts` (comment).
- Visual rig: `test/browser/visual/helpers.ts` and the new `test/browser/visual/hide-dev-tools.css` (D-W2f).
- Selector or setup changes with unchanged assertions: `test/browser/shell/backend-errors.spec.ts` (FE-1315's tests read the page after hydration has settled, D-W2c); `test/suggestions/form-controls.test.tsx` (`waitFor` on the linked error message, D-W2b); `test/browser/smoke/network-guard.spec.ts` (HMR URL `/_next/hmr`); `test/browser/render/content.spec.ts` (React 19 wording of FE-1107's known warning, D-W2d); `test/browser/render/routes.spec.ts` (FE-806's known message, D-W0b); `test/app-shell/multilang-fallback.test.tsx` (`React.JSX.Element`).
- Rewritten at behaviour level: `test/browser/content/build-output.spec.ts` (WP0's own test): the build id is a commit in the branch's history instead of HEAD itself, so that commits by other sessions during a run cannot break it (D-W2e, owner).
- Owner-decided behaviour changes: none.
- New tests (WP0): `test/browser/content/{next-config,head,images,locale,preview,build-output}.spec.ts`, `test/browser/render/routes.spec.ts`.

To confirm by the owner: the registry stub (D-W2a) and the form-control `waitFor` (D-W2b).

## 10. Deploy notes for the owner
- The lockfile changed: the host's `npm ci` installs Next 16, React 19 and `sharp` (which has native binaries; the host's platform package comes from `@img/*`).
- `next build` is a Turbopack build now. No build flag is needed, so the monorepo's deploy script (`npx next build`) still works; the switch to `npm run build` stays in `planning/backlog/tooling.md`.
- `next.config.js` no longer reads `NEXT_PUBLIC_API_URL` at load. A build with the variable unset no longer stops at once; it fails later, when pages render against the API.
- `experimental.agentUpgrade: false`: Next 16 would otherwise ask the npm registry for security advisories during every build (D-W1f). Turn it on for deploy builds if you want those notices.
- `start-next-on-passenger.js` is gone (D-W1h, owner decision D1 of the backlog plan). Under 16 it crashed on load.
- No environment variable changed.
- Next 16 needs Node 20.9 or newer (`engines`); the host runs Node 24.

## 11. Flakes and noise
- **FE-1315:** on Next 16 its `[BUG]` tests passed now and then, because they read the server's 500 page before the client crashed. They now read the page after hydration has settled, and 150 of 150 load runs failed by assertion (D-W2c). The bug is unchanged.
- **Under heavy artificial load** (the shell folder 10× on 4 workers), 7 of 1000 normal runs of `menu`, `drawer` and `header` specs failed once each. The gates never showed them. They may be load-sensitive; watch for them.
- **Lint warnings:** 32 Biome warnings, against 0 under ESLint. 31 are `useExhaustiveDependencies` findings that ESLint's rule did not report (D-W1a; no dependency array was changed), and 1 is `noImgElement` on `chakra.img` in the footer (D-W1e). They are for the tooling round.
- **jsdom noise:** 3 "cannot be a descendant of `<a>`" hydration lines (in the tests of the home cards, the home highlights and the mission collapse). All three come from the mission statement's arrow link: this is FE-1107. React 18 printed the same lines as `validateDOMNesting`.
- **FE-806:** the key-spread messages are known and unchanged.

## 12. Open points for the owner
Orchestrator decisions taken while you were away (full text in `decisions.md`):
- **D-W1a / D-W1c / D-W1e (lint):** Biome took over 26 of the 47 ESLint rules that were on. 21 checks are lost: `react/no-unescaped-entities`, `react/display-name`, `react/no-deprecated`, `react/no-find-dom-node`, `react/no-is-mounted`, `react/require-render-return`, `react/jsx-uses-react`, `react/jsx-uses-vars`, `import/no-anonymous-default-export`, the Next rules `no-html-link-for-pages`, `no-typos`, `no-duplicate-head`, `no-assign-module-variable`, `no-css-tags`, `no-page-custom-font`, `no-title-in-document-head`, `no-styled-jsx-in-document` and `no-script-component-in-head`, the nursery-only `next-script-for-ga`, and `jsx-no-undef` (typecheck covers it). The monorepo rule set of the tooling round replaces most of them.
- **D-W1d:** `next-env.d.ts` is untracked; `types/next.d.ts` carries the global references.
- **D-W1f:** `agentUpgrade: false` (see §10).
- **D-W1h:** `start-next-on-passenger.js` deleted.
- **D-W2a:** the registry version check of `next dev` is answered by a stub in the rig's network preload.
- **`agentRules: false`:** otherwise `next dev` writes an `AGENTS.md` into the repo root whenever it detects a coding agent.
- **WP0 observations, not recorded as bugs:** the home page emits no canonical link, and `pages/robots.txt` looks dead because the site serves `public/robots.txt`.

## 13. Leads for the next round
- Tooling round: the Biome monorepo rule set, the 32 warnings, the lost rules, the reformat, fallow; `ANALYZE` in the rig env is dead (`playwright.config.ts`, `test/e2e/playwright.config.ts`, `scripts/test/run-build.mjs`); `scripts/test/record-clock-preload.cjs` lacks the `Date.parse`/`Date.UTC` fix if it is ever loaded into Next.
- deps round: with ESLint gone, the reason `planning/deps/plan.md` gave for holding TypeScript 7 and ESLint 10 no longer applies (the deps session knows).
- `next-holders.mjs` does not see a `next start` (it takes no lock); the old `trace` guard had the same gap.

- **Lessons for the close (runbook §15 step 2, into `.claude/agents/orchestrator.md` §6):**
  - `next dev` draws its dev-tools badge into every page, and screenshots hide it.
  - `next dev` writes an `AGENTS.md` unless `agentRules: false` is set.
  - The dev server asks the npm registry for the latest Next version; the rig answers locally.
  - Next 16 copies only the pinned `Date`'s own properties.
  - Error-page `[BUG]` tests read the page after hydration.
  - `test/browser/smoke/` runs only in the dev pass, so a "build check" with one spec file needs a main-pass file.
  - Other sessions commit to the shared branch during gates: no test may compare against HEAD.
  - `next-env.d.ts` is generated per dist folder and untracked.

## 14. Not verified for this handover
- `test:e2e` and `test:build` ran against the monorepo's staging at `577f1c37`, which already has graphql 17. There is no e2e run against graphql 16 and no e2e baseline on Next 14.
- The handover-and-style-sheet commit has no `verify:step` of its own (see §1).
- Pages to look at in a browser (`next start` of a build): home de/en (hero, cards, map), a place and a tour detail page (images, the icons from `components/ui/SVG.tsx`, which are now files under `/_next/static/media` rather than inlined), the footer logos, the event suggestion form, and the embed creators. `test:visual` covers them on `next dev`, not on a production build.
- `next dev` by hand: whether the dev overlay or the version-staleness check bothers you (the rig answers the version check itself, D-W2a).
- The 32 Biome warnings were not cleared (tooling round).
- Hygiene grep over the round's diff: no new `.only`, `it.fails`, `@ts-ignore` or `@ts-expect-error`. 11 `biome-ignore` comments replace existing `eslint-disable` comments, each with a reason. One conditional `test.skip` with a reason is in `build-output.spec.ts`.
