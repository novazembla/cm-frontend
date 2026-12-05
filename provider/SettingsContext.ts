import { createContext, useContext } from "react";
import type { FrontendSettings, Taxonomy, Term } from "~/types/api";
import type { GeoPoint, TaxMapping } from "~/utils/apiJson";

export type ParsedSettings = Omit<
  FrontendSettings,
  "taxonomies" | "taxMapping" | "centerOfGravity"
> & {
  taxMapping: TaxMapping | null;
  centerOfGravity: GeoPoint | null;
  /** The taxonomies by their key in taxMapping (eventType, accessibility, typeOfInstitution, ...). */
  taxonomies: { [key: string]: Taxonomy | undefined };
  /** Every term of every taxonomy, by id. */
  terms: { [termId: number]: Term };
  reducedVisibilityTermIds: number[];
};

export const SettingsContext = createContext<ParsedSettings | null>(null);

export const useSettingsContext = (): ParsedSettings | null =>
  useContext(SettingsContext);
