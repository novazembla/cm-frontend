import type { AppTranslationHelper } from "~/hooks/useAppTranslations";
import { type DetailKind, detailPath } from "~/utils/detailPath";
import type { PinPropertiesLike } from "./mapTypes";

const EVENT_ID_PREFIX = "evt-";
const MIN_TEXT_LENGTH = 3;
const DATE_TIME_ZONE = "Europe/Berlin";

/** A feature without a type is a location: the feed only gained the type with the event pins. */
export const pinKind = (
  properties: PinPropertiesLike | { type?: unknown }
): DetailKind => (properties?.type === "event" ? "event" : "location");

/** The page a pin opens, or null when the pin has no slug. */
export const pinPath = (
  properties: PinPropertiesLike,
  tHelper: AppTranslationHelper
): string | null => {
  if (!properties?.slug) return null;
  return detailPath(
    pinKind(properties),
    tHelper.getMultilangValue(properties.slug),
    tHelper.i18n?.language
  );
};

export type EventPinFilter = {
  s: string;
  terms: number[];
  and: boolean;
  hideReducedVisibility: boolean;
};

/**
 * The query strings to ask the feed for the event pins of a filter; none when the
 * filter has neither text nor terms. The feed combines text and terms with "or" unless
 * `and=1` is sent, while the list combines them with "and": a text with terms in the
 * "any term" mode is therefore asked as two requests, whose answers are intersected.
 */
export const eventPinRequests = (filter: EventPinFilter): string[] => {
  const text = (filter.s ?? "").trim();
  const s = text.length >= MIN_TEXT_LENGTH ? text : "";
  const terms = filter.terms ?? [];
  const sPart = `s=${encodeURIComponent(s)}`;
  const termsPart = `terms=${terms.map((t) => encodeURIComponent(String(t))).join(",")}`;

  if (!s && !terms.length) return [];
  if (!terms.length) return [`?${sPart}`];
  if (!s) return [`?${termsPart}${filter.and ? "&and=1" : ""}`];
  if (filter.and) return [`?${sPart}&${termsPart}&and=1`];
  return [`?${sPart}`, `?${termsPart}`];
};

/** What the pin ids are read from: a feed answer, which may be missing or odd. */
type FeedAnswer =
  | { features?: { properties?: PinPropertiesLike }[] | null }
  | null
  | undefined;

/** The ids of the event pins in every answer, in the order of the first one. */
export const eventPinIdsOf = (
  answers: FeedAnswer[],
  reducedVisibilityTermIds: number[],
  hideReducedVisibility: boolean
): string[] => {
  const idsOf = (answer: FeedAnswer): string[] =>
    (answer?.features ?? []).flatMap((feature) => {
      const id = feature?.properties?.id;
      const hidden =
        hideReducedVisibility &&
        reducedVisibilityTermIds.includes(
          feature?.properties?.primaryTermId ?? 0
        );
      return typeof id === "string" && id.startsWith(EVENT_ID_PREFIX) && !hidden
        ? [id]
        : [];
    });

  const [first, ...others] = answers.map(idsOf);
  if (!first) return [];
  return first.filter((id) => others.every((ids) => ids.includes(id)));
};

/**
 * The dates of an event pin for its popup, as days in Berlin: one date, or
 * "<first> – <last>"; null for a location or an event without dates.
 */
export const pinDateText = (
  properties: PinPropertiesLike,
  language: string
): string | null => {
  if (pinKind(properties) !== "event") return null;

  const format = (value: unknown): string | null => {
    if (typeof value !== "string") return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat(language === "en" ? "en-GB" : "de-DE", {
      timeZone: DATE_TIME_ZONE,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  };

  const first = format(properties?.firstEventDate);
  const last = format(properties?.lastEventDate);
  if (!first && !last) return null;
  if (!first || !last || first === last) return first ?? last;
  return `${first} – ${last}`;
};
