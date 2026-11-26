# Follow-ups from the test rig

Open points the owner kept when the round closed. The round's full record: `git show round/test-rig:planning/test-rig/handover.md`.

## Owner decisions
- **Tour map layer.** Should a tour map (tour page and embedded tour) show the layer of all places under its stops? Today it depends on which answer arrives first. Recommendation: no, only stops and path. The tests force "map data after the page"; X4-1 checks that both pages agree.
- **FE-402 severity.** A page without `frontendSettings` crashes the whole app, and a GraphQL error on several pages leads there (pattern `settings-error-ignored`). Recommendation: raise from low to medium.

## Bugs to record (bug policy: a `[BUG]` test and an entry)
- **Zero count on the location list:** "0 Ort gefunden" has the same singular as FE-1002 on the event list (pattern `count-zero-singular` names `components/modules/locations.tsx`). A separate entry with its own test.
- **Event links without a scheme check (lead):** the event page puts event links into `href` unchecked, so a `javascript:` link could get through. FE-709 asks for http and https only on the location page. Check, then record with a security bullet if it holds.
- **Other `debounce` calls in component bodies (lead):** `MainContent`, `LayoutLight`, `LayoutFull`, `TrimmedTextWithBottomEdge`, `modules/tour.tsx`, `pages/index.tsx`; check them for `debounce-recreated-per-call`.
- **FE-906 elsewhere (lead):** the tour page and the home page highlight were not checked for the missing fit.
- **Quick search items with shared ids across modules (lead):** with the same `__typename` the Apollo cache may merge them.

## Test rig
- The API that `test:e2e` starts runs outside the network guards. Does the "suggest location" journey make it geocode or send mail?
- `run-e2e.mjs` has no signal handler; the staging commit check reads the local branch and ignores a dirty tree.
- The server network guard accepts `localhost` and `::1` besides `127.0.0.1`.
- Full-content screenshots of the desktop event lists stop at the height cap.
- The pinned server clock is proven on the production test server, not under `next dev`.
- `test/browser/shell/backend-errors.spec.ts` uses `S11-n` for backend errors although row S11 of the screens list is the loading bar.
