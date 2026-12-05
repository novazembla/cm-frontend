import type { Feature, FeatureCollection, GeoJSON, Point } from "geojson";
import type { Translated } from "~/types/api";
import type { DetailKind } from "~/utils/detailPath";

/** A pin of the map feed `/geojson` (contract: id `loc-<id>`/`evt-<id>`; no `type` means a location). */
export type FeedPinProperties = {
  id: string;
  title: Translated;
  slug: Translated;
  color: string;
  primaryTermId?: number | null;
  type?: DetailKind;
  firstEventDate?: string | null;
  lastEventDate?: string | null;
};
export type HighlightPinProperties = {
  id: string;
  type: DetailKind;
  color: string;
  strokeColor: string;
  radius: number;
  strokeWidth: number;
  title?: Translated;
  slug?: Translated;
};
export type TourStopPinProperties = {
  id: string;
  color: string;
  highlight: boolean;
  title: Translated;
  /** The page path of the stop, e.g. `/tour/<slug>/<n>`. */
  slug: string;
  strokeColor: string;
  radius: number;
  strokeWidth: number;
};
export type TourStopNumberProperties = {
  id: string;
  number: number;
  highlightNumber: boolean;
};

export type PinFeature<P> = Feature<Point, P>;
export type PinCollection<P> = FeatureCollection<Point, P>;
export type FeedPin = PinFeature<FeedPinProperties>;
export type FeedCollection = PinCollection<FeedPinProperties>;
export type TourStopsCollection = PinCollection<
  TourStopPinProperties | TourStopNumberProperties
>;
export type HighlightsCollection = PinCollection<HighlightPinProperties>;
/** The tour's path from the API, drawn as it is. */
export type TourPath = GeoJSON;

/**
 * What the pin helpers read: the feed's properties, or those maplibre hands to a layer
 * event (`GeoJsonProperties`, assignable to this type without a cast).
 */
export type PinPropertiesLike = Partial<FeedPinProperties> | null | undefined;

/** Today's check of a feed answer, as a guard. */
export const isFeedCollection = (value: unknown): value is FeedCollection =>
  typeof value === "object" &&
  value !== null &&
  (value as { type?: unknown }).type === "FeatureCollection" &&
  Array.isArray((value as { features?: unknown }).features);

/** A job that waits until the map is ready; `resolve` settles the promise the queue wraps it in. */
export type LoadJob = (
  resolve?: (value: unknown) => void
) => void | Promise<void>;

export type MapViewName = "clustered" | "unclustered";
export interface MapView {
  isDataSet: boolean;
  isVisible: boolean;
  hasPlaces: boolean;
  setData(data?: FeedCollection): void;
  render(): void;
  show(): void;
  hide(): void;
  clear(): void;
  fitToBounds(): void;
}

/** A place the map marks (detail pages, homepage). Without a finite point it is not drawn. */
export type MapHighlightType = {
  id: number;
  lng: number | null | undefined;
  lat: number | null | undefined;
  color: string;
  title: Translated;
  slug: Translated;
  /** The default is a location. */
  type?: DetailKind;
};
export type MapTourType = {
  id: number;
  lng: number | null;
  lat: number | null;
  number: number;
  color: string;
  title: Translated;
  slug: string;
  highlight?: boolean;
};
