# Plan: round `joint-1` (frontend, with a request to cm-monorepo)

Status: approved by the owner on 2026-11-27 (Q1–Q7 answered, WP2–WP4 of the draft joined, the suggestion-form limits added to WP2, branches set). Started 2026-11-27 under `ics` D19 (both rounds open on `chore/upgrade`). The owner is away: this session runs the frontend and the monorepo round unattended and leaves two handovers for sign-off.
Kind: upgrade (features and fixes; production code changes)
Branch: `chore/upgrade` (owner). Monorepo: `staging` (owner).
Decisions: `planning/joint-1/decisions.md`.
Monorepo: this session also drives the monorepo round `joint-1` (owner, 2026-11-27), under the monorepo's runbook, as its own round with its own plan, commits and handover (`../cm-monorepo/work/joint-1/plan.md`, then `planning/joint-1/` there). The frontend repo's agents still never edit the monorepo from a frontend step.

## 1. Goal, non-goals, contract
- **Goal:** four changes, delivered as one release of both sides:
  1. **Venue address on events.** The API loads `address` for `event.locations`. The event page's calendar export puts it into `LOCATION` ("Veranstaltungsort text, venue name, street house number, post code city"). This closes D7 of round `ics`.
  2. **Twitter → Bluesky.** Venues have a Bluesky link instead of a Twitter link: admin form, validation, import/export, seeds (monorepo); suggestion form, venue page (frontend).
  3. **Card text keeps word breaks.** HTML stripped to plain text turns paragraph ends and line breaks into one space: `<p>Lorem ipsums sit amed.</p><p>Dolor emus temus.</p>` → `Lorem ipsums sit amed. Dolor emus temus.`
  4. **Events show the venue's accessibility terms** when they have none of their own (forum request, "wenn keine manuell bei der Veranstaltung ausgewählt wurden, dann die von dem Kartenpunkt … erben"). Frontend display only (Q5 (a)): the union of the venues' terms, no venue text (Q6 (a)).
- **Non-goals:**
  - the `twitter:card` meta tags in `LayoutFull` / `LayoutLight` (not a social link; pinned by `test/browser/content/head.spec.ts`);
  - the share buttons (already Bluesky since `deps-2`);
  - social links on events (the event page shows website, facebook, instagram only);
  - a refactor of `components/modules/location.tsx` beyond the Bluesky link;
  - the venue's `accessibilityInformation` text on the event page (Q6);
  - inherited terms in the list, map and embed filters, and any API-side inheritance (Q5);
  - open event and venue bugs (FE-506, FE-507, FE-708, FE-709/710, FE-712, FE-713, FE-717), unless a step rewrites the code they sit in (bug policy).
- **Contract (`docs/rules/contract.md`):**
  - **C-a, `frontendSettings+event`:** `locations` gains `address`, and its `terms` gain `taxonomyId iconKey`. A GraphQL document change: an entry in the monorepo's `planning/backlog/planned-contract-changes.md`, `documents.json` re-recorded there after the frontend commit, both sides deployed together.
  - **C-b, `socialMedia.bluesky`:** no document changes (`socialMedia` is untyped JSON, so `record-frontend-documents --check` does not see it), but the key name is a data contract between the admin app, the importer and both website forms. Its own entry.

