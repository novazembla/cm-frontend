import { describe, expect, it } from "vitest";
import { getMetaDescriptionContent, htmlToText } from "~/utils/htmlHelpers";

// The helper behind every page's meta description: HTML in, plain text with line breaks out.

describe("htmlToText", () => {
  it("turns one paragraph and one line break into text", () => {
    expect(htmlToText("<p>Eins<br>zwei</p>")).toBe("Eins\nzwei");
  });

  it("[BUG] FE-3501 turns every paragraph end and every line break into a line break, not only the first", () => {
    expect(htmlToText("<p>Eins</p><p>Zwei</p><p>Drei</p>")).toBe("Eins\n\nZwei\n\nDrei");
    expect(htmlToText("<p>a<br>b<br>c<br/>d</p>")).toBe("a\nb\nc\nd");
  });
});

describe("getMetaDescriptionContent", () => {
  it("[BUG] FE-3501 builds the description of a text with several paragraphs without leftover markers", () => {
    const text = getMetaDescriptionContent("", "<p>Erster Absatz.</p><p>Zweiter Absatz.</p><p>Dritter Absatz.</p>");
    expect(text).not.toMatch(/PPPPPP|BBBRRR/);
  });
});
