import { decodeEntities } from "./htmlHelpers";

// An allow-list cleaner for the small rich text of fields like an event's directions. It reads the text itself and
// writes new HTML from the parts it accepts, so nothing of the input is passed on unchecked. It needs no DOM, so the
// server renders the same string the browser hydrates.
//
// Kept: p, br, b, strong, i, em, ul, ol, li, blockquote, the headings h2 to h6 and a (with an http, https, mailto or tel address,
// or a path on the site). The page has its own h1, so an h1 of the editors is not kept. Every other tag is removed and its text stays; script, style, frames, objects and the like are removed with their content. All other attributes go.

const KEPT_TAGS = new Set([
  "p",
  "br",
  "b",
  "strong",
  "i",
  "em",
  "ul",
  "ol",
  "li",
  "blockquote",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "a",
]);
const VOID_TAGS = new Set(["br"]);
// Elements that have no closing tag in HTML: without one (or when self-closed) only the tag itself is removed.
const DROPPED_VOID = new Set(["embed", "frame"]);
// Elements whose content is code or markup, not text for the reader.
const DROPPED_WITH_CONTENT = new Set([
  "script",
  "style",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "noscript",
  "noembed",
  "noframes",
  "template",
  "textarea",
  "title",
  "head",
  "svg",
  "math",
]);
// Bounds that keep the work linear in the length of the text: a tag longer than this is not a tag, and kept tags open
// deeper than this are not nested further (their closing tags then find nothing to close and are ignored).
const MAX_TAG_LENGTH = 2048;
const MAX_OPEN_TAGS = 32;
const LINK_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];

// Escapes text that is not HTML (a name, a colour) so that it can be put into markup the site builds itself.
export const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const escapeText = (text: string) =>
  text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttribute = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

// The address of a link (an absolute address with an allowed scheme, or a path on the site), or null. Browsers ignore tabs and line breaks inside an address and trim control characters
// at its ends, so those are removed first and the checked value is the one that is written.
const safeLinkTarget = (raw: string): string | null => {
  const value = decodeEntities(raw)
    .replace(/[\t\n\r]/g, "")
    // biome-ignore lint/suspicious/noControlCharactersInRegex: the control characters are what is removed
    .replace(/^[\u0000- ]+|[\u0000- ]+$/g, "")
    .replace(/ /g, "%20");
  if (!value) return null;
  // a path on the site: one slash first, not "//" (another host) and not "/\" (read as "//" by browsers)
  if (value[0] === "/")
    return value[1] === "/" || value[1] === "\\" ? null : value;
  try {
    return LINK_PROTOCOLS.includes(new URL(value).protocol) ? value : null;
  } catch {
    return null;
  }
};

const isSpace = (ch: string) =>
  ch === " " || ch === "\n" || ch === "\t" || ch === "\f" || ch === "\r";

const TOO_LONG = "too long";
type TOO_LONG = typeof TOO_LONG;
type Ends = { lastGt: number; lastDouble: number; lastSingle: number };

type Tag = {
  name: string;
  closing: boolean;
  selfClosing: boolean;
  href: string | null;
  end: number;
};

// Reads the tag that starts at `start` (a "<"). Quoted attribute values may hold ">". Returns null when it is not a
// tag or has no end, so the "<" is then text.
const readTag = (
  html: string,
  start: number,
  ends: Ends
): Tag | TOO_LONG | null => {
  // no ">" after the start: no tag can end here, and neither can any later one
  if (start > ends.lastGt) return null;
  const head = /^<(\/?)([A-Za-z][^\s/>]*)/.exec(html.slice(start, start + 200));
  if (!head) return null;

  let i = start + head[0].length;
  let href: string | null = null;
  // a tag that is still open at the limit is not read further: the caller takes that stretch as text
  const limit = Math.min(html.length, start + MAX_TAG_LENGTH);
  while (i < limit) {
    const ch = html[i];
    if (ch === ">") {
      return {
        name: head[2].toLowerCase(),
        closing: head[1] === "/",
        selfClosing: html[i - 1] === "/",
        href,
        end: i + 1,
      };
    }
    if (isSpace(ch) || ch === "/") {
      i++;
      continue;
    }
    // an attribute: name, then optionally "=" and a quoted or bare value
    const nameStart = i;
    while (
      i < limit &&
      !(
        isSpace(html[i]) ||
        html[i] === "/" ||
        html[i] === ">" ||
        html[i] === "="
      )
    )
      i++;
    // a stray "=" at the start of a name is part of the name, as in browsers
    if (i === nameStart) i++;
    const attrName = html.slice(nameStart, i).toLowerCase();
    let j = i;
    while (j < limit && isSpace(html[j])) j++;
    let value: string | null = null;
    if (html[j] === "=") {
      j++;
      while (j < limit && isSpace(html[j])) j++;
      const quote = html[j];
      if (quote === '"' || quote === "'") {
        if (j > (quote === '"' ? ends.lastDouble : ends.lastSingle))
          return null;
        const close = html.indexOf(quote, j + 1);
        if (close === -1) return null;
        if (close >= limit) return TOO_LONG;
        value = html.slice(j + 1, close);
        i = close + 1;
      } else {
        const valueStart = j;
        while (j < limit && !(isSpace(html[j]) || html[j] === ">")) j++;
        value = html.slice(valueStart, j);
        i = j;
      }
    }
    // the first one wins, as in browsers
    if (attrName === "href" && href === null && value !== null) href = value;
  }
  return limit < html.length ? TOO_LONG : null;
};

