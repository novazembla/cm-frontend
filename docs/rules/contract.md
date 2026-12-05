# Contract with the API

**The API is a separate product**
The API, the admin app and the database live in the monorepo (`../cm-monorepo`). This repo never changes them. The API's own rules (visibility, tokens, CORS, error codes) are in the monorepo's `docs/rules/`; this repo relies on them and does not restate them.

**The GraphQL documents are part of the API's contract**
The monorepo records every GraphQL document of this repo in a committed fixture and checks it with a contract test. A new, changed or removed query or mutation here is therefore a contract change. It is planned with the monorepo (its `planning/backlog/planned-contract-changes.md`), the fixture there is re-recorded in the same step, and both are deployed together. Check from the monorepo: `node scripts/test/record-frontend-documents.mjs --check` (read-only on this repo).

**The preview token goes only with preview reads**
The website sends the preview token (`authorization: Bearer …`) only with queries whose root fields are `event`, `frontendSettings`, `homepage`, `location`, `page` or `tour`. The monorepo's contract test checks this. A preview token the API does not accept (expired, revoked, wrongly signed or unreadable) makes the read run as an anonymous caller: a published page is served and a draft answers not found (the monorepo's rule, owner decision 2026-11-29). Should the API still refuse a token on a preview read (an `UNAUTHENTICATED` error and no data), the page answers 500 for as long as the preview data lives.

**A suggestion image carries a claim key**
The answer of `POST /suggestionImage` holds the image `id` and a `claimKey`. The suggestion forms keep the key of the latest upload and send the image as `heroImage: { connect: { id, claimKey }, update: { … } }` in `eventSuggestion` and `suggestion`; the API refuses an image without the matching key. The GraphQL documents do not change (`heroImage` is part of `$data`). The website and the API are deployed together for this.

**Preview mode needs the shared secret**
`/api/preview` turns on preview mode only with the right `PREVIEW_SECRET`, a slug and a token. The secret is shared with the admin app and must be the same on both sides. A wrong secret answers 401 and sets nothing. Preview data lives in Next.js's preview cookies and expires after 15 minutes.

**Event place fields**
The event page and the event list read `fullAddress` (an object, `{}` when empty); the event page also reads `hasOwnPlace`, `directions`, `lat` and `lng`, and the venue page reads `hasOwnPlace` of the venue's events. The homepage reads `hasOwnPlace`, `lat` and `lng` of the event entries in `homepage.highlights` (a JSON value), with the same rule: used only when `hasOwnPlace` is true, 0 is not a point; entries without these fields are read as events without an own place. The website uses `lat`, `lng` and `directions` only when `hasOwnPlace` is true: with the flag off they may still be stored, and 0 is not a point. `address` stays and is read as before.

**The map feed `/geojson` holds locations and events with an own place**
Each feature has `properties.id` (`loc-<id>` for a location, `evt-<id>` for an event), `title` and `slug` (both per language), `color` and `primaryTermId`. An event feature also has `type: "event"` and `firstEventDate` and `lastEventDate` (ISO times, or null). The feed sends `type` on every feature; the website reads a feature without one as a location. The website opens a location at `/ort/<slug>` and an event at `/veranstaltung/<slug>` (English: `/location/<slug>`, `/event/<slug>`). For a filtered map the website asks the feed again for the event pins only, with `s` (the text, only when longer than two characters), `terms` (the term ids, comma separated) and `and=1`, and takes the ids that start with `evt-`. It sends the text and the terms in separate requests when it wants both to match and combines the answers itself, because the feed combines them with "or" unless `and=1` is sent.
