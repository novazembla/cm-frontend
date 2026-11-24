# Known bugs: server routes

Rules: `docs/known-bugs/README.md`.

## Preview

### FE-1 The preview route redirects to any URL given as `slug`
- **Severity:** medium
- **Class:** PREVIEW
- **Module:** server-routes
- **What the code does:** with the right secret, `/api/preview` redirects to `req.query.slug` unchanged. A slug like `https://attacker.example/phish` sends the visitor to another site from the website's own domain. The comment above the redirect says the opposite ("We don't redirect to req.query.slug as that might lead to open redirect vulnerabilities").
- **What it should do:** redirect only to a path on this site: the slug must start with a single `/`; anything else (another origin, `//host`, `/\host`) is refused or replaced by `/`.
- **Where:** `pages/api/preview.ts › handler`
- **Proven by:** `test/server-routes/preview.test.ts › preview route (pages/api/preview) [BUG] FE-1 with the right secret, a slug that names another site still redirects to a path on this site`
- **Security:** SEC-1 – medium – anyone who knows the preview secret can build a link on the website's domain that redirects to a site of their choice (phishing)
  - **Verified:** the redirect is tested. That the secret is effectively public is inferred, not checked: the admin app is built with the same secret as a `VITE_` variable, which ends up in its browser bundle.
  - **Fix:** accept only slugs that start with one `/` and are not followed by `/` or `\`; otherwise redirect to `/`.
