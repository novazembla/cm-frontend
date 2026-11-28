# Plan: round `cluster-zoom`

Status: approved by the owner on 2026-11-28
Kind: upgrade (behaviour change of the map's groups and spiderfy)
Branch: `fix/cluster-zoom` (from `staging`, after the owner has merged `chore/upgrade` into `staging`)
Decisions: `planning/cluster-zoom/decisions.md`
Runbook: `docs/runbook.md`
Owner questions: `work/cluster-zoom-questions.md` (the file wins over §6)

## 1. Goal, non-goals, contract
- **Goal:** the map's deepest zoom is a hard stop at 18, with no bounce, and the groups of pins end there.
  - A click on a group below 18 zooms to the level where it splits. A group that never splits (all places within about 6 m) opens its spiderfy at once, at the current zoom.
  - At 18 every group on screen opens its spiderfy by itself once the map rests, and its bubble turns from burgundy to #333.
  - Zooming out below 18 closes the spiderfies opened there; one opened by a click below 18 closes on the next zoom change.
  - A click on a spider leg closes that group and opens the page. The page centres the map on its highlight at the place's own point. The group stays closed, and burgundy, until the visitor moves the map, or until a click on it opens it again.
  - The same on `/karte`, `/en/map` and the embeds that show groups.
- **Non-goals:**
  - the look of the legs and their popups;
  - FE-2911 (its tests stay red, and keep failing by assertion);
  - the other parts of the backlog lead "Event place: map details": the dev seed re-record, the highlight colour and the double navigation from a popup link;
  - the grouping radius (35 px stays);
  - the embed with `cluster=0`, which shows no groups.
- **Contract that stays:** `docs/rules/contract.md` (no GraphQL document changes); the `/geojson` feed and its use.
- **Monorepo:** none.

## 2. Facts that overrule earlier documents
| Assumption | What the code says | Consequence |
|---|---|---|
| The map rests at 19 (`docs/known-bugs/README.md`, `REST_ZOOM` comment) | The `moveend` hook in `CultureMap.init` zooms back to `maxZoom - 1.1` = 18.9, so at rest the map already shows zoom 18's groups; overzooming shows zoom 19's and 20's for a moment, then the bounce | With the cap at 18, the groups at rest stay as today; the bounce and the short-lived finer groups go (the owner's report). |
| "Zoom 20 is the top" | `config.maxZoom` 20 is maplibre's limit; `clusterMaxZoom` 20 | Both become 18, and the bounce goes. The deepest view is 18.0 instead of 18.9: a little less detail of the base map. |
| 35 px of grouping | At Berlin: about 12.7 m at zoom 17, 6.4 m at 18, 3.2 m at 19 | At 18, places under about 6 m apart are one group; the three pins at the Evangelische Schule Lichtenberg stay one group of 3 and open as a spiderfy. |
| A leg knows its place | Every leg carries the group's point (`MapSpiderfier`); an event leg flies there, then the event page pans to its own point | The leg click passes no point; the page's highlight moves the map (Q7). |
| One spiderfy | `MapSpiderfier.previousSpiderLegs` and `MapClusterDetail` (one hash, one settle token) are single-instance; `clusterDetail.hide()` is called from about ten places in `CultureMap.ts` | Several open spiderfies is groundwork: a design note first (WP3). |
| Paint by zoom | maplibre allows `["zoom"]` in a paint property only as the input of a top-level `step` or `interpolate` | The bubble colour follows the open state (closed groups at 19 stay burgundy). To be settled in the design note. |

## 4. Steps

**Flow (D10):** the code is built first, reviewed and tried by the owner with `npm run dev` before the final gate; the tests follow the owner's feedback. Each new test is still proven red on `staging` in a gate worktree. WP3 (design note) is replaced by a code map in WP4's brief; WP2 and WP4 are built by one worker in one go and committed as two commits after the gate. Order: WP0 (when the rig is free) → build WP2+WP4, then WP5 (FE-906) → review → the owner tries both with `npm run dev` → feedback → WP1 tests and the test changes of WP2/WP4/WP5 → WP6 (HTML, worker and reviewer) → WP7 final gate with the full visual run and the review page → commits (one per step).

