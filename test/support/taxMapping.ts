import type { FrontendSettings } from "~/types/api";
import { readTaxMapping } from "~/utils/apiJson";
import { must } from "./must";

/** The settings' taxonomy mapping (taxonomy key to id); a test world always has one. */
export const taxMappingOf = (settings: FrontendSettings) =>
  must(readTaxMapping(settings.taxMapping), "the settings' taxMapping");
