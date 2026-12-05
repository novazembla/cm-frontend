import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  isBlankHtml,
  looksLikeHtml,
  sanitizeHtml,
} from "~/utils/sanitizeHtml";

const LINK = 'target="_blank" rel="noopener noreferrer nofollow"';

describe("sanitizeHtml: what stays", () => {
  it("keeps paragraphs, line breaks, bold and italics, and writes the tags in lower case", () => {
    expect(
      sanitizeHtml(
        "<P>a<BR/>b <B>fett</B> <Strong>stark</Strong> <i>kursiv</i> <EM>em</EM></P>"
      )
    ).toBe(
      "<p>a<br>b <b>fett</b> <strong>stark</strong> <i>kursiv</i> <em>em</em></p>"
    );
  });

  it("keeps lists and the headings h2 to h6", () => {
    expect(
      sanitizeHtml(
        '<h2 class="x">a</h2><h3>b</h3><h4>c</h4><h5>d</h5><h6>e</h6><ul><li>f</li></ul><ol><li onclick="x">g</li></ol>'
      )
    ).toBe(
      "<h2>a</h2><h3>b</h3><h4>c</h4><h5>d</h5><h6>e</h6><ul><li>f</li></ul><ol><li>g</li></ol>"
    );
  });

  it("keeps a block quote, without its attributes", () => {
    expect(
      sanitizeHtml(
        '<blockquote cite="x" style="y"><p>„Kultur gehört allen.“</p></blockquote>'
      )
    ).toBe("<blockquote><p>„Kultur gehört allen.“</p></blockquote>");
  });

  it("removes a first-level heading (the page has its own) and keeps its text", () => {
    expect(sanitizeHtml("<h1>Titel</h1>")).toBe("Titel");
  });

  it.each([
    ["http://example.org/a?x=1&amp;y=2", "http://example.org/a?x=1&amp;y=2"],
    ["https://example.org", "https://example.org"],
    ["HTTPS://Example.org", "HTTPS://Example.org"],
  ])(
    "keeps a link to %s, opened as the site opens external links",
    (href, written) => {
      expect(sanitizeHtml(`<a href="${href}">Karte</a>`)).toBe(
        `<a href="${written}" ${LINK}>Karte</a>`
      );
    }
  );

  it("keeps nested allowed tags", () => {
    expect(
      sanitizeHtml('<p><b>a <i>b <a href="https://e.org">c</a></i></b></p>')
    ).toBe(`<p><b>a <i>b <a href="https://e.org" ${LINK}>c</a></i></b></p>`);
  });

  it("keeps text with umlauts and entities as it is", () => {
    expect(
      sanitizeHtml("<p>Schillingstra&szlig;e &amp; Hof, Ab hier</p>")
    ).toBe("<p>Schillingstra&szlig;e &amp; Hof, Ab hier</p>");
  });

  it("gives an empty text for anything that is not a string", () => {
    expect(sanitizeHtml(null)).toBe("");
    expect(sanitizeHtml(undefined)).toBe("");
    expect(sanitizeHtml(42)).toBe("");
  });
});