### WP0 Baseline
- **Kind:** groundwork
- **Changes:** none in production
- **Owns:** `scripts/test/bug-scopes.mjs` (`CURRENT_ROUND = "cluster-zoom"`, scopes `cluster-zoom-wp1`… with `block(57)` on)
- **Baseline:** `npm run verify:step` counts and bug report → `work/cluster-zoom-baseline/`. It runs alone, under the test-rig locks, once the other session has released the rig.

### WP1 Tests first, on today's code
- **Kind:** implementing (tests only)
- **Owns:** `test/browser/map/zoom-cap.spec.ts` (new), `test/browser/map/helpers.ts` (new helpers only)
- **Tests written first:** each fails by assertion on today's code and is committed with WP2's fix (runbook §8). WP1 is a work step, not a commit: its tests go into WP2's commit.
  - ZC-1: zooming in with the wheel as far as it goes ends at exactly 18, and the map stays there; it does not exceed it and does not bounce.
  - ZC-2: while zooming in past 18 (wheel held), the group of `SAME_A`, `SAME_B` and `SAME_NEXT` never splits (the owner's report: today it splits for a moment at 19).
  - ZC-3: the + button and a double click stop at 18.
  - ZC-4: a click at zoom 15 on a group that never splits (the twelve places of `SPIDER_PLACE`, or the two at `SAME_AT` while alone) opens its legs without zooming in; a click on a group that splits eases to its expansion zoom (M5-1 already pins that).
- **Layer, bands:** Playwright, `@desktop` and `@mobile` (pinch by touch where the helpers allow).

### WP2 Hard stop at 18, groups end there, click rules
- **Kind:** implementing
- **Changes:**
  - `config/index.ts`: `maxZoom` 18.
  - `services/CultureMap.ts`: remove the `moveend` zoom-back.
  - `services/MapViewClustered.ts`:
    - `clusterMaxZoom` = `maxZoom`, source `maxzoom` = `maxZoom + 1`.
    - The cluster click:
      - below 18, it eases to the expansion zoom when that is at most 18;
      - a group whose expansion zoom lies above 18 (it never splits) opens its legs at the current zoom (Q11), centred as today;
      - at 18, it opens the legs (an interim; auto-open is WP4);
      - the `children[0].cluster` branch and the `maxZoom - 2` / `- 1.1` caps go.
- **Owns:** the files above; `test/browser/map/helpers.ts` (`REST_ZOOM` comment, `spiderfy()` leg counts), `test/browser/map/markers.spec.ts`, `spiderfy.spec.ts`, `popup-anchor.spec.ts`, `event-pins.spec.ts`, `gestures.spec.ts`, `test/map/map-services.test.ts`, `docs/known-bugs/map.md`, `docs/known-bugs/README.md`, `docs/rules/site.md` (map section).
- **Closes:** FE-912. Its test is rewritten under the owner's decision (D9): a click below 18 on the group holding the three places opens their legs, at once when the group never splits (D3), else after the ease (WP2: the legs open on arrival at 18 by the interim branch). The title loses `[BUG] FE-912`, and the entry is deleted.
- **Keeps:** M5-1 (a cluster click zooms in and splits it), M6-3…M6-8, EP-*, PA-1/2/3, SG geometry numbers.
- **Test changes expected (owner decision):**
  - M6-9: the zoom-back is gone. Its title and assertion change to "comes to rest at 18" (D2).
  - `REST_ZOOM` becomes 18. `focusPin`/`focusEvent` try `[17, 18]`; a pin alone only at 19 needs another pin (EP-*, M4-*, `karte-event-popup`). The `spiderfy()` leg count stays 3 (`SAME_NEXT` is in the group at 18); its "the click eases the camera out" comment goes. Each change is listed and classified (runbook §10).
- **Verify first in the browser (runner):**
  - what `getClusterExpansionZoom` returns for a group that never splits (same address);
  - that the leg counts and the pins `focusPin`/`focusEvent` find at 18 are as above.
- **Visual:** the 6 spiderfy shots and `karte-event-popup` → `npm run visual:review` for the owner.
- **Gate:** `npm run verify:step`.
- **Undo:** `git revert`.

### WP3 Design note: several spiderfies at 18 (replaced by a code map in the worker brief, D10; the points below go into that brief)
- **Kind:** groundwork (design note first, from a Sonnet code map)
- **The note settles:**
  - **State:** one spiderfy per group, keyed by the group's point. `MapSpiderfier` gets one instance per group, or a keyed store. Leg popups work with several spiderfies open.
  - **Open:** on `idle` after the map rests at 18, for the groups on screen, reusing the `waitForSettle` token pattern. Again after a pan.
  - **Close:** the ones opened at 18 below 18 (Q9); one opened by a click below 18 on the next zoom change (Q11). On a filter, a language switch or new data, and then open again.
  - **The leg click:**
    - It closes its group, passes no point, and the page centres on its highlight.
    - The group stays closed until the visitor moves the map. A move by the page (`panTo`, `cmAnimation`) does not count.
    - A click on a closed group opens it.
  - **The bubble colour:** #333 while open, burgundy while closed. The note picks the expression: a filter on `cluster_id`, or a second layer.
  - **The `clusterDetail.hide()` call sites** in `CultureMap.ts`: what each means now.
  - **`overlayZoomLevel`**, which is shared with the popup code in four services.
  - **Overlapping legs** of neighbouring groups.
  - **The embeds:** the clustered view only.
- **Output:** `work/cluster-zoom-design.md`. The owner reads it if it changes anything visible.

### WP4 Auto-open at 18, closing, leg click, colour
- **Kind:** implementing
- **Changes:** `services/MapClusterDetail.ts`, `services/MapSpiderfier.ts`, `services/MapViewClustered.ts`, `services/CultureMap.ts` (as the note says), `config/index.ts` (the colour #333, beside `colorDark`)
- **Owns:** the files above; the test files of WP2; `test/browser/embed/` (one new spec); `test/browser/visual/spiderfy.visual.spec.ts` and its baselines; `docs/rules/site.md`
- **Tests first (red on WP2's code):**
  - at 18 every group on screen has its legs open without a click;
  - after a pan, new groups open;
  - a click on an open group does nothing;
  - at 18.9 every spiderfy is closed;
  - an open group's bubble is #333 and a group below 18 is burgundy (pixel sample at the bubble's centre);
  - a leg click opens the page, the map's centre ends on the highlight's point and that group is closed; it opens again after a pan by the visitor, or by a click on it;
  - an event leg makes one move, not two;
  - the same in an embed with groups.
- **Test changes expected:** `spiderfy()` no longer clicks; it waits for the legs. Each change is listed (runbook §10).
- **Visual:** the spiderfy shots again (#333), plus a new shot of a closed group beside open ones → owner approval.
- **Gate:** `npm run verify:step`.
- **Undo:** `git revert`.

### WP5 FE-906: the view after a filter fits the filtered points (owner 2026-11-28)
- **Kind:** implementing
- **Changes:** `services/CultureMap.ts › fitToBounds` eases to the computed camera; the first view is set apart from the fit after a filter; no padding stays on the map after the fit. Callers: `services/MapViewClustered.ts`, `services/MapViewUnclustered.ts`, `services/MapTour.ts` (`fitToBounds`), `components/modules/locationsEmbed.tsx`, `components/modules/tourEmbed.tsx`.
- **Defaults (Q13–Q16, applied as recommended; the owner checks them in the trial):** the first view of `/karte` stays (configured centre, zoom 13); no zoom floor after a filter other than the map's minimum zoom 10; a fit comes no closer than zoom 14 (`MAX_BOUNDS_ZOOM`); no padding stays on the map.
- **Closes:** FE-906 (seven `[BUG]` tests in `test/browser/map/filters.spec.ts`, `gestures.spec.ts`, `test/browser/embed/embedded-map.spec.ts`, `embed-code.spec.ts`).
- **Keeps:** M5-1 and every test that starts from the first view.
- **Visual:** the filtered map, the tours and the embeds change; they go to the owner in WP7.
- **Built** together with WP2/WP4 before the owner's trial; committed as its own commit after the gate.
- **Undo:** `git revert`.

### WP5b FE-909: a cold-loaded filter link draws the filtered places (owner 2026-11-28, D14)
- **Kind:** implementing (a test-rig change first, then the fix)
- **Rig change:** the page-test worlds that replace the map's points (`spiderWorld` in `test/browser/map/helpers.ts`, the smoke scenario, any other found by grep) answer `locationIds` with their own points' ids, so a map that obeys the filter still draws them.
- **Fix:** `components/modules/locations.tsx` and/or `services/CultureMap.ts › setView`: the filtered ids are the last thing the map is asked to show, whatever the order of the page, the filter answer and the map's readiness (the `bugs-1` attempt: send the filtered ids again after each `setView`); "Reset all filters" keeps the map following the ids (`mapFollowsIds`).
- **Closes:** FE-909 (its `[BUG]` test in `test/map/filter-map-order.test.tsx` turns green and loses its prefix; the entry is deleted).
- **Keeps:** spiderfy SG-2, SG-3, SG-5 and the map-style smoke test (the reason the `bugs-1` fix was reverted).
- **Built** before the owner signs the package off in `npm run dev`; gated in WP7.
- **Undo:** `git revert`.

### WP6 Values from the API through safe sinks (second package, owner 2026-11-28)
- **Kind:** implementing (fix batch plus a rule, security)
- **Source:** `planning/backlog/api-values-safe.md` (its §2 work, §3 rule text, §4 answers Q1/Q2); the backlog file is deleted when the step is committed.
- **Starts:** after the map package (WP2, WP4, WP5) is built and the owner has tried it.
- **Changes:** `components/ui/SafeHtml.tsx` (new), `components/ui/MultiLangHtml.tsx` → `SafeHtmlMultiLang` (all call sites), `utils/sanitizeHtml.ts` (lists, headings, `tel:`), `components/ui/ListedEvent.tsx`, `components/modules/event.tsx`, `components/modules/page.tsx` (institution-type list escaped), `biome.json` (`noDangerouslySetInnerHtml` with one override for `SafeHtml.tsx`).
- **Closes:** FE-5501, FE-5502, FE-5503 (pattern `api-html-unsanitised`, SEC-5501…5503).
- **Tests:** the three `[BUG]` tests turn green and lose their prefix; unit tests of `sanitizeHtml` for the kept and removed tags and link schemes. Screenshots should not change: a changed shot means formatting was lost.
- **Rule:** `docs/rules/site.md` gets the text of the backlog's §3; the code rule goes into `docs/architecture.md`.
- **Agents:** one `worker`, one `reviewer`; its own targeted checks; it is gated in the final gate (WP7) and committed after it.
- **Undo:** `git revert`.

### WP7 Final gate
- `npm run verify:step`, `check-bugs --final`, `security-view --check`.
- A full `npm run test:visual` run, then the review page (`npm run visual:review`) for the owner, a slideshow of every changed shot of both packages.
- The owner approves the shots; the approved baselines go into the commits of the steps that changed them.

## 5. Harness changes and seams
None planned. If the colour test needs to read the paint through the map probe (`test/browser/fixtures/map.ts`, `cmMapProbe`), that is a seam: owner question.

## 6. Owner questions
See `work/cluster-zoom-questions.md`, Q1–Q10.
- All answered (Q1–Q12). Q12: a group closed after a leg click stays burgundy.

## 7. Orchestration
- **Order:** WP0 → WP1 → WP2 (commit) → WP3 → WP4 (commit), one after the other; they share files.
- **Agents:** a `worker` for WP1, WP2 and WP4; a `design-note` agent for WP3; one `reviewer` each for WP2 and WP4; a `runner` for the browser checks and visual runs.
- **Test rig:** every run with Playwright or a build takes `/tmp/cm-test-rig.lock` and `/tmp/fe-test-rig-pw.lock`. None runs while the cross-repo session holds the rig.

## 8. Definition of done
- [ ] WP2 and WP4 committed; FE-912 closed in WP2's message
- [ ] `npm run verify:step` RESULT OK, 0 regressions; bug report = baseline − FE-912
- [ ] `check-bugs --final`, `security-view --check`
- [ ] the map rule in `docs/rules/site.md`; every test change classified
- [ ] the owner approved the changed screenshots on the review page
- [ ] handover with the pages to look at: `/karte` and `/en/map` at zoom 18 (desktop and phone), an embed with groups, a location page and an event page opened from a leg, and the base map's sharpness at 18
