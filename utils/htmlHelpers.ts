// The Latin-1 names (U+00A0 to U+00FF, in order) and the common typographic ones. Unknown names stay as written.
const LATIN1_NAMES =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml".split(
    " "
  );
const NAMED_ENTITIES: Record<string, string> = {
  ...Object.fromEntries(
    LATIN1_NAMES.map((name, i) => [name, String.fromCharCode(0xa0 + i)])
  ),
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  ensp: "\u2002",
  emsp: "\u2003",
  thinsp: "\u2009",
  zwnj: "\u200c",
  zwj: "\u200d",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  lsaquo: "‹",
  rsaquo: "›",
  bull: "•",
  dagger: "†",
  Dagger: "‡",
  permil: "‰",
  prime: "′",
  Prime: "″",
  euro: "€",
  trade: "™",
  larr: "←",
  rarr: "→",
  uarr: "↑",
  darr: "↓",
  harr: "↔",
  minus: "−",
  ne: "≠",
  le: "≤",
  ge: "≥",
  asymp: "≈",
  infin: "∞",
  OElig: "Œ",
  oelig: "œ",
  Scaron: "Š",
  scaron: "š",
  Yuml: "Ÿ",
  fnof: "ƒ",
  circ: "ˆ",
  tilde: "˜",
};

// One pass, so "&amp;lt;" becomes "&lt;" and not "<". Unknown names stay as they are.
export const decodeEntities = (str: string): string =>
  str.replace(
    /&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z][A-Za-z0-9]*));/g,
    (match, dec, hex, name) => {
      if (name) return NAMED_ENTITIES[name] ?? match;
      const code = dec ? parseInt(dec, 10) : parseInt(hex, 16);
      if (code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff))
        return match;
      return String.fromCodePoint(code);
    }
  );

const LINE_BREAK = /<br(?:\s[^>]*)?\/?>/gi;
const BLOCK_END =
  /<\/(?:p|div|li|h[1-6]|blockquote|ul|ol|td|th|tr|dd|dt)\s*>/gi;
// A block that starts right after text (a nested list, a list after a sentence) is a break too, for the one-line text.
const BLOCK_START =
  /<(?:p|div|li|h[1-6]|blockquote|ul|ol|td|th|tr|dd|dt)(?:\s[^>]*)?>/gi;
const PARAGRAPH_END = /<\/p\s*>/gi;
const TAG = /<!--[\s\S]*?-->|<\/?[A-Za-z][^>]*>/g;

// One string implementation for the server and the browser, so the text rendered on the server is the text the browser
// hydrates. With `lineBreaks` a <br> becomes "\n" and a paragraph end "\n\n" and the whitespace is left alone (the
// meta description); without it every block end and <br> becomes one space and the whitespace is collapsed (cards).
const stripHtml = (html: string, lineBreaks: boolean): string => {
  let out = html;
  if (lineBreaks) {
    out = out.replace(LINE_BREAK, "\n").replace(PARAGRAPH_END, "\n\n");
  }
  out = out.replace(LINE_BREAK, " ").replace(BLOCK_END, " ");
  if (!lineBreaks) out = out.replace(BLOCK_START, " ");
  out = decodeEntities(out.replace(TAG, ""));
  return lineBreaks ? out : out.replace(/\s+/g, " ").trim();
};

export const htmlToString = (html: string): string | null => {
  try {
    return stripHtml(html, false);
  } catch (err) {
    return "";
  }
};

export const htmlToText = (str: string) => stripHtml(str, true).trim();

export const convertToHtml = (str: string) => {
  let out = str.replace(/\r\n/g, "\n");
  out = out.replace(/\r/g, "\n");

  return (
    "<p>" + out.replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>") + "</p>"
  );
};

export const isEmptyHtml = (html: string, fast?: boolean) => {
  if (!html) return true;

  if (typeof html !== "string") return true;

  if (html.length === 0) return true;

  try {
    if (typeof DOMParser !== "undefined" && !fast) {
      const dom = new DOMParser().parseFromString(html ?? "", "text/html");
      return (dom?.body?.textContent ?? "").trim().length === 0;
    } else {
      return html.replace(/(<([^>]+)>)/gi, "").trim().length === 0;
    }
  } catch (err) {
    // Markup that cannot be read counts as empty.
  }
  return true;
};

// Cuts at the limit and keeps the word the limit stands in.
const cutAtWord = (str: string, length: number) => {
  if (str.length <= length) return str;
  const end = str.slice(length).search(/\s/);
  return end === -1 ? str : str.slice(0, length + end);
};

export const htmlToTrimmedString = (val: any, length: number) => {
  if (typeof val !== "string") return val;

  return cutAtWord(htmlToString(val) ?? "", length);
};

// The text of a meta description already holds its line breaks from htmlToText, which the whitespace collapse of
// htmlToTrimmedString would flatten.
const trimMetaText = (text: string) => {
  try {
    return cutAtWord(stripHtml(text, true), 300);
  } catch (err) {
    return "";
  }
};

export const getMetaDescriptionContent = (desc: string, fallback?: string) => {
  if (desc && desc.trim()) {
    const parsedDesc = htmlToText(desc);
    if (parsedDesc?.length > 300) {
      const out = trimMetaText(parsedDesc).split(" ");

      if (out?.length > 1) {
        out[out?.length - 1] = "...";
        return out.join(" ");
      }

      return out.join(" ");
    }
    return parsedDesc;
  }

  if (fallback && fallback.trim()) {
    const out = trimMetaText(htmlToText(fallback)).split(" ");

    if (out?.length > 1) {
      out[out?.length - 1] = "...";
      return out.join(" ");
    }

    return out.join(" ");
  }

  return "";
};
