# Known bugs: cross-cutting

Rules: `docs/known-bugs/README.md`.

## API HTML

### FE-5701 A void embed or frame without a closing tag removes all text after it
- **Severity:** medium
- **Class:** DATA
- **Module:** homepage, locations, events, tours, pages
- **What the code does:** the cleaner removes `embed` and `frame` together with their content, up to the closing tag. These are void elements: an editor's `<embed …>` or `<frame …>` has no closing tag, so everything after it in the description is removed too, without a trace.
- **What it should do:** an `embed` or `frame` without a closing tag is removed alone; the text after it stays, as a browser would read it.
- **Where:** `utils/sanitizeHtml.ts › skipContent`
- **Proven by:** `test/events/sanitize-html.test.ts › sanitizeHtml: hostile markup [BUG] FE-5701 a void embed or frame without a closing tag is removed alone and the text after it stays`