describe("sanitizeHtml: attributes", () => {
  it("drops every attribute of the allowed tags except the address of a link", () => {
    const out = sanitizeHtml(
      '<p class="x" id="y" style="color:red" onclick="alert(1)" data-a="b">a</p><b onmouseover=alert(1) style="x">b</b><i title="t">c</i><br class="z" onclick="x">'
    );
    expect(out).toBe("<p>a</p><b>b</b><i>c</i><br>");
  });

  it("writes its own target and rel on a link and drops the given ones, the style and the handlers", () => {
    const out = sanitizeHtml(
      '<a href="https://e.org" target="_self" rel="opener" class="c" style="x" onclick="alert(1)" download>t</a>'
    );
    expect(out).toBe(`<a href="https://e.org" ${LINK}>t</a>`);
  });

  it("uses the first href when there are two", () => {
    expect(
      sanitizeHtml('<a href="javascript:alert(1)" href="https://e.org">t</a>')
    ).toBe("t");
    expect(
      sanitizeHtml('<a href="https://e.org" href="javascript:alert(1)">t</a>')
    ).toBe(`<a href="https://e.org" ${LINK}>t</a>`);
  });

  it("does not end a tag at a > inside a quoted value", () => {
    expect(
      sanitizeHtml('<a title="1 > 0" onclick="x" href="https://e.org">t</a>')
    ).toBe(`<a href="https://e.org" ${LINK}>t</a>`);
    expect(sanitizeHtml("<p title='<img src=x onerror=alert(1)>'>t</p>")).toBe(
      "<p>t</p>"
    );
  });

  it("escapes quotes in the written address, so it cannot leave the attribute", () => {
    const out = sanitizeHtml(
      `<a href='https://e.org/"onmouseover="alert(1)'>t</a>`
    );
    expect(out).toBe(
      `<a href="https://e.org/&quot;onmouseover=&quot;alert(1)" ${LINK}>t</a>`
    );
  });

  it("accepts an unquoted address", () => {
    expect(sanitizeHtml("<a href=https://e.org>t</a>")).toBe(
      `<a href="https://e.org" ${LINK}>t</a>`
    );
  });
});

describe("sanitizeHtml: links with an address that is not allowed lose it", () => {
  it.each([
    ["javascript", "javascript:alert(1)"],
    ["mixed case", "JaVaScRiPt:alert(1)"],
    ["data", "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=="],
    ["vbscript", "vbscript:msgbox(1)"],
    ["scheme-less", "//evil.example/x"],
    ["no address", ""],
    ["leading space and tab inside", "  java\tscript:alert(1)"],
    ["a line break inside", "java\nscript:alert(1)"],
    ["control character first", "\u0001javascript:alert(1)"],
    ["decimal entity", "&#106;avascript:alert(1)"],
    [
      "decimal entities for all",
      "&#106;&#97;&#118;&#97;&#115;&#99;&#114;&#105;&#112;&#116;&#58;alert(1)",
    ],
    ["hex entity", "&#x6A;avascript:alert(1)"],
    ["entity for the colon", "javascript&#58;alert(1)"],
    ["named entity for the colon", "javascript&colon;alert(1)"],
    ["entity for a tab", "java&#9;script:alert(1)"],
    ["entity for a line break", "java&#10;script:alert(1)"],
    ["entity without semicolon", "&#106avascript:alert(1)"],
  ])("%s", (_name, href) => {
    const out = sanitizeHtml(`<a href="${href}">Text</a>`);
    expect(out).toBe("Text");
    expect(out.toLowerCase()).not.toContain("href");
    expect(out.toLowerCase()).not.toContain("javascript");
  });

  it.each(["mailto:info@example.org", "tel:+49301234567"])(
    "keeps a link to %s without a new-tab target",
    (href) => {
      expect(sanitizeHtml(`<a href="${href}">Kontakt</a>`)).toBe(
        `<a href="${href}">Kontakt</a>`
      );
    }
  );

  it("keeps a path on the site, without a new tab, and drops other kinds of address", () => {
    expect(sanitizeHtml('<a href="/ort/abc?x=1#y">Ort</a>')).toBe(
      '<a href="/ort/abc?x=1#y">Ort</a>'
    );
    expect(sanitizeHtml('<a href="//evil.example/x">t</a>')).toBe("t");
    expect(sanitizeHtml('<a href="/\\evil.example/x">t</a>')).toBe("t");
    expect(sanitizeHtml('<a href="javascript:alert(1)">t</a>')).toBe("t");
    expect(sanitizeHtml('<a href="ort/abc">t</a>')).toBe("t");
  });

  it("removes an anchor without href but keeps its text", () => {
    expect(sanitizeHtml('<a name="x">Text</a>')).toBe("Text");
  });

  it("keeps the text of a link inside a link and has one link only", () => {
    expect(
      sanitizeHtml(
        '<a href="https://a.org">x<a href="https://b.org">y</a>z</a>'
      )
    ).toBe(`<a href="https://a.org" ${LINK}>xyz</a>`);
  });
});

