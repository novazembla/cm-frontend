import type {
  EventHighlight,
  Homepage,
  LocationHighlight,
  TourHighlight,
} from "~/types/api";
import { readHighlights } from "~/utils/apiJson";

/** A highlight as the home page tests read it: one shape holding the fields of every kind, as the recorded entries mix them. */
export type Highlight = Omit<LocationHighlight, "type"> &
  Omit<EventHighlight, "type"> &
  Omit<TourHighlight, "type"> & { type: string };

export const highlightsOf = (homepage: Homepage): Highlight[] =>
  readHighlights(homepage.highlights);
