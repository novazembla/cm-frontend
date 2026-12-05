import { describe, expect, it } from "vitest";
import {
  getMetaDescriptionContent,
  htmlToString,
  htmlToText,
  htmlToTrimmedString,
} from "~/utils/htmlHelpers";

// The function is typed for strings; the cases here give it what an untyped source could, so the call goes around the
// parameter type.
const trimmedOf = (value: unknown): unknown =>
  Reflect.apply(htmlToTrimmedString, undefined, [value, 10]);

// The helper behind every page's meta description: HTML in, plain text with line breaks out.

describe("htmlToText", () => {
  it("turns one paragraph and one line break into text", () => {
    expect(htmlToText("<p>Eins<br>zwei</p>")).toBe("Eins\nzwei");
  });

  it("turns every paragraph end and every line break into a line break, not only the first", () => {
    expect(htmlToText("<p>Eins</p><p>Zwei</p><p>Drei</p>")).toBe(
      "Eins\n\nZwei\n\nDrei"
    );
    expect(htmlToText("<p>a<br>b<br>c<br/>d</p>")).toBe("a\nb\nc\nd");
  });
});

describe("getMetaDescriptionContent", () => {
  it("builds the description of a text with several paragraphs without leftover markers", () => {
    const text = getMetaDescriptionContent(
      "",
      "<p>Erster Absatz.</p><p>Zweiter Absatz.</p><p>Dritter Absatz.</p>"
    );
    expect(text).not.toMatch(/PPPPPP|BBBRRR/);
  });
});

// htmlToString and htmlToTrimmedString (card text, tour teaser): the browser branch, which reads the text of a DOM
// element. The server branch (no window) is in html-helpers-server.test.ts.

describe("htmlToString, browser branch", () => {
  it("leaves plain text as it is", () => {
    expect(htmlToString("Ein Satz ohne Markup.")).toBe("Ein Satz ohne Markup.");
  });

  it("drops the tags and decodes the entities", () => {
    expect(htmlToString("<p>Tom &amp; <strong>Jerry</strong></p>")).toBe(
      "Tom & Jerry"
    );
  });

  it("puts one space at every paragraph end and line break", () => {
    expect(
      htmlToString("<p>Lorem ipsums sit amed.</p><p>Dolor emus temus.</p>")
    ).toBe("Lorem ipsums sit amed. Dolor emus temus.");
    expect(htmlToString("<p>Zeile eins<br>Zeile zwei</p>")).toBe(
      "Zeile eins Zeile zwei"
    );
  });
});

describe("htmlToTrimmedString, browser branch", () => {
  it("returns a value that is not a string as it is", () => {
    expect(trimmedOf(null)).toBeNull();
    expect(trimmedOf(undefined)).toBeUndefined();
    expect(trimmedOf(42)).toBe(42);
  });

  it("leaves a text within the limit unchanged", () => {
    expect(htmlToTrimmedString("<p>Kurzer Text</p>", 200)).toBe("Kurzer Text");
  });

  it("cuts a longer text at the limit and keeps the word it ends in", () => {
    const text = `${"a".repeat(195)} abcdefghij klm`;
    expect(htmlToTrimmedString(`<p>${text}</p>`, 200)).toBe(
      `${"a".repeat(195)} abcdefghij`
    );
  });

  it("keeps a space between the paragraphs of the cut text", () => {
    expect(
      htmlToTrimmedString(
        "<p>Lorem ipsums sit amed.</p><p>Dolor emus temus.</p>",
        200
      )
    ).toBe("Lorem ipsums sit amed. Dolor emus temus.");
  });

  it("cuts a text with a line break before the limit at the limit", () => {
    const text = `${"a".repeat(100)}\n${"b ".repeat(100)}`;
    const cut = htmlToTrimmedString(text, 200) as string;
    expect(cut.length).toBeLessThanOrEqual(200);
  });
});
