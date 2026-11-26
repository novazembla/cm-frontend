# Contract with the API

**The API is a separate product**
The API, the admin app and the database live in the monorepo (`../cm-monorepo`). This repo never changes them. The API's own rules (visibility, tokens, CORS, error codes) are in the monorepo's `docs/rules/`; this repo relies on them and does not restate them.

**The GraphQL documents are part of the API's contract**
The monorepo records every GraphQL document of this repo in a committed fixture and checks it with a contract test. A new, changed or removed query or mutation here is therefore a contract change. It is planned with the monorepo (its `planning/backlog/planned-contract-changes.md`), the fixture there is re-recorded in the same step, and both are deployed together. Check from the monorepo: `node scripts/test/record-frontend-documents.mjs --check` (read-only on this repo).

**The preview token goes only with preview reads**
The website sends the preview token (`authorization: Bearer …`) only with queries whose root fields are `event`, `frontendSettings`, `homepage`, `location`, `page` or `tour`. The monorepo's contract test checks this.

**Preview mode needs the shared secret**
`/api/preview` turns on preview mode only with the right `PREVIEW_SECRET`, a slug and a token. The secret is shared with the admin app and must be the same on both sides. A wrong secret answers 401 and sets nothing. Preview data lives in Next.js's preview cookies and expires after 15 minutes.
