# Decisions: round `joint-1`

Taken from the owner conversation of 2026-11-27 (questions and answers: `work/joint-1-questions.md`). Only the orchestrator or the owner edits this file.

### D1 Bluesky where Twitter was
- **Kind:** rule (site: what a venue page links to; contract: the `socialMedia` key)
- **What:** the venue suggestion form asks for a Bluesky link instead of a Twitter link and sends it as `socialMedia.bluesky`; the venue page shows a Bluesky link and no Twitter link. The admin app, the location import and export and the seeds change the same way (monorepo round `joint-1`).
- **Alternatives:** keep both.
- **Who:** the owner, 2026-11-27 (Q1).
- **Undo:** revert WP2 here and WP2 in the monorepo.

### D2 Stored Twitter values
- **Kind:** round
- **What:** stored `socialMedia.twitter` values stay in the data and are neither shown nor edited; no migration.
- **Alternatives:** delete them; keep showing them read-only.
- **Who:** the owner, 2026-11-27 (Q2).

### D3 Import/export column and the Bluesky URL rule (monorepo)
- **Kind:** round
- **What:** the location import/export column "Twitter" becomes "Bluesky" at the same position; an old file's "Twitter" column is ignored on import. Any URL is a valid Bluesky link, like the other social fields.
- **Who:** the owner, 2026-11-27 (Q3, Q4).

### D4 The venue's accessibility terms on the event page
- **Kind:** rule (site: what the event page shows)
- **What:** an event without terms of the accessibility taxonomy shows the union of its venues' accessibility terms on the event page (icons, de-duplicated). Terms only, not the venue's accessibility text. The list, map and embed filters stay on the event's own terms. No API-side inheritance.
- **Alternatives:** API at read time (filters match, most work); API at write time (copy on create/import, backfill).
- **Who:** the owner, 2026-11-27 (Q5, Q6).
- **Undo:** revert WP2.

### D5 Plain text from HTML keeps word breaks
- **Kind:** rule (site: card and teaser text)
- **What:** HTML turned into plain text for cards and teasers puts one space at each paragraph end, line break, list item and heading, collapses whitespace, decodes entities the same way on server and browser, and cuts correctly across line breaks. FE-3501 (meta descriptions) is fixed in the same step.
- **Who:** the owner, 2026-11-27 (Q7).
- **Undo:** revert WP1.

### D6 One step for the event query and its follow-ups
- **Kind:** round
- **What:** the event query change, the re-recorded world, the calendar address, Bluesky, the accessibility terms and the suggestion-form limits are one step, WP2.
- **Who:** the owner, 2026-11-27.

### D7 Branches and driving both repos
- **Kind:** round
- **What:** frontend on `chore/upgrade`, monorepo on `staging`. This session also runs the monorepo round `joint-1` under the monorepo's runbook, unattended, and leaves one handover per repo. Work may start while `ics` is open (`ics` D19).
- **Who:** the owner, 2026-11-27.

### D8 The test world is recorded from the monorepo's main checkout
- **Kind:** process
- **What:** `scripts/test/record-world.mjs` accepts the monorepo's main checkout as well as a linked worktree (still: clean tree, HEAD at `staging` unless `--allow-commit`). The re-record takes the seed from `cm-monorepo` on `staging`. `docs/testing/README.md` states it.
- **Alternatives:** a fresh throwaway worktree at `staging` (the tool as it was).
- **Who:** the owner, 2026-11-27 ("just make the location flexible").
- **Undo:** revert the harness change.

### D9 Suggestion-form limits
- **Kind:** rule (site: suggestion forms)
- **What:** the description fields of both suggestion forms (venue `description` and `description_other`, event `description`) take at most 2000 characters and show a counter as in the admin app ("N/2000 Zeichen", red above the limit; typing past it is allowed and refused on submit). The event's `organiser` and `address` are capped at 500 characters by the field itself, without a counter. The comment fields stay unchanged.
- **Who:** the owner, 2026-11-27.
- **Undo:** revert WP2.

### D10 The calendar keeps the venue address when the location text names the venue
- **Kind:** round
- **What:** when the event's "Veranstaltungsort" text already names a venue, the calendar `LOCATION` does not name it again, but still adds its address lines; an address line the text already holds is not repeated.
- **Alternatives:** leave the venue out entirely (the first WP2 version; the address was lost exactly where editors type the venue name).
- **Why:** the owner asked for the venue's full address in the calendar entry (`ics` D7); the no-repeat rule was about the name.
- **Who:** the orchestrator, 2026-11-27, on a review finding while the owner was away; for the owner's review.
- **Undo:** restore the skip in `utils/ics.ts › locationOf`.

### D11 The description counter's look (owner review, 2026-11-27)
- **Kind:** rule (`docs/rules/site.md`, suggestion forms)
- **What:** the counter sits inside the field at its bottom right, about 4 px from the edge, as plain text without a background: gray within the limit, the error text's red above it. It stays visible while the field has the focus, and the last line of text ends above it.
- **Who:** the owner, on the review page and in the chat.
