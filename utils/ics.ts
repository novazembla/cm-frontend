// The calendar export of an event: the text of an iCalendar file (RFC 5545) and its download.
// Times are written in UTC; whether a date is an all-day date, and which calendar day it is, is decided in Berlin time.
// Nothing here reads the time zone of the process or of the browser, so the file is the same everywhere.

import { formatAddress, type VenueAddress } from "~/utils/formatAddress";

export type IcsDate = { begin: string; end?: string | null };

export type IcsEvent = {
  id: string | number;
  /** In the page language; may hold entities (`&amp;`). */
  title: string;
  /** In the page language. */
  slug: string;
  /** The "Veranstaltungsort" text, HTML. */
  address: string;
  /** The event's own address; when it has a part, it names the place instead of `address`, as on the event page. */
  fullAddress?: VenueAddress | null;
  /** In the page language, HTML or text. */
  metaDesc: string;
  /** In the page language, HTML. */
  description: string;
  /** `address` is the venue's address as the API sends it; a venue without one is named only. */
  venues: { title: string; slug: string; address?: VenueAddress | null }[];
};

export type IcsOptions = { language: "de" | "en"; siteUrl: string; now: Date };

const CRLF = "\r\n";
const MAX_LINE_OCTETS = 75;
const TEASER_LENGTH = 300;

export const eventPageUrl = (
  siteUrl: string,
  language: "de" | "en",
  slug: string
) => `${siteUrl}${language === "en" ? "/en/event" : "/veranstaltung"}/${slug}/`;

export const locationPageUrl = (
  siteUrl: string,
  language: "de" | "en",
  slug: string
) => `${siteUrl}${language === "en" ? "/en/location" : "/ort"}/${slug}/`;

// ---- text -----------------------------------------------------------------------------------------------------------

const BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "LI",
  "UL",
  "OL",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "TR",
  "TABLE",
  "BLOCKQUOTE",
  "ADDRESS",
  "SECTION",
  "ARTICLE",
  "PRE",
]);
const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "TEMPLATE"]);

/** HTML as lines of plain text. The markup is parsed into an inert document, so nothing in it runs or loads. */
export function htmlToLines(html: string): string[] {
  if (typeof html !== "string" || html === "") return [];
  const body = new DOMParser().parseFromString(html, "text/html").body;
  let text = "";
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      text += node.nodeValue ?? "";
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = (node as Element).tagName.toUpperCase();
    if (SKIPPED_TAGS.has(tag)) return;
    if (tag === "BR") {
      text += "\n";
      return;
    }
    const block = BLOCK_TAGS.has(tag);
    if (block) text += "\n";
    node.childNodes.forEach(walk);
    if (block) text += "\n";
  };
  body.childNodes.forEach(walk);
  return text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line !== "");
}

/** TEXT values (RFC 5545 3.3.11). */
export function escapeText(value: string): string {
  return (
    value
      // biome-ignore lint/suspicious/noControlCharactersInRegex: RFC 5545 lists these control characters as not allowed in TEXT values
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r\n|\r|\n/g, "\\n")
  );
}

/** Content lines are at most 75 octets; a longer one continues on the next line after a space (RFC 5545 3.1). */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  // walking code points keeps a multi-byte character, and a surrogate pair, in one piece
  for (const ch of line) {
    const n = encoder.encode(ch).length;
    if (bytes + n > MAX_LINE_OCTETS) {
      out.push(current);
      current = ` ${ch}`;
      bytes = 1 + n;
    } else {
      current += ch;
      bytes += n;
    }
  }
  out.push(current);
  return out.join(CRLF);
}

const teaserOf = (event: IcsEvent): string => {
  let lines = htmlToLines(event.description);
  if (lines.length === 0) lines = htmlToLines(event.metaDesc);
  const text = lines.join("\n");
  if (text.length <= TEASER_LENGTH) return text;
  const cut = text.slice(0, TEASER_LENGTH);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
};

// ---- times ----------------------------------------------------------------------------------------------------------

const berlinParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

type Berlin = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

const berlinOf = (time: Date): Berlin => {
  const parts: Record<string, number> = {};
  for (const part of berlinParts.formatToParts(time)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
  };
};

const validTime = (value: string | null | undefined): Date | null => {
  if (value === null || value === undefined || value === "") return null;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? null : time;
};

