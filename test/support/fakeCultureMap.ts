import type { CultureMap } from "~/services/CultureMap";

/** The parts of the map a test gives; anything else is missing at run time. */
export type CultureMapParts = { [K in keyof CultureMap]?: unknown };

/** A stand-in for the map. The cast from a partial object to `CultureMap` is here and nowhere else. */
export const fakeCultureMap = (parts: CultureMapParts = {}): CultureMap =>
  parts as unknown as CultureMap;
