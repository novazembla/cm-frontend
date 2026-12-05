import type { HomepageHighlight } from "~/types/api";

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** `frontendSettings.taxMapping`: taxonomy key → taxonomy id (a string in the API, a number in some fixtures). */
export type TaxMapping = Record<string, string | number>;
export function readTaxMapping(value: unknown): TaxMapping | null {
  if (!isRecord(value)) return null;
  const out: TaxMapping = {};
  for (const [key, id] of Object.entries(value))
    if (typeof id === "string" || typeof id === "number") out[key] = id;
  return out;
}

/** `frontendSettings.centerOfGravity`; each coordinate on its own, as the page falls back per coordinate. */
export type GeoPoint = { lat?: number; lng?: number };
export function readGeoPoint(value: unknown): GeoPoint | null {
  if (!isRecord(value)) return null;
  const point: GeoPoint = {};
  if (typeof value.lat === "number") point.lat = value.lat;
  if (typeof value.lng === "number") point.lng = value.lng;
  return point;
}

export const SOCIAL_MEDIA_KEYS = [
  "website",
  "facebook",
  "instagram",
  "bluesky",
  "youtube",
] as const;
export type SocialMedia = Partial<
  Record<(typeof SOCIAL_MEDIA_KEYS)[number], string>
>;
/** `socialMedia` of events and locations: only the text links. */
export function readSocialMedia(value: unknown): SocialMedia {
  const out: SocialMedia = {};
  if (!isRecord(value)) return out;
  for (const key of SOCIAL_MEDIA_KEYS) {
    const link = value[key];
    if (typeof link === "string") out[key] = link;
  }
  return out;
}

/**
 * `homepage.highlights`: the entries the admin put on the homepage. The list and each
 * entry's being an object are checked; the fields are read with optional access, as before.
 */
export function readHighlights(value: unknown): HomepageHighlight[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord) as HomepageHighlight[];
}