## 2. Facts that overrule earlier assumptions
| Assumption | What the code says | Consequence |
|---|---|---|
| Item 2 is a string replacement | Twitter is in many more places in the monorepo than in the frontend. Monorepo: admin form, yup schema, the `pick`s in `Create.tsx` and `Update.tsx`, translations, `packages/core/src/utils/import/index.ts` (header labels), `processLocationDataImportFile.ts` (`socialMediaKeys`), `processLocationDataExportFile.ts` (fixed column order: website, facebook, instagram, twitter, youtube; index pinned in `test/integration/location-export/helpers.ts`), dev seeds, factories, about 12 test files, an e2e visual. Frontend: `suggest-location.tsx` (schema, field, payload `pick`), `location.tsx › links`, locales. The API has no key whitelist: it stores any key. | Mostly mechanical, but the CSV/XLSX column and the old values need decisions (Q2, Q3). The frontend form may send `bluesky` before the admin shows it; both sides deploy together anyway. |
| Old Twitter values can move to Bluesky | They are `twitter.com/…` URLs. | They stay stored, unshown and uneditable; no migration (Q2). |
| Events have no accessibility terms | They can: the accessibility taxonomy is connected to module `event`. Events carry them as plain `Event.terms` (the recorded `event-complete` has some), and the berlin.de importer already copies the feed venue's accessibility keys into the event's terms. The CSV event import writes only event-type terms. The event page shows them through `AccessibilityInformation` (icons only, for terms with an `iconKey`). | Inheritance only fills the gap for events without their own terms. |
| The `tacc` filter would follow the inheritance | The list, map and embed filter send `where: { terms: { some: { id: { in } } } }` on the event's own terms. | The filter stays on the event's own terms (Q5 (a)); inherited terms are shown on the event page only. |
| An event has one venue | The model and the API allow several; the admin form edits one (`locations[0]`). The recorded `event-3-locations` has three. | The union of the venues' terms (Q6). |
| `htmlToTrimmedString` is card-only | It is also used by the `tour.tsx` teaser and by `getMetaDescriptionContent` (after `htmlToText`, so meta descriptions already have their line breaks). | The fix sits in `htmlToString`/`htmlToTrimmedString`. Meta descriptions change too (WP1 review): FE-3501, list items no longer run together, and the server-rendered meta now decodes entities like the browser. Their line breaks stay. |
| Server and browser strip HTML the same way | `htmlToString` has two branches: the browser one decodes entities (`textContent`), the server one strips tags with a regex and keeps `&amp;` raw. Cards render on the server and hydrate. The trimming regex `^(.{N}[^\s]*).*` has no `s` flag, so text with a newline is cut at the wrong place. | Two more bugs in the same code: WP0 records them, WP1 closes them (bug policy). A `// @vitest-environment node` test covers the server branch. |
| The address needs a new formatter | `location.tsx` builds the venue address as an inline HTML template (no shared function). `utils/ics.ts` already has `htmlToLines`. | WP2 adds a small `formatAddress(address)` in `utils/` for the calendar export. `location.tsx` stays as it is (no refactor). |

## 3. Dependency map
No package changes.

## 4. Steps
Order: WP0 → WP1 → **the monorepo's WP1 and WP2 on `staging`** → WP2 (five parts) → the monorepo's WP3 → verification (§7).

