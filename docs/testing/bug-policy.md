# Bug policy (binding for every agent and session)

Taken over from the CultureMap monorepo's bug policy and adapted to this repo: frontend IDs (`FE-n`), frontend modules and classes, no cross-cutting register. Change it only with the owner.

### 3.1 A finding is recorded only with its test

When an agent finds a bug (while writing tests, reading code or fixing something else), it does the following in the same working step:

1. **Adds a failing `[BUG]` test.**
   - The title is `[BUG] <ID> <intended behaviour>`.
   - The test asserts the intended behaviour and fails by assertion today.
2. **Adds an entry to the bug list `docs/known-bugs/`.**
   - **Which file:** an entry whose **Module** bullet names exactly one module goes in `docs/known-bugs/<module>.md`; an entry that names two or more modules goes in `docs/known-bugs/cross-cutting.md`. Create the file when its first entry arrives. When a later change adds or removes a module, the entry moves to the matching file in the same step. `README.md` in that folder holds the rules, the patterns, "Decided as intended" and "Owner questions", never entries. `check-bugs` reports an entry in the wrong file as an error.
   - It uses the entry format: Severity, Class (§3.5), Module (§3.5), Pattern if one applies, What the code does, What it should do, Where, Proven by, and Security if it applies.
   - **Pattern:** a pattern is a shared cause in code – one code location, or a set of copies of the same logic (route twins are the usual case here), where one generic change fixes every member. The entry names it as ``**Pattern:** `slug` `` when its **Where** lies in a location the pattern lists; the patterns are the `## Patterns` table of `docs/known-bugs/README.md` (slug, what goes wrong, every code location or copy, generic fix). A bug in copied code that matches no pattern yet gets a new row. `**Also:**` names other IDs of the same bug. `check-bugs --pattern <slug>` lists a pattern's bugs.
   - **Where** names the file and the function or component, for example `pages/api/preview.ts › handler`. **No line numbers.**
   - **Proven by** names the test as `<file> › <full test title>`.
3. **Adds the security details to the same entry if it is a security issue.**
   - A security issue is one entry, not two. The entry gets a `**Security:**` bullet: `SEC-n – <rating> – <what an attacker can do>`, plus the **Fix** idea if one is known.
   - `docs/known-security-issues.md` is generated from these bullets (`node scripts/test/security-view.mjs`); nobody edits it by hand (§3.7).
4. **Reports the finding** to the orchestrator, or in the final message of a normal session.

When an agent proves an existing entry, it changes that entry's **Proven by** from "no test yet" to the test.

A bug in the API or the admin app is not recorded here: report it to the owner for the monorepo's own list.

### 3.2 When a test is not possible right away

Sometimes the test needs a missing seam, an owner decision or test infrastructure that does not exist yet (for example a browser for the map, which jsdom cannot draw). In that case:
- The entry still gets written, with `**Proven by:** pending – <reason>`, for example `pending – needs a browser test rig` or `pending – owner decision Q7`.
- The agent reports the pending item.
- `check-bugs` warns about pending entries. **When a round ends, no entry may be pending** unless it has an exemption (§3.4).

### 3.3 IDs and editing the shared lists

