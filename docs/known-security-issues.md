# Known security issues

Generated from `docs/known-bugs/` by `node scripts/test/security-view.mjs` – do not edit.

Each issue lives in its main bug entry in `docs/known-bugs/` (the module file or `cross-cutting.md`; `**Security:** SEC-n – <rating> – <what an attacker can do>`, policy `docs/testing/bug-policy.md` §3.1 and §3.7). To change an issue, edit that entry and run the script again; `node scripts/test/check-bugs.mjs --final` reports this file when it is out of date. Counts: `node scripts/test/check-bugs.mjs --summary`.

Rating: **Critical** = exploitable by any visitor with serious impact (for example script running on the public site, or a secret that lifts the published-only filter). **High** = needs a precondition, or any visitor with limited impact. **Medium** = limited impact. **Low** = edge case or latent. The rating can differ from the severity of the bug entry.
Verification: **tested** = confirmed by failing `[BUG]` tests (listed under Test); **inferred** = follows from the code but not confirmed; **read** = confirmed by reading the code.

---

## Critical

None.

---

## High

### SEC-5501 Rich text from the API is drawn as HTML without any cleaning
- **Bug entry:** FE-5501
- **Attacker can:** stored cross-site scripting: whoever can write a description or a content page (editors in the admin app; a visitor too, if the API stores a suggestion's text as sent and an editor publishes it) runs script in the browser of every visitor who opens that page, and can read what the page can read, change the page, or send the visitor elsewhere. Suggestion forms send their description through `convertToHtml`, which wraps the text in `<p>` and escapes nothing. Whether the API cleans or escapes it is not visible from this repo.
- **Test:** 1 failing `[BUG] FE-5501` test in `test/app-shell/api-html-safety.test.tsx` (1)
- **Fix:** the in-house sanitiser (`utils/sanitizeHtml.ts`, no new dependency) behind `SafeHtml` and `SafeHtmlMultiLang` (which replaces `MultiLangHtml`), used by every place named in the pattern row; the API text is cleaned first, then the site's own escaped markup (FE-5503's list, the missing-translation notice) is added.

### SEC-5502 An event's free-text address and organiser are drawn as HTML without any cleaning
- **Bug entry:** FE-5502
- **Attacker can:** stored cross-site scripting in two fields that are shown on every event page and card. The event suggestion form sends the organiser exactly as typed (`organiser: newData?.organiser`, no escaping), so a visitor's text can end up in a field the site draws as HTML if the API stores it unchanged and an editor publishes the event. Editors in the admin app can write both fields directly. The API side (escaping on save, review before publishing) is not visible from this repo.
- **Test:** 2 failing `[BUG] FE-5502` tests in `test/events/api-html-safety.test.tsx` (2)
- **Fix:** the same sanitiser as FE-5501.

### SEC-5503 The list of institution types on a content page is HTML built from the settings without escaping
- **Bug entry:** FE-5503
- **Attacker can:** stored cross-site scripting on the content pages that list the institution types: whoever can edit the institution-type terms in the admin app (their names or colours) runs script in the browser of every visitor of those pages. Whether the API restricts names and colours is not visible from this repo.
- **Test:** 1 failing `[BUG] FE-5503` test in `test/pages/api-html-safety.test.tsx` (1)
- **Fix:** build the list as elements (or escape name and colour), and put it into the page's text after the sanitiser of FE-5501 has cleaned that text.

---

## Medium

None.

---

## Low

None.

---

## Reviewed, not security issues

Checked for security impact and judged harmless; they stay plain bugs in `docs/known-bugs/`.

None.
