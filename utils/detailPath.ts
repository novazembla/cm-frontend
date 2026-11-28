export type DetailKind = "location" | "event";

/**
 * The page of a location or an event: "/ort/<slug>" and "/veranstaltung/<slug>" in German,
 * "/location/<slug>" and "/event/<slug>" in English. The router adds the language prefix.
 */
export const detailPath = (
  kind: DetailKind,
  slug: string,
  language: string
): string => {
  const english = language === "en";
  const segment =
    kind === "event"
      ? english
        ? "event"
        : "veranstaltung"
      : english
        ? "location"
        : "ort";
  return `/${segment}/${slug}`;
};