**One ID per bug.** Bug IDs are `FE-n`; security issues are `SEC-n` (numbered in this repo, independent of the monorepo's). The test title uses exactly the ID in the entry heading, for example `[BUG] FE-1 …` for the entry `### FE-1 …`. When a document of this repo cites a monorepo bug, it says so (`monorepo KB-815`).

**New bugs** get the next free ID from the agent's own block, so two agents running in parallel never pick the same number. A round gives each step a block `FE-n01…n19` and `SEC-n01…n19` above the highest ID in use (`block(n)` in `scripts/test/bug-scopes.mjs`); the round's plan lists the blocks, and the owner approves them with the plan. Outside a round, a session takes the next free number above the highest one in use.

**Editing the shared lists while agents run in parallel:**
- Use only the Edit tool, with targeted replacements or inserts.
- Re-read the relevant part of the file just before each edit.
- Never rewrite the whole file, and never edit from a stale copy.
- Edit only your own entries: those your step owns plus the new ones in your ID block.
- Never write or change counts (§3.7).

### 3.4 Exemptions

A bug may stay without a test only with an exemption. Its entry then reads `**Proven by:** exempt – <reason> (owner decision <ref>)`.
- An agent may propose an exemption.
- The orchestrator and the advisor review it, and the owner decides at the end of the round.
- The target is zero exemptions.

### 3.5 Classes and modules: the same bug elsewhere

Most bugs are not specific to one page. A mistake in one route file usually sits in its twin; a missing translation on one page is often missing on others. Each bug therefore belongs to one or more **classes**, and each class is checked across the modules a step covers.

**Classes** (an agent may propose a new one to the orchestrator):
- **ROUTING** – route twins out of step, wrong redirects, `fallback` and not-found handling, links that point to the other language's route. Example: a fix in `pages/ort/[slug].tsx` that is missing in `pages/location/[slug].tsx`.
- **PREVIEW** – preview mode, the preview secret and token, unpublished content outside preview. Example: the preview route redirects to another site.
- **DATA** – API data shown wrong, stale or not at all: missing fields, empty states, revalidation. Example: a deleted event stays on a list page long after the API dropped it.
- **I18N** – missing keys, wrong-language fallbacks, hard-coded texts, locale-dependent formats. Example: an English page shows a German button label.
- **DATETIME** – time zones, date ranges, Berlin wall time on the server and in the browser. Example: an event near midnight shows on the wrong day.
- **FORM-UI** – validation, messages, required markers, upload state in the suggestion forms. Example: an empty required field shows a format message.
- **A11Y** – roles, accessible names, focus, keyboard paths, landmarks. Example: a dialog that does not trap focus.
- **MAP** – map views, clusters, popups, highlights, map and list out of step. Example: a filtered list and the map show different locations.
- **SEO** – titles, meta descriptions, sitemaps, robots, canonical and language links.
- **PRIVACY** – tracking and consent, cookies, data sent to third parties.
- **CONFIG** – environment and site settings read wrongly or not at all.
- **TOOLING** – repo scripts, lint, formatting, the test rig, build config.

**Modules** (use exactly these names in `**Module:**` bullets; the list is `MODULES` in `scripts/test/bug-scopes.mjs`):
- `app-shell` – `_app`, layouts, header, navigation, footer, providers, 404/500, tracking consent;
- `homepage` – `pages/index.tsx`, highlights, mission statement;
- `map` – the map pages (`karte/`, `map/`), the map component and `services/Map*`, quick search;
- `locations` – location detail pages;
- `events` – event lists and event detail pages;
- `tours` – tour list, tour and tour-stop pages;
- `pages` – content pages (`seite/`, `page/`);
- `suggestions` – the suggestion forms and their uploads;
- `embed` – `pages/embed/` and the embed modules;
- `server-routes` – `pages/api/*`, rewrites, headers and middleware in `next.config.js` and `_middleware.ts`.

**Rule for agents:**
1. Every bug entry you add or prove gets a `**Class:**` bullet and a `**Module:**` bullet.
2. For each class, check the same pattern in the other modules **your step covers**, and always in the route twin. Where it is present, it is a new bug (entry plus `[BUG]` test). Where it is absent, write a normal test that pins the correct behaviour, if it is cheap.
3. For modules **outside your step**, write no tests; report the suspicion to the orchestrator, who lists it under the handover's leads.
4. A pattern you only suspect is not a bug yet. It becomes one only when you have checked it, and then it needs its test right away.
5. When the cause is shared or copied code, give the entry a `**Pattern:**` bullet (§3.1 step 2).

### 3.6 When a bug is fixed

The `[BUG]` test starts passing, and `check-bugs` reports it as an error ("bug fixed or test wrong").

The person fixing the bug then, in the same change:
- removes `[BUG] <ID>` from the test title, so it becomes a normal test;
- **deletes** the entry from its file in `docs/known-bugs/`. If it was the last entry naming a pattern, the pattern's row is deleted too. There is no "Fixed" section: git history and the commit message (which names the ID) are the record.
- reruns `node scripts/test/security-view.mjs` if the entry had a **Security** bullet.

### 3.7 Keeping maintenance cheap

- **Open bugs only.** The list covers known open bugs, not the project. Its target size is zero.
- **No stored numbers.** No counts, summary tables or line numbers in the lists. `check-bugs --summary` prints counts on demand.
- **One entry per bug.** Security details live in the bug entry. `docs/known-security-issues.md` is generated and never edited by hand; `check-bugs --final` reports it when it is out of date.
- **No planning IDs in code.** Production code never mentions bug, step or decision IDs; comments explain the reason in plain words. Tests carry a bug ID only in a `[BUG] <ID>` title.
- **Temporary documents end.** Plans, briefs and decisions logs belong to their round.

---

## Listed exceptions to "test right away"

- **Pending entries** (§3.2): `**Proven by:** pending – <reason>`. `check-bugs` warns; `check-bugs --strict` fails until they are proven or exempt.
- **Exemptions** (§3.4): decided by the owner only.
- **Read-only agents** (reviewers, advisors, any session told not to change code): they write no tests and no entries; they report each finding (with `file › function`) to the orchestrator or in their final message, and the agent or session that acts on it applies §3.1.
- **Found and fixed in the same upgrade step** (`docs/runbook.md` §8): a step of an upgrade round may find a bug inside its scope and fix it in the same step. Such a bug gets no ID, no `[BUG]` title and no entry. The proof is red-first: the test is written first and fails **by assertion** on the unfixed code (the step's report shows the output); the fix then makes it pass, and it is a normal test from the start; the commit message and the handover describe the bug. A bug the step does not fix still gets the full §3.1 record.

## Tooling

- `node scripts/test/check-bugs.mjs` checks `[BUG]` tests against `docs/known-bugs/` and `docs/known-security-issues.md`: default (errors only for broken links between tests and entries), `--strict` (every entry proven or exempt), `--final` (also Class and Module bullets, generated security list up to date), `--summary` (counts). Filters: `--scope`, `--wp`, `--module`, `--pattern`, `--only`. It reads the Vitest JSON reports in `test-results/<run id>/`; `npm run test:all` writes them and runs it.
- Details and commands: `docs/testing/README.md`.
