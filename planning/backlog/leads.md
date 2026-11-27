# Backlog: leads

Status: backlog, not planned. Loose ends that closed rounds left behind, each with enough context to pick it up without the round's record. A lead moves into a round's plan, or into another backlog file, when it is scheduled; it is deleted here when it is done or dropped. The full record of the round named in each heading is under its `round/*` tag (`docs/rounds.md`).

## From `next-16` (Next 16 and React 19, lint on Biome)

### Lint: checks lost in the move from ESLint to Biome
- **Context:** the round replaced ESLint (`next/core-web-vitals`) with Biome at a rule set equal to the old checks, scoped to `pages/` and `components/`. Biome has no rule for 21 of the checks that were on, so they are not checked today.
- **The lost checks:** `react/no-unescaped-entities`, `react/display-name`, `react/no-deprecated`, `react/no-find-dom-node`, `react/no-is-mounted`, `react/require-render-return`, `react/jsx-uses-react`, `react/jsx-uses-vars`, `import/no-anonymous-default-export`, the Next rules `no-html-link-for-pages`, `no-typos`, `no-duplicate-head`, `no-assign-module-variable`, `no-css-tags`, `no-page-custom-font`, `no-title-in-document-head`, `no-styled-jsx-in-document` and `no-script-component-in-head`, the Google Analytics script rule (only a nursery rule in Biome, left off), and `jsx-no-undef` (typecheck covers it).
- **Where it goes:** the tooling round (`tooling.md` §1). The monorepo rule set replaces most of them; list the ones it does not, and decide per check whether a review rule or nothing replaces it.

### Lint: the Biome warnings
- **Context:** lint ends with 0 errors but with warnings that ESLint never reported. Almost all are `useExhaustiveDependencies` findings: Biome's hook-dependency rule is stricter than `react-hooks/exhaustive-deps`. No dependency array was changed in the round, because adding a dependency changes when an effect runs. One is `noImgElement` on the footer's `chakra.img`, which ESLint's rule did not see.
- **Where it goes:** the tooling round (`tooling.md` §1): each finding is fixed with a reason or ignored with a `biome-ignore` and a reason, with a test where the effect timing matters. Count them again at the start.

### Rig: the `ANALYZE` variable is dead
- **Context:** the bundle analyser plugin left `next.config.js` (Next 16 has `next analyze`, which `build:analyze` now runs). The rig still sets `ANALYZE: "false"` in the environment of its builds and dev servers: `playwright.config.ts`, `test/e2e/playwright.config.ts`, `scripts/test/run-build.mjs`. Nothing reads it.
- **What to do:** remove the three lines. Harmless; tooling round or any rig step.

### Rig: the recording API's clock preload inherits `Date.parse` and `Date.UTC`
- **Context:** `scripts/test/record-clock-preload.cjs` (loaded into the monorepo's API when the world is recorded, not into Next) gives its offset `Date` the statics through `Object.setPrototypeOf`. The page tests' preload had the same shape and broke on Next 16, which copies only the global `Date`'s own properties (`Date.parse is not a function` in the dev server). The page-test preload now defines them as own properties.
- **What to do:** nothing while the file is loaded only into the API. If it is ever loaded into a Next process, define `parse`, `UTC` and `now` as own properties first.

### Rig: the dev-server guard does not see `next start`
- **Context:** `scripts/test/next-holders.mjs` finds a running Next on a dist folder through the locks that `next dev` and `next build` take (Next 16 moved them under `<distDir>/dev/lock` and `<distDir>/lock`). `next start` takes no lock, so a production server on the same folder goes unseen. The guard it replaced (the old `trace` file) had the same gap.
- **What to do:** if it ever bites, add a port check for the known server ports. Low priority: no round script runs `next start`.

### Deploy: three settings and one dependency for the owner
- **Context:** the round kept deploy builds as they were on Next 14; these are the places where Next 16 offers a different default.
  - `experimental.agentUpgrade: false` in `next.config.js`: Next 16's default asks the npm registry for security advisories during every build. Test builds must not reach the network, and Next 14 deploy builds made no such request. Whether deploy builds should run the check (for example through an environment switch) is open.
  - `agentRules: false`: otherwise `next dev` writes an `AGENTS.md` into the repo root when it detects a coding agent. Keep it off unless the repo wants Next's agent file.
  - The dev-tools badge: `next dev` draws it into every page. The screenshots hide it; `devIndicators: false` would remove it for developers too. Owner's taste.
  - `sharp` is now a transitive dependency of `next` (for `next/image`). The deploy host must be able to install it, and Next needs Node 20.9 or newer.

### Site: two observations from the tests-first step, not recorded as bugs
- **No canonical link on the home page:** the place and tour pages emit one (the place's points to a tour address, a known bug of its own); the home page emits none, in either language. Whether that is wanted is a rule question for `docs/rules/site.md`. If the owner says it should have one, it becomes a `[BUG]` entry under the bug policy.
- **`pages/robots.txt` looks dead:** the site serves `public/robots.txt`, which wins for `/robots.txt`. Check whether anything reaches the page route; if not, delete it (the tooling round's dead-code pass, `tooling.md` §2, would also find it).

### Checks by hand that the round could not make
- **Pages to look at on a production build** (`next start` of a test build, never against `.env.local`): home in German and English (hero, cards, map), a place and a tour detail page (images and the icons from `components/ui/SVG.tsx`, which are now files under `/_next/static/media` rather than inlined), the footer logos, the event suggestion form, and the embed creators. The screenshots cover these on `next dev` only.
- **`next dev` by hand:** whether the dev overlay or the version check bothers anyone.
- **e2e baselines:** the e2e tests first ran on Next 16, against a monorepo staging that already had graphql 17; there is no e2e run on Next 14 or against graphql 16 to compare with.
