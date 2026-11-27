// @vitest-environment node
import { describe, expect, it } from "vitest";
import { htmlToString, htmlToTrimmedString } from "~/utils/htmlHelpers";

// The server branch of the helper (no window): cards are rendered on the server first and hydrated in the browser,
// so both branches have to give the same text. The browser branch is in html-helpers.test.ts.

describe("htmlToString, server branch", () => {
  it("has no window here", () => {
    expect(typeof window).toBe("undefined");
  });

  it("leaves plain text as it is and drops the tags", () => {
    expect(htmlToString("Ein Satz ohne Markup.")).toBe("Ein Satz ohne Markup.");
    expect(htmlToString("<p>Ein <strong>Satz</strong></p>")).toBe("Ein Satz");
  });

  it("[BUG] FE-3601 puts one space at every paragraph end and line break", () => {
    expect(htmlToString("<p>Lorem ipsums sit amed.</p><p>Dolor emus temus.</p>")).toBe("Lorem ipsums sit amed. Dolor emus temus.");
    expect(htmlToString("<p>Zeile eins<br>Zeile zwei</p>")).toBe("Zeile eins Zeile zwei");
  });

  it("[BUG] FE-3602 decodes entities the way the browser does", () => {
    expect(htmlToString("<p>Tom &amp; Jerry</p>")).toBe("Tom & Jerry");
    expect(htmlToString("<p>Tom&nbsp;Jerry</p>")).toMatch(/^Tom\sJerry$/);
  });
});

describe("htmlToTrimmedString, server branch", () => {
  it("returns a value that is not a string as it is", () => {
    expect(htmlToTrimmedString(null, 10)).toBeNull();
    expect(htmlToTrimmedString(42, 10)).toBe(42);
  });

  it("cuts a longer text at the limit and keeps the word it ends in", () => {
    const text = `${"a".repeat(195)} abcdefghij klm`;
    expect(htmlToTrimmedString(`<p>${text}</p>`, 200)).toBe(`${"a".repeat(195)} abcdefghij`);
  });

  it("[BUG] FE-3601 keeps a space between the paragraphs of the cut text", () => {
    expect(htmlToTrimmedString("<p>Lorem ipsums sit amed.</p><p>Dolor emus temus.</p>", 200)).toBe("Lorem ipsums sit amed. Dolor emus temus.");
  });

  it("[BUG] FE-3603 cuts a text with a line break before the limit at the limit", () => {
    const text = `${"a".repeat(100)}\n${"b ".repeat(100)}`;
    const cut = htmlToTrimmedString(text, 200) as string;
    expect(cut.length).toBeLessThanOrEqual(200);
  });
});
