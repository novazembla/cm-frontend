import type { ParsedSettings } from "~/provider/SettingsContext";
import type { FrontendSettings, Term } from "~/types/api";
import { readGeoPoint, readTaxMapping } from "~/utils/apiJson";

/**
 * The settings as the components get them from the context, for a test that calls a helper directly: the terms by id
 * are given, the taxonomies by key are empty unless the test gives them.
 */
export const parsedSettings = (
  raw: FrontendSettings,
  terms: { [termId: number]: Term } = {}
): ParsedSettings => ({
  ...raw,
  taxMapping: readTaxMapping(raw.taxMapping),
  centerOfGravity: readGeoPoint(raw.centerOfGravity),
  taxonomies: {},
  terms,
  reducedVisibilityTermIds: [],
});
