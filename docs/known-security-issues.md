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

### SEC-701 Address, contact and links of a location are inserted as HTML
- **Bug entry:** FE-709
- **Attacker can:** whoever can put a value into these fields (an editor in the admin app, or a visitor whose suggestion is approved unchanged) runs script on every visit of that location page: stored cross-site scripting, with the visitor's session and data in reach. Precondition: write access to a location, or a suggestion that an editor accepts. Whether the API strips markup is a question for the monorepo. **Fix:** escape the values (or render elements), and allow only `http` and `https` addresses for the links.
- **Test:** 1 failing `[BUG] FE-709` test in `test/locations/location-detail.test.tsx` (1)
- **Fix:** intended behaviour: show every value as text (escape it, or build the elements), and put links only into `href` as a value.

---

## Medium

### SEC-1 The preview route redirects to any URL given as `slug`
- **Bug entry:** FE-1
- **Attacker can:** anyone who knows the preview secret can build a link on the website's domain that redirects to a site of their choice (phishing)
- **Verified:** the redirect is tested. That the secret is effectively public is inferred, not checked: the admin app is built with the same secret as a `VITE_` variable, which ends up in its browser bundle.
- **Test:** 1 failing `[BUG] FE-1` test in `test/server-routes/preview.test.ts` (1)
- **Fix:** accept only slugs that start with one `/` and are not followed by `/` or `\`; otherwise redirect to `/`.

---

## Low

None.

---

## Reviewed, not security issues

Checked for security impact and judged harmless; they stay plain bugs in `docs/known-bugs/`.

None.
