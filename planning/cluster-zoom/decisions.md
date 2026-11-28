# Decisions: round `cluster-zoom`

The owner's answers are in `work/cluster-zoom-questions.md` (Q1–Q12, 2026-11-28). The plan was approved by the owner on 2026-11-28.

### D1 Own round on its own branch
- **What:** `cluster-zoom` is a round of its own, on `fix/cluster-zoom` from `staging`, after the owner has merged `chore/upgrade` into `staging`.
- **Alternatives:** close `event-place` first; branch from `chore/upgrade`.
- **Why:** two rounds never share a branch; the round builds on the code of `chore/upgrade`.
- **Who:** owner (Q1, Q8). **Kind:** round. **Undo:** none needed.

### D2 The map stops at zoom 18, without a bounce; groups end there
- **What:** zoom 18 is the map's hard limit (`maxZoom`), and the groups end at the same zoom (`clusterMaxZoom`). The map no longer zooms back after a move. With the 35 px grouping radius, places up to about 6 m apart share a group at 18.
- **Alternatives:** 19 or 20 (about 3 m and 1.6 m); a grouping by distance in metres before the map (about 20 m).
- **Why:** at rest the map showed zoom 18's groups anyway (the zoom-back went to 18.9), while overzooming split them for a moment. 18 keeps one grouping for what the visitor sees, at enough detail.
- **Who:** owner (Q2, chat). **Kind:** rule. **Undo:** set `maxZoom` back and restore the zoom-back.

### D3 Clicks on a group
- **What:** below 18, a click on a group that splits further zooms to the level where it splits. A click on a group that never splits (its expansion zoom lies above 18) opens its spiderfy at the current zoom, without zooming. At 18, a click on an open group does nothing; a click on a closed group opens it.
- **Alternatives:** zoom to 18 first for a group that never splits.
- **Why:** zooming in when nothing would split is no help ("zooming it in to 18 would be weird").
- **Who:** owner (chat, Q11). **Kind:** rule. **Undo:** restore the click branches.

### D4 At 18 every group opens by itself
- **What:** once the map rests at 18, every group on screen opens its spiderfy, again after a pan. A filter, a language switch or new map data closes them and opens them for the new groups.
- **Alternatives:** a click opens one group at a time.
- **Why:** at the deepest zoom a group can only be opened, so the map shows it opened.
- **Who:** owner (Q3); the filter/language/data rule is a default by analogy. **Kind:** rule. **Undo:** open by click again.

### D5 Closing on zoom
- **What:** the spiderfies opened at 18 close as soon as the zoom is below 18. A spiderfy opened by a click below 18 closes on the next zoom change.
- **Alternatives:** today's margin of half a zoom level.
- **Why:** below 18 the map draws the next level's larger groups; legs of zoom 18 would not match them.
- **Who:** owner (Q4, Q9). **Kind:** rule. **Undo:** restore the margin.

### D6 The colour of an open group
- **What:** the bubble of an open (spiderfied) group is #333, the site's text colour; every other bubble stays burgundy (`colorDark`), including a group at 18 that is closed after a leg click. The number stays white.
- **Alternatives:** `gray.700`, `gray.600`; #333 for every group at 18.
- **Why:** gray shows the group is in another mode; a closed group can be opened by a click, as a burgundy group can.
- **Who:** owner (Q5, Q12). **Kind:** rule. **Undo:** one colour again.

### D7 A leg click
- **What:** a click on a spider leg closes its group and opens the page, with no move to the group's point. The page sets its highlight at the place's own point (a location's point; an event's own place, else its venue) and centres the map there. The group stays closed until the visitor moves the map (a move by the page does not count) or clicks it. The event pin and highlight clicks keep their own point.
- **Alternatives:** every leg carries its own point and moves the map at the click.
- **Why:** the highlight is the existing mechanism for "the map shows the open place"; an event leg moved the map twice.
- **Who:** owner (Q7, Q10). **Kind:** rule. **Undo:** pass the point at the leg click again.

### D8 The same on every map with groups
- **What:** D2–D7 hold on `/karte`, `/en/map` and the embeds with groups. The embed with `cluster=0` shows no groups; tour maps have their own pins and only get the zoom limit.
- **Who:** owner (Q6). **Kind:** rule. **Undo:** none.

### D9 FE-912's test is rewritten
- **What:** the test of FE-912 asserts the new rule (D3): a click below 18 on the group that holds the three places within metres opens their legs: at once when the group never splits, else after the ease to the zoom where it splits, with the legs open by themselves at 18. Its title loses `[BUG] FE-912`; the entry is deleted.
- **Why:** the old expectation (open on a click at 18 after an ease) no longer describes the map (D2–D4).
- **Who:** owner (plan approval). **Kind:** round. **Undo:** none.