describe("sanitizeHtml: hostile markup", () => {
  it("removes a script with its content", () => {
    expect(sanitizeHtml("<p>a</p><script>alert(1)</script><p>b</p>")).toBe(
      "<p>a</p><p>b</p>"
    );
    expect(sanitizeHtml("a<SCRIPT type='x'>alert(1)</SCRIPT >b")).toBe("ab");
  });

  it("removes a script without a closing tag together with everything after it", () => {
    expect(sanitizeHtml("<p>a</p><script>alert(1)")).toBe("<p>a</p>");
  });

  it("removes style, iframe, object, embed, noscript, template, textarea and title with their content", () => {
    for (const name of [
      "style",
      "iframe",
      "object",
      "embed",
      "noscript",
      "template",
      "textarea",
      "title",
    ]) {
      expect(sanitizeHtml(`a<${name} src="x">PAYLOAD</${name}>b`)).toBe("ab");
    }
  });

  // embed and frame are void elements in HTML: a browser ends them at their own tag, so the text after them is text
  it("a void embed or frame without a closing tag is removed alone and the text after it stays", () => {
    expect(sanitizeHtml('<p>a</p><embed src="video.swf"><p>b</p>')).toBe(
      "<p>a</p><p>b</p>"
    );
    expect(sanitizeHtml('<p>a</p><frame src="x"><p>b</p>')).toBe(
      "<p>a</p><p>b</p>"
    );
  });

  it("removes a self-closed embed or frame alone and keeps the text after it", () => {
    expect(sanitizeHtml('a<embed src="x" />b')).toBe("ab");
    expect(sanitizeHtml('a<frame src="x"/>b')).toBe("ab");
    expect(sanitizeHtml('<p>a</p><embed src="x"/><p>b</p>')).toBe(
      "<p>a</p><p>b</p>"
    );
  });

  it("removes an embed or frame with a closing tag together with what lies between the tags", () => {
    expect(sanitizeHtml('a<embed src="x">PAYLOAD</embed>b')).toBe("ab");
    expect(sanitizeHtml('a<frame src="x">PAYLOAD</frame>b')).toBe("ab");
  });

  it("keeps the text after an embed or frame without a closing tag in a paragraph", () => {
    expect(sanitizeHtml('<p>a<embed src="x">b</p>')).toBe("<p>ab</p>");
    expect(sanitizeHtml('<p>a<frame src="x">b</p>')).toBe("<p>ab</p>");
  });

  it("an embed without a closing tag before a later closed one is removed up to that closing tag", () => {
    expect(sanitizeHtml("<embed src=a><p>keep</p><embed>X</embed>")).toBe("");
  });

  it("removes svg and math with their content, also with a handler", () => {
    expect(
      sanitizeHtml("a<svg onload=alert(1)><script>alert(2)</script></svg>b")
    ).toBe("ab");
    expect(sanitizeHtml("a<math><mi>x</mi></math>b")).toBe("ab");
    expect(sanitizeHtml("<svg/onload=alert(1)>")).toBe("");
  });

  it("removes an image with its handler", () => {
    expect(sanitizeHtml('<img src=x onerror="alert(1)">Text')).toBe("Text");
    expect(sanitizeHtml("<img src=x onerror=alert(1)//>Text")).toBe("Text");
  });

  it("unwraps other tags to their text", () => {
    expect(
      sanitizeHtml(
        '<div class="a"><span style="x">a</span> <h1>b</h1><table><tr><td>c</td></tr></table><u>d</u></div>'
      )
    ).toBe("a bcd");
  });

  it("removes comments, doctype and processing instructions", () => {
    expect(
      sanitizeHtml(
        "a<!-- <script>alert(1)</script> -->b<!DOCTYPE html>c<?php x ?>d"
      )
    ).toBe("abcd");
    expect(sanitizeHtml("a<!-- never closed <script>alert(1)</script>")).toBe(
      "a"
    );
  });

  it("does not let a broken tag name build a tag", () => {
    const out = sanitizeHtml("<scr<script>ipt>alert(1)</scr</script>ipt>");
    expect(out).not.toContain("<script");
    expect(out).not.toContain("<");
  });

  it("writes a lone < and > as text", () => {
    expect(sanitizeHtml("1 < 2 and 3 > 2")).toBe("1 &lt; 2 and 3 &gt; 2");
    expect(sanitizeHtml("<")).toBe("&lt;");
    expect(sanitizeHtml("<3 <")).toBe("&lt;3 &lt;");
  });

  it("shows entity-encoded tags as text, not as tags", () => {
    expect(sanitizeHtml("&lt;script&gt;alert(1)&lt;/script&gt;")).toBe(
      "&lt;script&gt;alert(1)&lt;/script&gt;"
    );
  });

  it("treats an unfinished tag as text and writes no tag from it", () => {
    expect(sanitizeHtml('<p>a</p><a href="https://e.org')).toBe(
      '<p>a</p>&lt;a href="https://e.org'
    );
    expect(sanitizeHtml("<img src=x onerror=alert(1)")).toBe(
      "&lt;img src=x onerror=alert(1)"
    );
    expect(sanitizeHtml("<p>a</p><b")).toBe("<p>a</p>&lt;b");
  });

  it("never leaves a tag, an attribute or a handler outside the allow-list in the result", () => {
    const hostile = [
      "<img src=x onerror=alert(1)>",
      '<body onload="alert(1)">',
      '<a href="x" onfocus=alert(1) autofocus>t</a>',
      '<p style="background:url(javascript:alert(1))">t</p>',
      "<form action=javascript:alert(1)><button>t</button></form>",
      "<input onfocus=alert(1) autofocus>",
      '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
      '<link rel=stylesheet href="javascript:alert(1)">',
      '<base href="javascript:alert(1)//">',
      "<details open ontoggle=alert(1)>t</details>",
      "<p/onclick=alert(1)>t</p>",
      "<a\nhref\n=\n'javascript:alert(1)'>t</a>",
    ].join("");
    const out = sanitizeHtml(hostile);
    const tags = [...out.matchAll(/<\/?([a-z0-9]+)([^>]*)>/gi)];
    for (const [, name, rest] of tags) {
      expect(["p", "br", "b", "strong", "i", "em", "a"]).toContain(name);
      expect(rest).not.toMatch(/\bon[a-z]+=/i);
    }
    expect(out.toLowerCase()).not.toContain("javascript");
  });
});

