# Constitution

This file holds the current rules that the CultureMap website obeys. Each rule states what holds today, not how it came about. Changing a rule is an owner decision. Make the change by editing the rule here, in the same commit as the code change. The file holds no history: git and the round tags have it.

Rules that are decided but not yet met by the code are not listed here. Each one lives in its open bug entry in `docs/known-bugs/`, under **What it should do**.

`Pinned by:` names a test as `<file> › <full test title>`, where the full title is the describe titles and the test title joined by spaces. A rule without a `Pinned by:` line has no test yet; the test setup is new (`docs/testing/README.md`).

## Contract with the API

**The API is a separate product**
The API, the admin app and the database live in the monorepo (`../cm-monorepo`). This repo never changes them. The API's own rules (visibility, tokens, CORS, error codes) are in the monorepo's `docs/constitution.md`; this repo relies on them and does not restate them.

**The GraphQL documents are part of the API's contract**
The monorepo records every GraphQL document of this repo in a committed fixture and checks it with a contract test. A new, changed or removed query or mutation here is therefore a contract change. It is planned with the monorepo (its `planning/backlog/planned-contract-changes.md`), the fixture there is re-recorded in the same step, and both are deployed together. Check from the monorepo: `node scripts/test/record-frontend-documents.mjs --check` (read-only on this repo).

**The preview token goes only with preview reads**
The website sends the preview token (`authorization: Bearer …`) only with queries whose root fields are `event`, `frontendSettings`, `homepage`, `location`, `page` or `tour`.
Pinned by (in the monorepo): `packages/api/test/contract/frontend-documents.test.ts › contract: documents of the public frontend (C8) C8 the frontend sends the preview token only with queries whose root fields are event, frontendSettings, homepage, location, page, tour`

**Preview mode needs the shared secret**
`/api/preview` turns on preview mode only with the right `PREVIEW_SECRET`, a slug and a token. The secret is shared with the admin app and must be the same on both sides. A wrong secret answers 401 and sets nothing. Preview data lives in Next.js's preview cookies and expires after 15 minutes.
Pinned by: `test/server-routes/preview.test.ts › preview route (pages/api/preview) refuses a wrong secret with 401 and sets no preview data`

## Pages and data

**Every page carries the settings**
Every page loads `frontendSettings` in its data function and passes it as a page prop. The app shell needs it to mount.
Pinned by (the shell mounts with the settings): `test/smoke/app-mounts.test.tsx › app shell mounts a page in German, the default language`

**Static pages with revalidation**
Pages are built statically and revalidated in the background (`revalidate`); detail and filter pages use `fallback`. A build reads from the API configured in the environment.

## Languages

**Two languages, German first**
The site supports German and English only. German is the default and has no URL prefix; English pages are under `/en`. Every text key exists in both `public/locales/de/common.json` and `public/locales/en/common.json` (`npm run i18n:status`).
Pinned by (a page renders in either language): `test/smoke/app-mounts.test.tsx › app shell mounts a page in English`

**Route twins**
A page with a German and an English route name has one route file per name, and both render the same module. A navigation entry without a path for a language is hidden in that language.

## Accessibility and privacy

**The map is not the only way in**
The map canvas is hidden from screen readers (`aria-hidden`). Every map point is reachable by keyboard and screen reader through the lists.

**Tracking needs consent**
The analytics script (umami) is loaded only after the visitor has allowed tracking; the choice is stored in the cookie `cm-allow-tracking`.

## Suggestion forms

**Admission costs are required**
The event suggestion form requires the admission costs as free text (so ranges fit) unless the event is marked free, although the API accepts events without them.

**Slugs transliterate German letters**
Slugs built from suggestions replace `ä ö ü ß` with `ae oe ue ss` and strip other accents (`utils/slugify.ts`).

## Code and dependency rules

**No planning IDs in production code**
Production code (everything outside `test/`, `scripts/` and `docs/`) names no bug, plan, step or decision IDs. Comments explain the reason in plain words. In tests, bug IDs appear only in `[BUG]` titles.

**Lint**
ESLint runs through `next lint` with `next/core-web-vitals`. It covers the Next.js folders (`pages/`, `components/` and the other default folders), not `test/` or `scripts/`.

## Testing conventions

**Selector strategy**
Tests find elements by role and accessible name first, then by label, then by visible text with the language pinned, then by an existing stable `id` or `name`. `data-testid` is a rare last resort.

**Tests stay on this machine**
Tests never reach production or any host other than this machine, and never contact the live or a development API. What each layer may reach:
- **jsdom unit and component tests:** nothing. The test setup replaces `fetch` with one that fails the test; data comes from fixtures in `test/fixtures/`.
- **Browser page tests (Playwright):** only `127.0.0.1`: the Next.js dev server and the mock API that the run starts, and the local map container (`cm-map`). The run sets every setting the app reads; values in `.env*` files never take effect.
- **End-to-end tests:** in addition, an API on `127.0.0.1`, either started from the `cm-monorepo` working tree with a throwaway database or an already running local install.

A network guard in the browser and in the test server process aborts every other request and fails the test. Tests never read `../cm-monorepo`; only the e2e runner starts the API from it.
