# Handover: round `share-access` (website)

Range: `5e075af` to the closing commit (code ends at `474ea09`), branch `feat/share-access` (cut at the `staging` commit).
Kind: upgrade (contract change), joint with the monorepo round `share-access` (`../cm-monorepo`, its handover `planning/share-access/handover.md` holds the full picture: decisions, the API and admin side, the owner's open points). Plan: `planning/share-access/plan.md`.
This file is self-contained: it cites nothing in `work/`.

## 1. Result in one table
No baseline was run (monorepo D2: the owner stated both repos green at the `staging` commit).

| | Baseline | Now (`474ea09`) |
|---|---|---|
| `verify:step` | not run | RESULT OK, 2595 passed (Vitest 1956, Playwright 561, dev Playwright 78), 0 failed |
| `test:e2e` against the monorepo branch | not run | RESULT OK, 24 passed, against monorepo `431bab2a` (the round's last monorepo commit with code or baselines) |
| `test:visual` | not run | 131 passed (129 parallel, 2 serial) on `6185468`, nothing moved |
| `[BUG]` tests | 0 | 0 |
| `check-fixtures --strict` | – | RESULT OK (15 documents) |
| Regressions | – | 0 |

## 2. Security
### Closed
- The preview no longer depends on a secret carried in the admin app's bundle. `/api/preview` takes only a sealed ticket by POST (AES-256-GCM, 120 s, opened with the server-only `PREVIEW_KEY`); the GET route with `secret` is gone (owner P2, P4).
- Cross-site posting (owner, monorepo decision D12): `/api/preview` answers 403 unless the request's `Origin` equals `PREVIEW_ORIGIN`, the admin app's origin (normalised like a browser's `Origin`); a missing or malformed setting refuses every preview and is logged once without its value. Order 405, 403, 401, 303. One reviewer signed off; its points were fixed in the step.
### Open
None.

## 3. Closed IDs and patterns
None.

## 4. Bugs found and fixed in steps
None.

## 5. New IDs
None.

## 6. Commits
| Step | Commit | Content |
|---|---|---|
| plan | `5e075af` | plan of the joint round |
| WP0 | `9a318d9` | round set-up |
| WP1 | `df01681` | `/api/preview` by POST with a sealed ticket (303), `PREVIEW_SECRET` removed, `PREVIEW_KEY` opens the ticket |
| WP2 | `e71ca71` | world re-recorded from monorepo `2354355` (only the commit pin changed; no public answer changed) |
| WP6 | `a2f922b` | `/api/preview` accepts a post only from `PREVIEW_ORIGIN` (403 otherwise) |
| WP7 | `474ea09` | world re-recorded from monorepo `891810b6` (dev seed with edit-link records, which are for review: only the commit pin changed) |
| owner | `fea2155`, `6185468` | `.env.example` (owner's own changes; `PREVIEW_ORIGIN` example is the admin origin) |
| close | `e66183d`, (this commit) | handover |

## 7. Dependency versions
No change (`node:crypto` only).

## 8. Rule decisions and contract
- `docs/rules/contract.md`: preview mode needs a sealed ticket posted to `/api/preview` (POST only, 405 otherwise; 401 for any invalid ticket; 303 to the ticket's path when it is a site path, else `/`; ASCII-printable paths only); 403 unless `Origin` is the admin app's origin (`PREVIEW_ORIGIN`), checked before the ticket. `docs/architecture.md`: the preview flow.

## 9. Review list of test changes (runbook §10)
- harness, support or config: `playwright.config.ts`, `test/e2e/env.ts`, `test/e2e/playwright.config.ts` (`PREVIEW_KEY` test value, shared with the monorepo); new `test/support/previewTicket.ts`; `scripts/test/bug-scopes.mjs` (round scopes); `test/fixtures/world/recorded/_meta.json` (commit pin).
- owner-decided behaviour changes (P2, P4): `test/server-routes/preview-secret.test.ts` replaced by `preview-key.test.ts`; `test/server-routes/preview.test.ts`, `test/browser/content/preview.spec.ts`, `test/browser/content/next-config.spec.ts` (a bare GET is now 405), `test/browser/embed/preview-clock.spec.ts`, `test/browser/smoke/preview-clock.spec.ts` post a ticket; e2e `test/e2e/r9-preview.source.spec.ts` gets a ticket from the API's `previewTicket` and posts it from a page on the admin origin.
- origin check (owner, D12): `preview.test.ts`, `preview-key.test.ts`, the three preview browser specs and R9 post with the admin origin; new 403 cases (foreign, missing, `null` origin; bad settings), R9-3 posts a good ticket from another origin and is refused. Harness: `PREVIEW_ORIGIN` in `playwright.config.ts`, `test/e2e/playwright.config.ts`, `test/e2e/env.ts` (`ADMIN_ORIGIN`), `scripts/test/run-build.mjs`; `TEST_PREVIEW_ORIGIN` in `test/support/previewTicket.ts`.

## 10. Deploy notes for the owner
- `PREVIEW_KEY` (64 hex characters) in the website's environment, **the same value as the API's**; remove `PREVIEW_SECRET`. Your own local `.env` needs it too.
- `PREVIEW_ORIGIN`: the admin app's public origin (`https://` plus host, no path; the origin of the API's `BASE_URL_BACKEND`). Without it every preview answers 403. Locally: the admin's dev origin. The admin host must not send `Referrer-Policy: no-referrer` or `same-origin`.
- Deploy together with the API and the admin app (the monorepo's `planning/backlog/todo-on-deploy.md`).

After the first handover the monorepo round added admin-only steps (WP8–WP10 and two fixes: the edit-link dialog, preview with unsaved changes, confirm dialogs, the homepage highlights editor). None changes the API's public answers; the website's e2e and visual runs above were repeated against them.

## 11. Flakes and noise
- `verify:step` logs `[next-prod] TypeError: fetch failed` lines; every test passed.

## 12. Open points for the owner
None. Q5 answered and done; Q4 (admin screenshots) approved by the owner.

## 13. Leads for the next round
None.

## 14. Not verified for this handover
- No manual preview through a deployed admin app and website.
- `verify:step` last ran on `474ea09`; the later commits change only `.env.example` and this file.