// The end of an element that is removed with its content: after the closing tag, or the end of the text when it has none.
// An element that may stand without a closing tag ends at its own tag then, and so does a self-closed one.
const skipContent = (
  html: string,
  from: number,
  name: string,
  selfClosing: boolean,
  noClosingFrom: Map<string, number>
): number => {
  const alone = DROPPED_VOID.has(name);
  if (alone && selfClosing) return from;
  // a search that found no closing tag holds for every later start too: it is not repeated, so many unclosed tags stay linear
  if (from >= (noClosingFrom.get(name) ?? Number.POSITIVE_INFINITY))
    return alone ? from : html.length;
  const closing = new RegExp(`</${name}(?=[\\s/>])`, "gi");
  closing.lastIndex = from;
  const found = closing.exec(html);
  if (!found) {
    noClosingFrom.set(name, from);
    return alone ? from : html.length;
  }
  const end = html.indexOf(">", found.index);
  return end === -1 ? html.length : end + 1;
};

export const sanitizeHtml = (input: unknown): string => {
  if (typeof input !== "string") return "";

  // No NUL characters and one kind of line break, so the server and the browser read the same text.
  const html = input.split("\0").join("").replace(/\r\n?/g, "\n");
  const ends: Ends = {
    lastGt: html.lastIndexOf(">"),
    lastDouble: html.lastIndexOf('"'),
    lastSingle: html.lastIndexOf("'"),
  };

  let out = "";
  const open: string[] = [];
  // links removed because they sit inside a link: their closing tags are removed too
  let removedLinks = 0;
  let i = 0;
  const noClosingFrom = new Map<string, number>();

  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) {
      out += escapeText(html.slice(i));
      break;
    }
    out += escapeText(html.slice(i, lt));

    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    // doctype, processing instruction, CDATA: dropped up to the next ">"
    if (/^<[!?]/.test(html.slice(lt, lt + 2))) {
      const end = html.indexOf(">", lt);
      i = end === -1 ? html.length : end + 1;
      continue;
    }

    const tag = readTag(html, lt, ends);
    if (tag === TOO_LONG) {
      const stop = Math.min(html.length, lt + MAX_TAG_LENGTH);
      out += escapeText(html.slice(lt, stop));
      i = stop;
      continue;
    }
    if (!tag) {
      out += "&lt;";
      i = lt + 1;
      continue;
    }
    i = tag.end;

    if (DROPPED_WITH_CONTENT.has(tag.name)) {
      if (!tag.closing)
        i = skipContent(html, i, tag.name, tag.selfClosing, noClosingFrom);
      continue;
    }
    if (!KEPT_TAGS.has(tag.name)) continue;

    if (tag.closing) {
      if (VOID_TAGS.has(tag.name)) continue;
      if (tag.name === "a" && removedLinks > 0) {
        removedLinks--;
        continue;
      }
      const at = open.lastIndexOf(tag.name);
      if (at === -1) continue;
      // close what is still open inside it, so the result stays nested
      while (open.length > at) out += `</${open.pop()}>`;
      continue;
    }

    if (VOID_TAGS.has(tag.name)) {
      out += "<br>";
      continue;
    }
    if (tag.name === "a") {
      // a link inside a link is not valid HTML: the inner one is removed, its text stays
      if (open.length >= MAX_OPEN_TAGS) continue;
      if (open.includes("a")) {
        removedLinks++;
        continue;
      }
      const target = tag.href === null ? null : safeLinkTarget(tag.href);
      // a link without a usable address is removed, its text stays
      if (!target) continue;
      // a path on the site stays in the page (the page's click handling routes it), and mailto and tel are left to the
      // browser; only http and https addresses open in a new tab
      out += !/^https?:/i.test(target)
        ? `<a href="${escapeAttribute(target)}">`
        : `<a href="${escapeAttribute(target)}" target="_blank" rel="noopener noreferrer nofollow">`;
      open.push("a");
      continue;
    }
    if (open.length >= MAX_OPEN_TAGS) continue;
    out += `<${tag.name}>`;
    open.push(tag.name);
  }

  while (open.length > 0) out += `</${open.pop()}>`;
  return out;
};

// True when the cleaned HTML shows nothing: no text and no break (an empty paragraph, a lone line break, spaces).
export const isBlankHtml = (cleaned: string): boolean =>
  decodeEntities(cleaned.replace(/<[^>]*>/g, "")).replace(/[\s ​]+/g, "")
    .length === 0;

// Text without any tag is old plain text: the page shows it with its line breaks as they are.
export const looksLikeHtml = (text: string): boolean =>
  /<\/?[A-Za-z!?]/.test(text);
