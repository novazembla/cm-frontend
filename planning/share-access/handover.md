# Handover: round `share-access` (website)

Range: `5e075af` to the closing commit (code ends at `e71ca71`), branch `feat/share-access` (cut at the `staging` commit).
Kind: upgrade (contract change), joint with the monorepo round `share-access` (`../cm-monorepo`, its handover `planning/share-access/handover.md` holds the full picture: decisions, the API and admin side, the owner's open points). Plan: `planning/share-access/plan.md`.
This file is self-contained: it cites nothing in `work/`.

## 1. Result in one table
No baseline was run (monorepo D2: the owner stated both repos green at the `staging` commit).

| | Baseline | Now (`e71ca71`) |
|---|---|---|
| `verify:step` | not run | RESULT OK, 2566 passed (Vitest 1929, Playwright 559, dev Playwright 78), 0 failed |
| `test:e2e` against the monorepo branch | not run | RESULT OK, 23 passed, against monorepo `c2736c94` |
| `[BUG]` tests | 0 | 0 |
| `check-fixtures --strict` | – | RESULT OK (15 documents) |
| Regressions | – | 0 |

## 2. Security
### Closed
- The preview no longer depends on a secret carried in the admin app's bundle. `/api/preview` takes only a sealed ticket by POST (AES-256-GCM, 120 s, opened with the server-only `PREVIEW_KEY`); the GET route with `secret` is gone (owner P2, P4).
### Open
- Cross-site posting: any site can auto-post a ticket minted with the poster's own contributor account; visitors then see that contributor's drafts in preview mode. Not a regression. An `Origin` check against the admin origin would block it; owner decision (monorepo handover Q5, monorepo `planning/backlog/leads.md`).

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

## 7. Dependency versions
No change (`node:crypto` only).

## 8. Rule decisions and contract
- `docs/rules/contract.md`: preview mode needs a sealed ticket posted to `/api/preview` (POST only, 405 otherwise; 401 for any invalid ticket; 303 to the ticket's path when it is a site path, else `/`; ASCII-printable paths only). `docs/architecture.md`: the preview flow.

## 9. Review list of test changes (runbook §10)
- harness, support or config: `playwright.config.ts`, `test/e2e/env.ts`, `test/e2e/playwright.config.ts` (`PREVIEW_KEY` test value, shared with the monorepo); new `test/support/previewTicket.ts`; `scripts/test/bug-scopes.mjs` (round scopes); `test/fixtures/world/recorded/_meta.json` (commit pin).
- owner-decided behaviour changes (P2, P4): `test/server-routes/preview-secret.test.ts` replaced by `preview-key.test.ts`; `test/server-routes/preview.test.ts`, `test/browser/content/preview.spec.ts`, `test/browser/content/next-config.spec.ts` (a bare GET is now 405), `test/browser/embed/preview-clock.spec.ts`, `test/browser/smoke/preview-clock.spec.ts` post a ticket; e2e `test/e2e/r9-preview.source.spec.ts` gets a ticket from the API's `previewTicket` and posts it from a page of another origin.

## 10. Deploy notes for the owner
- `PREVIEW_KEY` (64 hex characters) in the website's environment, **the same value as the API's**; remove `PREVIEW_SECRET`. Your own local `.env` needs it too.
- Deploy together with the API and the admin app (the monorepo's `planning/backlog/todo-on-deploy.md`).

## 11. Flakes and noise
- `verify:step` logs `[next-prod] TypeError: fetch failed` lines; every test passed.

## 12. Open points for the owner
- Q5 of the monorepo handover (the `Origin` check on `/api/preview`). The rest of the open points concern the API and the admin app.

## 13. Leads for the next round
- The `Origin` check above.

## 14. Not verified for this handover
- No manual preview through a deployed admin app and website.