const pad = (n: number, length = 2) => String(n).padStart(length, "0");

/** `20300330T170000Z` */
const utcStamp = (time: Date) =>
  time
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

const dayStamp = (year: number, month: number, day: number) =>
  `${pad(year, 4)}${pad(month)}${pad(day)}`;

/** The page's rule, in Berlin time: the begin equals the end, before 06:00. */
export function isAllDay(date: IcsDate): boolean {
  const begin = validTime(date.begin);
  const end = validTime(date.end);
  if (!begin || !end) return false;
  const b = berlinOf(begin);
  const e = berlinOf(end);
  return b.hour === e.hour && b.minute === e.minute && b.hour < 6;
}

// ---- the file -------------------------------------------------------------------------------------------------------

const hostOf = (siteUrl: string) => {
  try {
    return new URL(siteUrl).host || "culturemap";
  } catch {
    return "culturemap";
  }
};

const locationOf = (event: IcsEvent): string => {
  const fullAddress = formatAddress(event.fullAddress);
  const parts =
    fullAddress.length > 0 ? fullAddress : htmlToLines(event.address);
  for (const venue of event.venues) {
    const name = htmlToLines(venue.title).join(" ");
    if (name === "") continue;
    const named = (line: string) =>
      parts.some((part) => part.toLowerCase() === line.toLowerCase());
    // a venue that the location text already names is not named twice; its address lines still follow, each once
    if (!named(name)) parts.push(name);
    for (const line of formatAddress(venue.address))
      if (!named(line)) parts.push(line);
  }
  return parts.join(", ");
};

export function buildIcs(
  event: IcsEvent,
  dates: IcsDate[],
  options: IcsOptions
): string {
  const { language, siteUrl, now } = options;
  const pageUrl = eventPageUrl(siteUrl, language, event.slug);
  const host = hostOf(siteUrl);
  const summary = htmlToLines(event.title).join(" ");
  const location = locationOf(event);
  const teaser = teaserOf(event);
  const description = [
    ...(teaser ? [teaser, ""] : []),
    pageUrl,
    ...event.venues.map(
      (venue) =>
        `${htmlToLines(venue.title).join(" ")}: ${locationPageUrl(siteUrl, language, venue.slug)}`
    ),
  ].join("\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CultureMap//Event export//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  for (const date of dates) {
    const begin = validTime(date.begin);
    if (!begin) continue;
    const end = validTime(date.end);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeText(`${event.id}-${utcStamp(begin)}@${host}`)}`);
    lines.push(`DTSTAMP:${utcStamp(now)}`);
    if (isAllDay(date)) {
      const day = berlinOf(begin);
      // the next day is worked out in UTC, where no clock change can shift it
      const next = new Date(Date.UTC(day.year, day.month - 1, day.day + 1));
      lines.push(
        `DTSTART;VALUE=DATE:${dayStamp(day.year, day.month, day.day)}`
      );
      lines.push(
        `DTEND;VALUE=DATE:${dayStamp(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate())}`
      );
    } else {
      lines.push(`DTSTART:${utcStamp(begin)}`);
      if (end && end > begin) lines.push(`DTEND:${utcStamp(end)}`);
    }
    lines.push(`SUMMARY:${escapeText(summary)}`);
    if (location) lines.push(`LOCATION:${escapeText(location)}`);
    lines.push(`DESCRIPTION:${escapeText(description)}`);
    lines.push(`URL:${pageUrl}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join(CRLF) + CRLF;
}

/** `<slug>-<yyyy-mm-dd>.ics` for one date (the Berlin day), `<slug>.ics` otherwise. */
export function icsFileName(slug: string, dates: IcsDate[]): string {
  const clean =
    (slug || "event").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 100) || "event";
  const only = dates.length === 1 ? validTime(dates[0].begin) : null;
  if (!only) return `${clean}.ics`;
  const day = berlinOf(only);
  return `${clean}-${dayStamp(day.year, day.month, day.day).replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3")}.ics`;
}

/** Hands the file to the browser as a download. Call it inside a click handler. */
export function downloadIcs(text: string, fileName: string): void {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/calendar;charset=utf-8" })
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // some browsers cancel a download whose address is revoked in the same task
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