describe("sanitizeHtml: broken nesting", () => {
  it("closes what stays open", () => {
    expect(sanitizeHtml("<p><b>a <i>b")).toBe("<p><b>a <i>b</i></b></p>");
  });

  it("closes inner tags when an outer one is closed", () => {
    expect(sanitizeHtml("<b><i>a</b>b</i>")).toBe("<b><i>a</i></b>b");
  });

  it("ignores a closing tag that was never opened", () => {
    expect(sanitizeHtml("a</b></p></a></br>b")).toBe("ab");
  });

  it("is stable: cleaning the result again changes nothing", () => {
    const once = sanitizeHtml(
      '<p onclick="x"><b>a<a href="https://e.org/?a=1&amp;b=2">l</a><br>1 < 2'
    );
    expect(sanitizeHtml(once)).toBe(once);
  });
});

describe("isBlankHtml and looksLikeHtml", () => {
  it.each([
    "",
    "<p></p>",
    "<p> </p>",
    "<p><br></p>",
    "<p>&nbsp;</p><p>\n</p>",
    "<b></b>",
  ])("%j shows nothing", (html) => {
    expect(isBlankHtml(sanitizeHtml(html))).toBe(true);
  });

  it("the markup of a removed element does not count as text", () => {
    expect(isBlankHtml(sanitizeHtml("<p><script>alert(1)</script></p>"))).toBe(
      true
    );
  });

  it.each(["<p>a</p>", "<p>0</p>", "a<br>"])("%j shows something", (html) => {
    expect(isBlankHtml(sanitizeHtml(html))).toBe(false);
  });

  it("tells HTML from plain text", () => {
    expect(looksLikeHtml("<p>a</p>")).toBe(true);
    expect(looksLikeHtml("a<br>b")).toBe(true);
    expect(looksLikeHtml("<!-- x -->")).toBe(true);
    expect(looksLikeHtml("Zeile eins\nZeile zwei")).toBe(false);
    expect(looksLikeHtml("a < b and 3 > 2, <3")).toBe(false);
    expect(looksLikeHtml("Tom & Jerry")).toBe(false);
  });
});

