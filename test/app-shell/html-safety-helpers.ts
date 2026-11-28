// What the site must not draw from API text: the checks work on the DOM that the site made, never on running a script
// (jsdom does not run event handlers).

/** Hostile rich text as an editor, or a visitor's suggestion, could leave in a field the site draws as HTML. */
export const HOSTILE_HTML =
  '<p>Text<img src=x onerror="alert(1)"><script>alert(2)</script><iframe src="https://example.org"></iframe>' +
  '<object data="https://example.org/x"></object><embed src="https://example.org/y">' +
  '<a href="javascript:alert(3)">js</a><a href="data:text/html,hi">data</a><a href="vbscript:x">vb</a></p>';

/** The formatting editors use: it has to survive the cleaning. */
export const FORMATTED_HTML =
  "<h2>Heading two</h2><h3>Heading three</h3><h4>Heading four</h4>" +
  "<p>Paragraph with <strong>strong text</strong>, <b>bold text</b>, <em>emphasis text</em> and <i>italic text</i>" +
  "<br>after the break.</p><ul><li>bullet item</li></ul><ol><li>numbered item</li></ol>" +
  '<p><a href="https://example.org/page">safe link</a></p>';

const UNSAFE_SCHEME = /^(javascript|data|vbscript):/;
const UNSAFE_TAGS = new Set(["SCRIPT", "IFRAME", "OBJECT", "EMBED"]);

/** Everything unsafe under `root`, as readable strings; an empty list means safe. */
export function unsafeFindings(root: Element): string[] {
  const found: string[] = [];
  for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
    const tag = el.tagName.toLowerCase();
    if (UNSAFE_TAGS.has(el.tagName)) found.push(`<${tag}>`);
    for (const attr of Array.from(el.attributes)) {
      if (/^on/i.test(attr.name)) found.push(`<${tag} ${attr.name}>`);
      // browsers drop tabs, line breaks and leading blanks before they read the scheme
      // biome-ignore lint/suspicious/noControlCharactersInRegex: the control characters are exactly what is stripped
      const value = attr.value.replace(/[\u0000- ]/g, "").toLowerCase();
      if (
        ["href", "src", "data", "action", "formaction", "xlink:href"].includes(
          attr.name
        ) &&
        UNSAFE_SCHEME.test(value)
      ) {
        found.push(`<${tag} ${attr.name}="${attr.value}">`);
      }
    }
  }
  return found;
}

/** The formatting of FORMATTED_HTML found under `root`: the names of what is missing (empty = all there). */
export function missingFormatting(root: Element): string[] {
  const missing: string[] = [];
  for (const sel of [
    "h2",
    "h3",
    "h4",
    "p",
    "strong",
    "b",
    "em",
    "i",
    "br",
    "ul > li",
    "ol > li",
  ]) {
    if (!root.querySelector(sel)) missing.push(sel);
  }
  const link = Array.from(root.querySelectorAll("a")).find(
    (a) => a.textContent === "safe link"
  );
  if (link?.getAttribute("href") !== "https://example.org/page")
    missing.push("a[href=https]");
  return missing;
}
