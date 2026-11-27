# Decisions: round `deps-2`

### D1 Spiderfy: fix now (round; owner 2026-11-27)
- Owner rejected the spiderfy baselines: circle not centred and 2 legs for a bubble of 3; spiral overlaps itself and the bubble, should be wider, the group stays visible. "Record and fix now." The no-canvas spiderfy shots are dropped.

### D2 Email check: the admin app's rule (round; owner "match the API's rule", 2026-11-27)
- The API stores suggestion emails unchecked; the admin app checks the same `contactInfo` fields with yup 1.7 `string().email()`. The forms use yup 1's own `.email()`: `.a@b.de`, `a.@b.de`, `a..b@b.de`, `a@b` become accepted, `ä@b.de` refused.

### D3 react-icons 5.7.0 (round; owner 2026-11-27)
- The redrawn X icon was approved on all 12 shots.

### D4 Baselines once (round; owner 2026-11-27, agreed with frontend-60)
- maplibre 6 page shots approved (11); one `--update-snapshots` per spec at the end of the round covers maplibre 6, react-icons, frontend-60's icon sizes and the spiderfy, after one combined review.

### D5 Cluster source maxzoom (round; owner 2026-11-27)
- `maxzoom` = max zoom + 1, `clusterMaxZoom` unchanged: done in `128a9ae`.

### D6 Share on Bluesky instead of X (round; owner 2026-11-27)
- The share button shares on Bluesky (`https://bsky.app/intent/compose?text=…`, the link in the text), with Remix Icon's `RiBlueskyLine`; no handle for now (`twitterHandle` goes).

### D7 Profile links stay on Twitter for now (round; owner 2026-11-27)
- Only the share button moves to Bluesky in this round. A Bluesky profile field in the suggestion forms (and its display) is a lead in `planning/backlog/leads.md`, planned with the monorepo.

### D8 Image credits read "© Name" (round; owner 2026-11-27)
- The credit line under a hero image reads "© <credit>" in both languages (no "Foto:"/"Photo:", no colon). The API's seed and test data carry the credit without a prefix (monorepo staging); the recorded fixtures follow it.
