export type DetailKind = "location" | "event";
export type DetailPageKind = DetailKind | "page" | "tour";

const SEGMENTS: Record<DetailPageKind, { de: string; en: string }> = {
  location: { de: "ort", en: "location" },
  event: { de: "veranstaltung", en: "event" },
  page: { de: "seite", en: "page" },
  tour: { de: "tour", en: "tour" },
};

/**
 * The page of a location, an event, a content page or a tour: "/ort/<slug>", "/veranstaltung/<slug>", "/seite/<slug>"
 * and "/tour/<slug>" in German, "/location/<slug>", "/event/<slug>", "/page/<slug>" and "/tour/<slug>" in English.
 * A tour stop adds "/<stop>" (0 is the introduction). The router adds the language prefix.
 */
export const detailPath = (
  kind: DetailPageKind,
  slug: string,
  language: string,
  stop?: number
): string => {
  const segment = SEGMENTS[kind][language === "en" ? "en" : "de"];
  const base = `/${segment}/${slug}`;
  return kind === "tour" && stop !== undefined ? `${base}/${stop}` : base;
};

/**
 * The slug a page has in `language`: its own, else the default language's, else the first other one that is not
 * blank (the order the page's own links use). Empty when no language has one.
 */
export const slugForLanguage = (
  slug: Record<string, string>,
  language: string,
  defaultLanguage = "de"
): string => {
  const order = [language, defaultLanguage, ...Object.keys(slug)];
  for (const key of order) {
    const value = slug[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
};

/** Splits an address at the first "?" or "#": the path, and the rest including the sign. */
export const splitAsPath = (
  asPath: string
): { path: string; suffix: string } => {
  const cut = asPath.search(/[?#]/);
  return cut < 0
    ? { path: asPath, suffix: "" }
    : { path: asPath.slice(0, cut), suffix: asPath.slice(cut) };
};
