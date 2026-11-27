# Plan: round `deps-2`

Status: scope set by the owner on 2026-11-27 ("drive 1-4 + 6 home", the answers to the deps open points); item 6 is already in `128a9ae` (frontend-60).
Kind: fix (follow-up of `deps`)
Branch: `chore/upgrade`
Decisions: `planning/deps-2/decisions.md`
Runbook: `docs/runbook.md`

## 1. Goal, non-goals, contract
- **Goal:** the spiderfy is drawn right (legs centred on the bubble, as many legs as the bubble counts, a spiral that keeps clear of the bubble and of itself); react-icons 5.7; the suggestion forms check emails as the admin app does; every screenshot baseline that moved since `deps` (maplibre 6, react-icons, frontend-60's icon sizes, the spiderfy) updated once, after one combined owner review.
- **Non-goals:** the build-time reads (lead, "not now"); FE-912 and the other open map bugs, unless the spiderfy fix closes them as a side effect (then they are closed under the bug policy).
- **Contract that stays:** no GraphQL document changes; the values sent to the API stay (an email the form now accepts is sent as typed).
- **Monorepo:** none. The API stores suggestion emails unchecked; the admin app checks the same `contactInfo` fields with yup 1's `.email()`.

## 2. Facts
| Fact | Source | Consequence |
|---|---|---|
| The API has no email rule for suggestions (`contactInfo`, `meta` are untyped JSON, stored as sent) | monorepo `dao/allowlist.ts › parseSuggestionInput`, `schema/location.ts`, `schema/event.ts` | "match the API's rule" means the admin app's: yup 1.7 `string().email()` (D2) |
| The spiderfy legs are fixed offsets from the clicked cluster's coordinates; the click then eases the zoom to `min(zoom, maxZoom - 1.1)`, i.e. out from 19 to 18.9, where a pin 5 m away can rejoin the cluster | `services/MapViewClustered.ts › click-clusters`, `services/MapSpiderfier.ts`, fixture `geojson.json` (loc-101/102/103) | hypothesis for "3 on the bubble, 2 legs, off-centre"; WP1 confirms it by measurement first |
| The spiral's first leg sits at 15 px, inside the 24 px bubble; foot separation 28 px for 32 px pins; the bubble is never hidden | `services/MapSpiderfier.ts`, `services/MapClusterDetail.ts` | wider spiral constants; SG-3's model changes with them |
| frontend-60 (`128a9ae`) moved about 40 shots by 1 px (fixed-size icons); owner review open in `work/review/` | frontend-60's message | one baseline update per spec at the end of this round, not two |

## 3. Steps
### WP0 Scopes and baseline
- The `deps` leads that the owner decided are removed from `planning/backlog/leads.md`.
- `CURRENT_ROUND = "deps-2"`, `deps-2-wp1` = `block(32)`, `deps-2-wp2` = `block(33)`.
- Baseline `verify:step` (`deps-2-wp0`) once the rig is free; screenshots not updated.

### WP1 Spiderfy (owner D1)
- **Kind:** implementing, bugs first: measure the circle case (bubble count and centre after the click settles, leg centre); record what is wrong as `[BUG] FE-32xx` page tests (geometry, not screenshots) and entries in `docs/known-bugs/map.md`; then fix.
- **Owns:** `services/MapViewClustered.ts` (click handler only), `services/MapSpiderfier.ts`, `services/MapClusterDetail.ts`, `test/browser/map/spiderfy.spec.ts`, `test/browser/map/helpers.ts`, `test/browser/visual/spiderfy.visual.spec.ts`, `docs/known-bugs/map.md`. Map pages and their twins (`karte/`, `map/`, embed) share this code.
- **Behaviour (owner):** legs centred on the bubble, one leg per counted place, a wider spiral, the group stays visible; the no-canvas spiderfy shots are dropped (their baselines deleted).
- **Measure first:** after the click settles, the bubble's count and centre against the legs' centre. Compare with FE-912 (its `[BUG]` test expects 3 legs for the 3-cluster) before assigning a new ID; a duplicate goes onto FE-912.
- **Two candidate fixes:** (a) the click never zooms out below the current zoom, so the bubble that was clicked stays the one shown; (b) after the camera settles, open the leaves of the cluster drawn then. Chosen by measurement; if the visible camera movement differs, one owner question.
- **Spiral:** first leg outside bubble radius + pin radius (24 + 16) plus a gap; foot separation above the 32 px pin.
- **Test changes expected (owner-decided, D1):** SG-1 and SG-3 change with the geometry (SG-3's hard-coded model with the constants); the six no-canvas spiderfy baselines and their test are removed (`git rm`, explicit paths).
- **Gate:** `verify:step`.

### WP2 Email check like the admin app (owner D2)
- Remove the yup 0.32 email override in `config/index.ts`; the forms use yup 1's `.email()`. The pins in `test/suggestions/validation-edge-cases.test.tsx` (and wherever the old verdicts are pinned) change to the new verdicts (owner-decided behaviour change). jsdom only.
- **Gate:** `verify:step`.

### WP3 react-icons 5.7.0 (owner D3)
- Exact install, lockfile diff checked (no production package moves). No code change expected.
- **Gate:** `verify:step`.

### WP3b Share on Bluesky (owner D6)
- The share button shares on Bluesky instead of X (icon, link, label; no handle). Shared by every page with share icons. jsdom tests; owner-decided behaviour change. Profile links: lead (D7).
- **Gate:** `verify:step`.

### WP4 Screenshots
- One `test:visual` on the final tree; review page built from the run's failing shots only (count checked against the log); the owner's verdicts from `work/review-deps-visuals/` and `work/review/` carried over where the shot is unchanged; the owner reviews the rest. Then `--update-snapshots` per approved spec, once.

## 4. Orchestration
- Order: WP0 and WP2 (jsdom) now; WP1 and WP3 when the rig is free; every gate when the rig is free.
- Every brief: node and npm through `zsh -lic '<cmd>'`; no `--update-snapshots` before WP4.
- The rig is held by cm-monorepo-c0 (`graphql-17`). Code and jsdom work starts now; page tests, gates and the install wait for the release.
- Workers: WP1 one worker (Sonnet) with the code map; WP2 one worker. One reviewer for WP1 (behaviour), WP2/WP3 checked by the orchestrator.