describe("sanitizeHtml: hostile sizes and characters", () => {
  const timed = (html: string) => {
    const start = performance.now();
    const out = sanitizeHtml(html);
    return { out, ms: performance.now() - start };
  };
  const safe = (out: string) => {
    for (const [, name] of out.matchAll(/<\/?([a-z0-9]+)[^>]*>/gi)) {
      expect(["p", "br", "b", "strong", "i", "em", "a"]).toContain(name);
    }
  };

  it("deeply opened tags and many closing tags take linear time and the open depth is capped", () => {
    const { out, ms } = timed("<b>".repeat(60000) + "</p>".repeat(60000));
    expect(ms).toBeLessThan(200);
    expect(out.match(/<b>/g)).toHaveLength(32);
    expect(out.match(/<\/b>/g)).toHaveLength(32);
    safe(out);
  });

  it("many unterminated tags take linear time and are shown as text", () => {
    for (const input of [
      "<a ".repeat(20000),
      "<x/".repeat(30000),
      '<a x="'.repeat(20000),
      "<a x=".repeat(20000),
    ]) {
      const { out, ms } = timed(input);
      expect(ms).toBeLessThan(200);
      expect(out).not.toMatch(/<[a-z]/i);
    }
  });

  it("many embeds or frames without a closing tag take linear time and are removed alone", () => {
    for (const name of ["embed", "frame"]) {
      const { out, ms } = timed(`<${name}>`.repeat(40000) + "text");
      expect(ms).toBeLessThan(200);
      expect(out).toBe("text");
    }
  });

  it("many tags that all end at one far > take linear time", () => {
    const { ms } = timed("<a x='".repeat(10000) + ">");
    expect(ms).toBeLessThan(200);
  });

  it("a depth beyond the cap keeps the output balanced and the text", () => {
    const out = sanitizeHtml("<i>".repeat(40) + "Text" + "</i>".repeat(40));
    expect(out).toBe("<i>".repeat(32) + "Text" + "</i>".repeat(32));
  });

  it("a tag longer than the bound is text", () => {
    const out = sanitizeHtml(`<p title="${"x".repeat(3000)}">a</p>`);
    expect(out).not.toMatch(/<p /);
    expect(out).toContain("a");
  });

  it("removes NUL characters and writes one kind of line break", () => {
    expect(sanitizeHtml("a\0b\r\nc\rd\ne")).toBe("ab\nc\nd\ne");
    expect(sanitizeHtml('<a href="java\0script:alert(1)">t</a>')).toBe("t");
  });
});

describe("sanitizeHtml: escaping for the site's own markup", () => {
  it("escapeHtml makes text safe inside markup and inside a quoted attribute", () => {
    expect(escapeHtml(`<img src=x onerror="a">&'`)).toBe(
      "&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;"
    );
  });
});
