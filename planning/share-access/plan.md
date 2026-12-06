# Plan: round `share-access` (website)

Status: approved by the owner on 2026-12-06 (joint round; owner decisions recorded in the monorepo, `../cm-monorepo/planning/share-access/decisions.md` D1, P1–P4)
Kind: fix (contract change), joint with the monorepo round `share-access`
Branch: `feat/share-access` (cut at the `staging` commit)
Runbook: `docs/runbook.md`

## 1. Goal, non-goals, contract
- **Goal:** the website's preview no longer depends on a secret that the admin app's bundle carries. `/api/preview` takes a sealed ticket posted by the admin app, opens it with the server-only `PREVIEW_KEY`, and turns preview mode on. The world is re-recorded from the monorepo branch's committed API.
- **Non-goals:** any change to which reads carry the preview token (`docs/rules/contract.md`, "The preview token goes only with preview reads" stays); share mode itself lives in the admin app.
- **Contract change (owner, P2, P4):** `/api/preview` accepts `POST` only, form field `ticket` (urlencoded); GET is gone, `PREVIEW_SECRET` is gone, with no transition period. The ticket format is the monorepo's decision D3: `v1.` + base64url(`iv` 12 bytes ‖ ciphertext ‖ `tag` 16 bytes), AES-256-GCM, associated data `cm-preview-ticket:v1`, JSON `{ token, path, exp }`, `PREVIEW_KEY` = 64 hex characters.

## 2. Steps

### WP0 Round set-up
- `CURRENT_ROUND = "share-access"`, scopes `share-access-wp0..wp2` with the next free blocks (92..94), and the matching repo checks. No baseline run: the owner states the repo is green at the `staging` commit (monorepo D2).

### WP1 Sealed preview route
- **Changes:** `pages/api/preview.ts`: `POST` only (others 405 with `Allow: POST`); reads `ticket` from the body; a wrong, tampered, foreign-version, expired or unreadable ticket answers 401 and sets nothing; `PREVIEW_KEY` missing or malformed answers 401 and logs once (the site keeps serving); valid: `setPreviewData({ accessToken: token }, { maxAge: 900 })` and **303** to `path` when it passes the existing site-path check, else to `/`. New `utils/previewTicket.ts` (`openPreviewTicket(ticket, key, now)`, `node:crypto`). `PREVIEW_SECRET` leaves `.env.example`, `README.md`, `playwright.config.ts`, `test/e2e/env.ts`; `PREVIEW_KEY` added there (test value shared with the monorepo's test env, written in both repos).
- **Tests:** `test/server-routes/preview.test.ts` and `preview-secret.test.ts` become ticket tests (tickets sealed in the test with the test key); `test/browser/content/preview.spec.ts`, `next-config.spec.ts` (bare GET now 405), both `preview-clock.spec.ts` post a ticket; e2e `r9-preview.source.spec.ts` gets a ticket from the API's `previewTicket` and posts it from a page of another origin (form submit, 303, preview cookies on the follow-up GET).
- **Rules:** `docs/rules/contract.md` ("Preview mode needs a sealed ticket"), `docs/architecture.md` preview flow.
- **Gate:** `npm run verify:step`; e2e R9 against the monorepo branch's API (`--allow-commit <monorepo HEAD>`).

### WP2 World and documents
- After the monorepo's API steps are committed: `node scripts/test/record-world.mjs --monorepo ../cm-monorepo --allow-commit <monorepo HEAD>`, diff reviewed like a snapshot, `check-fixtures --strict`; then the monorepo re-records `documents.json` from this repo's committed HEAD. Full `verify:step` and `test:e2e` against the monorepo branch.

## 3. Order
WP0 → WP1 (after the monorepo's WP1, which provides `previewTicket`) → WP2 at the end of the monorepo round. Deploy together with the API and the admin app.