### D10 Build, review and the owner's trial before the tests
- **What:** a worker builds D2–D8 (and FE-906, D12) in one go on `fix/cluster-zoom`, one reviewer reads the diff, and the owner tries it with `npm run dev` before the final gate. The tests (WP1 and the test changes of WP2/WP4) are written after the owner's feedback; each new test is proven red on `staging` in a gate worktree. The design note (WP3) is replaced by a code map in the worker's brief. Commits come only after the tests and the gate.
- **Alternatives:** the runbook's order, tests first and red on today's code before the change.
- **Why:** most open points are about feel (several spiderfies, overlapping legs, the colour, the base map at 18); the test rig is busy, so building can start before the baseline.
- **Who:** owner, 2026-11-28. **Kind:** round. **Undo:** none.

### D11 Second package: values from the API through safe sinks
- **What:** the round also carries `planning/backlog/api-values-safe.md` (WP6), after the map package; it closes FE-5501, FE-5502, FE-5503 and changes the rule in `docs/rules/site.md` as that file's §3 says.
- **Who:** owner, 2026-11-28. **Kind:** round (the rule change is the backlog file's, approved there). **Undo:** `git revert` of WP6.

### D12 FE-906 is fixed in this round
- **What:** WP5 fixes FE-906 with the defaults Q13–Q16 (first view unchanged, no zoom floor after a filter beyond 10, closest fit 14, no padding left on the map). The owner reviews it together with the map package in `npm run dev`.
- **Alternatives:** leave it for a later round.
- **Why:** same file and tests as the map package; the screenshots are checked once for both.
- **Who:** owner, 2026-11-28. **Kind:** rule (the view after a filter). **Undo:** `git revert` of WP5.

- **Note (2026-11-28, after the late review):** the first view keeps the configured centre and zoom 13, but from 992 px to 1919 px it now sits further right, in the part of the screen the drawer leaves free (it took its offset from the old fit padding of 160/400 px, which put the centre under the drawer at 992–1199 px). The approved `karte` and `map-en` baselines show the new place.

### D13 One final gate and one screenshot review
- **What:** WP7 runs the full gate, a full `test:visual` run and one review page with every changed shot of WP2–WP6.
- **Who:** owner, 2026-11-28. **Kind:** round.

### D14 FE-909 is fixed in this round
- **What:** step WP5b fixes FE-909 (a cold load of a filtered address draws every location). First the page-test worlds that replace the map's points (`spiderWorld`, the smoke scenario, any other) answer `locationIds` with their own points (a test-rig change), then the map gets the filtered ids again after each `setView` (the fix of round `bugs-1`), keeping the map following the ids after "Reset all filters".
- **Alternatives:** leave it open; the FE-906 fit then fits every location on a cold-loaded filter link.
- **Why:** found in the owner's trial (point 15); the FE-906 fit makes it obvious on every shared filter link.
- **Who:** owner (Q18), 2026-11-28. **Kind:** round. **Undo:** `git revert` of WP5b.

### D15 One commit for the map package
- **What:** WP2, WP4, WP5 and WP5b go into one commit (closing FE-912, FE-906 and FE-909 in its message); WP6 has its own commit.
- **Alternatives:** one commit per step from hand-made partial patches.
- **Why:** the steps were built in one go (D10) and share `services/CultureMap.ts` and `services/MapViewClustered.ts`; commits go by explicit path.
- **Who:** owner (Q17), 2026-11-28. **Kind:** round. **Undo:** `git revert` of the one commit.

### D16 The view after a reset of the filter
- **What:** a click on "Filter zurücksetzen" brings back every place and leaves the view where it is; the map does not fit and does not go back to the first view. The rule "The view after a filter" in `docs/rules/site.md` says so.
- **Alternatives:** back to the first view (configured centre, zoom 13).
- **Why:** the visitor keeps the place they were looking at; nothing moves under them.
- **Who:** owner (Q19), 2026-11-28. **Kind:** rule. **Undo:** edit the rule and `components/modules/locations.tsx`.

### D17 Relative links in API rich text stay links (interpretation of the WP6 rule)
- **What:** the sanitiser keeps links to the site's own pages (a path starting with `/`, not `//`) besides http, https, mailto and tel; the rule text says "links only to the site's own pages and for http, https, mailto and tel".
- **Also:** absolute http and https links get `target="_blank"` with `rel="noopener noreferrer nofollow"` (the browser opens the new tab; a link to the site's own host is still routed inside the site by the click handling); mailto and tel links get no target, as before. Headings `h2`–`h6` are kept; an editor's `h1` is unwrapped to its text, as the page has its own `h1`.
- **Why:** the backlog rule means to block other schemes; dropping site paths would break the internal links editors write today (the router handled them before).
- **Who:** orchestrator, 2026-11-28, reported to the owner. **Kind:** rule (interpretation). **Undo:** edit the rule and `utils/sanitizeHtml.ts`.

### D18 Block quotes stay in rich text from the API
- **What:** the cleaner keeps `blockquote` (without attributes); the rule "Values from the API are drawn safely" names block quotes among what stays.
- **Alternatives:** drop them (quotes lose their look).
- **Why:** editors use them on location and content pages; a block quote carries no attributes and is as safe as a paragraph.
- **Who:** owner (Q20), 2026-11-28. **Kind:** rule. **Undo:** edit the rule and `utils/sanitizeHtml.ts`.
