# Backlog: every value from the API reaches the page through a safe sink

Status: backlog, not planned as a round. Raised by the owner on 2026-11-28.
Kind: fix batch plus a rule (security).
Closes: FE-5501, FE-5502, FE-5503 (pattern `api-html-unsanitised`, SEC-5501 to SEC-5503). Each entry has a **Planned:** bullet pointing here.

**Threat level (owner, 2026-11-28):** the API's content is written or reviewed by editors, so it is fairly safe. The goal is a simple, consistent safety net that makes accidents and pasted markup harmless, not a defence against a determined attacker. Keep the code small; no hardening beyond the rule.

## 1. The idea
A value from the API is drawn on the page in one of a few ways, and each way has one helper:

| Value is drawn as | Only through | What it does |
|---|---|---|
| text (the default) | plain JSX (`{value}`) | React escapes it; nothing to strip |
| HTML, one string (free-text address, organiser, directions) | `<SafeHtml html={…} />` on `utils/sanitizeHtml.ts` | allow-list clean, the same string on server and browser |
| HTML, multi-language field (descriptions, teasers, intros, content pages, settings texts) | `<SafeHtmlMultiLang json={…} />` (today's `MultiLangHtml`, renamed and built on `SafeHtml`) | picks the language, then cleans, then draws |
| a link target | `getSafeHref` (`utils/safeHref.ts`, exists) | http, https, mailto, tel; anything else is shown as text |
| a colour inside an HTML string | escaped (or the list built as elements) | no way out of the `style` attribute |

**Sanitise where the value is drawn, not when the data is fetched.** Only the place that draws a value knows whether it is text or HTML.

**Text is not stripped of tags.** React already escapes text, so stripping adds no safety and would change what the visitor reads (a test pins that the directions "Zeile 1 < 2" show as typed).

## 2. Work
1. **Two components, used by the whole code (owner, 2026-11-28):**
   - `SafeHtml` (`components/ui/SafeHtml.tsx`): takes one HTML string, cleans it with `sanitizeHtml` and draws it. The only file with `dangerouslySetInnerHTML`. It also takes over the link click handling of today's `MultiLangHtml` (internal links through the router, external ones in a new tab), so every piece of API HTML behaves the same.
   - `SafeHtmlMultiLang` (replaces `components/ui/MultiLangHtml.tsx`): picks the language with `getMultilangHtml` (`hooks/useAppTranslations.ts`), then hands the string to `SafeHtml`. Keeps the props `addMissingTranslationInfo` and `replace`. All call sites of `MultiLangHtml` move to it (home page, content pages, location, event, tour, tour stop, tour introduction, accessibility information, quick search, both suggestion forms).
   - **Order inside:** pick the language, clean the API text, *then* add the site's own markup (the "translation missing" notice with its class, and the `replace` values such as the institution-type list with its colour dots). The cleaner drops every attribute, so cleaning after the site's own markup would strip the notice's class and the dots' colours. The site's own markup is therefore built from escaped parts (step 4). FE-5501 and FE-5503 already describe this order.
   - Language picking for multi-language fields is already in one place (`getMultilangValue` / `getMultilangHtml`); this component does not add a second one.
2. **Widen `sanitizeHtml`** to what the rule in `docs/rules/site.md` keeps: add lists (`ul`, `ol`, `li`), headings and `tel:` links. It stays in-house: no DOM, no new dependency (Q1).
3. **Move the sinks** to `SafeHtml`: `components/ui/MultiLangHtml.tsx`, `components/ui/ListedEvent.tsx` (address), `components/modules/event.tsx` (address, directions, organiser).
4. **Institution-type list** in `components/modules/page.tsx`: escape name and colour (or build it as elements).
5. **Lint:** Biome's `noDangerouslySetInnerHtml` on, with one override for `components/ui/SafeHtml.tsx`, so no HTML is drawn outside the two components. If the tooling round (`tooling.md`) has not turned Biome on for all code yet, a hygiene grep does the job until then.
6. **Tests:** the three `[BUG]` tests turn green and lose their `[BUG]` prefix; the entries are deleted. Add unit tests of `sanitizeHtml` for the tags and link schemes the rule names (kept and removed). Screenshots should not change; a changed shot means formatting was lost.

**Not in scope (enough for the threat level):** a check of colour values that React and Chakra draw as props (tour colours: no markup path), a check of the internal menu paths from the settings, replacing the `textarea.innerHTML` decode in `components/ui/ShareIcons.tsx` (a textarea runs no markup), and a test suite of known XSS tricks.

## 3. Rule change (owner decision, edits `docs/rules/site.md` with the code)
The existing rule "HTML from the API is made safe before it is drawn" becomes:

> **Values from the API are drawn safely.** Every value from the API is drawn as text unless the place that draws it shows rich text. Rich text is cleaned before it is drawn, on the server and in the browser: no script, no event-handler attributes, no embedded frames or objects, links only for http, https, mailto and tel (any other link loses its address); paragraphs, line breaks, bold, italics, lists, headings and safe links stay. A link from the API is a link only when it is http, https, mailto or tel, otherwise it is shown as text.

The code rule (all API HTML through `SafeHtml` or `SafeHtmlMultiLang`, no other `dangerouslySetInnerHTML`) goes into `docs/architecture.md`.

## 4. Owner decisions
- **Q1 (answered 2026-11-28):** keep the in-house sanitiser. Measured then: DOMPurify would add about 12 KB gzipped in the browser (in-house: about 3 KB) and, on the server, jsdom (about 30 packages, 24 MB installed, a DOM per render) or a lighter DOM that parses differently from the browser (hydration mismatch).
- **Q2 (answered 2026-11-28):** the API does not clean on save. No monorepo change.

## 5. Not covered
The other open bugs (map, dates, language switch, FE-5601) have other causes.