### WP0 Baseline and tests first
- **Kind:** groundwork
- **Changes:** none in production
- **Owns:** `work/joint-1-baseline/`, `scripts/test/record-world.mjs` and its test (§5), `scripts/test/bug-scopes.mjs` (`CURRENT_ROUND = "joint-1"`, scopes `joint-1-wp0` … `-wp2` = `block(36)` … `block(38)`; `CURRENT_ROUND` stays `"ics"` until `ics` closes (`ics` D19)), new tests below.
- **Tests written first (green on today's code unless marked):**
  - `htmlToString` / `htmlToTrimmedString`, both branches (jsdom and `// @vitest-environment node`): the 200-character cut, the word boundary, non-string input. `[BUG]` tests: paragraphs and line breaks run together (`A.B.`), the server branch leaves entities raw, a newline breaks the cut.
  - Card description text for the recorded `event-html-description-de` / `location-html-description-de` (jsdom).
  - Venue page social links: each key in `socialMedia` renders as a link (jsdom, `location-complete`).
  - Event page accessibility section: icons for the event's own accessibility terms, nothing when there are none (jsdom; today untested).
- **Baseline:** on the untouched tree, alone, under both test-rig locks: `CM_TEST_RUN_ID=joint-1-wp0 npm run verify:step` and `npm run test:build` → `work/joint-1-baseline/`.
- **Undo:** `git revert`

### WP1 Plain text from HTML keeps word breaks (frontend only)
- **Kind:** implementing
- **Changes:** `utils/htmlHelpers.ts › htmlToString, htmlToTrimmedString`: block ends (`</p>`, `</div>`, `</li>`, headings) and `<br>` become one space, whitespace collapsed, entities decoded on both branches, the cut works across newlines. One implementation for server and browser so hydration sees the same text.
- **Owns:** `utils/htmlHelpers.ts`, its tests (`test/app-shell/html-helpers.test.ts`); callers unchanged: `components/ui/CardEvent.tsx`, `CardLocation.tsx`, `CardTour.tsx`, `CardTourStop.tsx`, `components/modules/tour.tsx` (teaser).
- **Closes:** the three WP0 `[BUG]` IDs and FE-3501 (`htmlToText`: every paragraph end and line break, Q7).
- **Keeps:** all card, homepage, list and head tests.
- **Test changes expected:** none beyond WP0's `[BUG]` tests turning green.
- **Contract impact:** none
- **Gate:** `verify:step`; then `test:visual` (card text may move a line); the owner approves changed shots on the review page.
- **Undo:** `git revert`

### Monorepo part (its own round, driven by this session)
Plan: `../cm-monorepo/work/joint-1/plan.md`. Content:
- M1 `address: true` in both `locations` selects of `dao/event.ts` + integration test;
- M2 Twitter → Bluesky across admin, validation, import/export, seeds, tests: old values stay stored, unshown (Q2); the column is renamed in place, an old "Twitter" column is ignored on import (Q3); any URL is valid (Q4);
- no API change for the accessibility terms (Q5 (a));
- M4 seed data the frontend world needs (only what is missing): a venue with a `bluesky` link; an event without own accessibility terms linked to a venue with accessibility terms that have icons; addresses on the seeded venues that events link to;
- contract entries C-a, C-b.
Its commits are named in both handovers.

### WP2 Event query, re-recorded world: venue address in the calendar, Bluesky, inherited accessibility terms, suggestion-form limits
One step on the owner's word (2026-11-27): the parts are small and share `event.tsx`, the world and one gate.
- **Kind:** implementing
- **Prerequisite:** the monorepo's WP1 and WP2 are committed on `staging`; the recorder runs against `../cm-monorepo` on `staging` (clean tree).
- **Changes:**
  - **Query (C-a):** `components/modules/event.tsx › eventQuery`: `locations { … address terms { id name slug taxonomyId iconKey } }` (today `terms { id name slug }`).
  - **World:** `node scripts/test/record-world.mjs --monorepo <worktree>`; `check-fixtures.mjs --strict`; the diff reviewed like a snapshot change (the seed changed too).
  - **Calendar address (closes `ics` D7):** `utils/formatAddress.ts` (new); `utils/ics.ts` / `components/modules/eventIcsExport.tsx`: `LOCATION` = Veranstaltungsort text, venue name, "street1 houseNumber", "postCode city"; empty parts skipped, `co` and `street2` left out.
  - **Bluesky (D2, C-b):** `suggest-location.tsx` (schema key, field `bluesky`, label, payload `pick`); `location.tsx › links`: a Bluesky link, no Twitter link any more (stored Twitter values stay in the data, unshown); locales `suggestion.field.label.bluesky` de/en, the `twitter` label removed.
  - **Inherited accessibility terms (D4, frontend display only):** on the event page, an event with no terms of the accessibility taxonomy shows the union of its venues' accessibility terms (de-duplicated by id), through the existing `AccessibilityInformation` (icons). Terms only, no venue text. The list, map and embed filters stay on the event's own terms. A small pure helper in `event.tsx` (or `utils/`), unit-tested; if the step rewrites the `taxonomies` reduce, it closes FE-713 (bug policy).
- **Owns:** `components/forms/FieldTextArea.tsx`, `components/modules/suggest-event.tsx` (schemas and textarea props), `components/modules/event.tsx` (query, the accessibility terms), `utils/ics.ts`, `components/modules/eventIcsExport.tsx`, `utils/formatAddress.ts`, `components/modules/suggest-location.tsx`, `components/modules/location.tsx` (the `links` template only), `public/locales/{de,en}/common.json`, `test/fixtures/world/recorded/`, `test/events/`, `test/suggestions/`, `test/locations/` (social links). Route twins: `pages/veranstaltung/` + `pages/event/`, `pages/ort/` + `pages/location/`, both names of the venue suggestion page.
- **Closes:** `ics` D7; FE-713 only if the reduce is rewritten.
- **Keeps:** every test that reads the world; head, share and filter tests.
- **Test changes expected:**
  - tests that copy seed text are fixed to check presence (README rule), each listed;
  - `location-form.test.tsx` pins the exact `socialMedia` key set: `twitter` → `bluesky` (owner-decided, D2);
  - the event detail tests gain the inherited-terms and address cases.
- **Contract impact:** C-a (document) and C-b (key). After the commit, from the monorepo: `record-frontend-documents.mjs --check` (on a copy without `.next*` and `test/`, known trap) shows exactly the C-a difference.
- **Gate:** `verify:step`; `test:visual` for the event page, the venue page and both suggestion forms (part 5 adds counters); the owner approves changed shots.
- **Undo:** `git revert`

#### WP2, part 5: suggestion forms: description limit with counter; organiser and address capped (owner, 2026-11-27; part of WP2 on the owner's word)
- **What the owner asked:** the description fields get a 2000-character limit with a counter as in the admin app; the event's organiser and address are hard-capped at 500 characters, without a counter. The comment fields stay as they are.
- **Fields:**
  - limit 2000 with counter: venue suggestion `description` and `description_other`; event suggestion `description` (already `max(2000)` in its schema, today without counter);
  - hard cap 500, no counter: event suggestion `organiser` and `address`;
  - unchanged: `suggestionComments` in both forms.
  - Route twins: both names of each suggestion page.
- **The admin's model for the counter:** `apps/backend/src/components/forms/TextEditor.tsx` shows a badge below the field, "{{count}}/{{maxLength}} Zeichen" / "characters", green within the limit, red above it. Typing past the limit is allowed; validation (`max: 2000`) refuses it on save. The admin allows 2000 for descriptions and has no limit on event organiser and address, so nothing the website accepts is unsaveable there.
- **Changes:**
  - `components/forms/FieldTextArea.tsx`: an optional counter (`showCounter` with the limit), text and colours as in the admin, tied to the field with `aria-describedby`, no announcement per keystroke. With the counter there is no native `maxLength` cut (a pasted long description shows red instead of being cut silently). Without it, `maxLength` is the browser's hard cap, as today.
  - Schemas: `max(2000)` on the three descriptions; `max(500)` on organiser and address (a guard behind the hard cap), with the existing message style.
  - `organiser` and `address`: `maxLength={500}`.
  - Locales de/en: the counter text.
- **Tests (jsdom):** each description shows "0/2000" and counts as one types; 2001 characters turn it red and block the submit with the message, 2000 pass; organiser and address take no more than 500 characters (typed and pasted) and show no counter; the comment fields are unchanged; the payload is unchanged for valid input. A page test only for the colour if jsdom cannot read it (browser-only reason named).
- **Contract impact of this part:** none. The API does not limit these fields; an open point for the monorepo in the handover, not changed in this round.

### Verification and handover
`verify:step`, `check-bugs --final`, `security-view --check`, `test:build`, the hygiene grep, test-change classification; the contract check from the monorepo; handover with the deployment note (both sides together).

## 5. Harness changes and seams
| File | Change | Why | Smoke test |
|---|---|---|---|
| `scripts/test/record-world.mjs` | accepts the monorepo's main checkout as well as a linked worktree (still: clean tree, HEAD = `staging` unless `--allow-commit`) | the owner: record from `cm-monorepo` on `staging`, "just make the location flexible" | a unit test of the checkout check (main checkout and worktree accepted, dirty tree and foreign HEAD refused); then the real re-record in WP2 |

## 6. Owner questions
Answered on 2026-11-27 (`work/joint-1-questions.md`; the file wins). They become decisions at approval.
1. Bluesky in the suggestion form and on the venue page → D1.
2. Old Twitter values stay stored, unshown; no migration → D2.
3. CSV/XLSX column renamed in place; old "Twitter" ignored → D3 (monorepo).
4. Any URL is a valid Bluesky link → D3 (monorepo).
5. Accessibility inheritance: frontend display only → D4.
6. Union of the venues' terms, no venue text → D4.
7. WP1: cards, tour teaser, both helper bugs, FE-3501 → D5.
8. WP2–WP4 of the draft are one step (owner) → D6.

9. Branches: frontend `chore/upgrade`, monorepo `staging` → D7.
11. Suggestion forms (WP2, part 5): the descriptions get a 2000-character limit with a counter; event organiser and address a hard cap of 500, no counter; comments unchanged (owner, 2026-11-27) → D9.
10. The re-record takes the seed from `cm-monorepo` on `staging`; `record-world.mjs` accepts the main checkout too → D8 (process).

## 7. Orchestration
- **Order (both repos):** FE WP0 (with the `record-world` change) → FE WP1 ∥ monorepo WP0 → monorepo WP1, WP2 (commits on `staging`) → FE WP2 (re-record from `cm-monorepo` on `staging`) → monorepo WP3 (documents fixture) → verification of both → two handovers. Gates of the two repos never run at the same time (shared Docker, ports, test-rig lock).
- **Other sessions' files:** frontend-0e may leave planning documents in the tree (owner, 2026-11-27: expected). They are left alone, never staged; commits go by explicit path only.
- **Run alone:** the re-record (port 4599, Docker) and every gate, under both test-rig locks; the monorepo sessions share the machine.
- **Agents:** `worker` per step; one `reviewer` for WP1 and one for WP2; `runner` for targeted runs and the record diff. No design note needed (no new shared module beyond `formatAddress`).
- **At most** two working agents at a time.
- **Waiting:** if the monorepo commit is late, the round pauses after WP1 (committed, green); nothing on the frontend uses the new fields before then.

## 8. Definition of done
- [ ] WP0–WP2 committed, each with its closed IDs
- [ ] `verify:step` RESULT OK, 0 regressions; bug report = baseline − closures + new
- [ ] `check-bugs --final`, `security-view --check`, `test:build`
- [ ] the monorepo commit named in the handover; the contract check shows only C-a; C-b noted
- [ ] changed screenshots on the review page; their approval is the owner's and stands as open in the handover
- [ ] every test change classified; handover written; deployment note: frontend and API together
