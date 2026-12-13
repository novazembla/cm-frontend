import type { GeoJSON } from "geojson";
import type { ApiImageMetaInformation } from "~/components/ui/ApiImage";
import type {
  ImageCropPosition,
  ImageStatusEnum,
} from "~/components/ui/ApiImageEnums";
import type { VenueAddress } from "~/utils/formatAddress";

/** A text per language as the API stores it, e.g. `{ de, en }`. */
export type Translated = Record<string, string>;
/** What the translation helpers accept: a text per language, a plain text, or nothing. */
export type TextValue = Translated | string | null | undefined;

export type ApiImageData = {
  id: number;
  status: ImageStatusEnum;
  meta: ApiImageMetaInformation | null;
  alt: Translated | null;
  credits: Translated | null;
  /** Not selected for the image lists (`images`). */
  cropPosition?: ImageCropPosition | null;
};

/** A term as an entity carries it; which of the optional fields are there depends on the document. */
export type TermRef = {
  id: number;
  name: Translated;
  slug?: Translated;
  taxonomyId?: number;
  iconKey?: string | null;
  color?: string | null;
  colorDark?: string | null;
};

/** A term of the settings (`frontendSettings.taxonomies[].terms`). */
export type Term = {
  id: number;
  hasReducedVisibility: boolean;
  iconKey: string | null;
  name: Translated;
  slug: Translated;
  color: string | null;
  taxonomyId: number;
  colorDark: string | null;
  _count: { locations: number; events: number };
};

export type Taxonomy = {
  id: number;
  name: Translated;
  slug: Translated;
  terms: Term[];
};

export type FrontendSettings = {
  /** JSON: read with `readGeoPoint`. */
  centerOfGravity: unknown;
  mapJsonUrl: string | null;
  /** JSON: read with `readTaxMapping`. */
  taxMapping: unknown;
  suggestionsIntro: Translated | null;
  suggestionsIntroEvent: Translated | null;
  quickSearchInfo: Translated | null;
  suggestionsMetaDesc: Translated | null;
  suggestionsTandCInfo: Translated | null;
  defaultMetaDesc: Translated | null;
  eventPlaceTermId: number | null;
  taxonomies: Taxonomy[];
};

export type EventDate = { begin: string; end: string | null; date: string };
export type ContactInfo = {
  email1?: string | null;
  email2?: string | null;
  phone1?: string | null;
  phone2?: string | null;
};

// location(slug)
export type LocationEventItem = {
  id: number;
  slug: Translated;
  title: Translated;
  description: Translated | null;
  hasOwnPlace: boolean;
  heroImage: ApiImageData | null;
  firstEventDate: string | null;
  lastEventDate: string | null;
  dates: EventDate[];
};
export type LocationDetail = {
  id: number;
  title: Translated;
  slug: Translated;
  description: Translated | null;
  metaDesc: Translated | null;
  offers: Translated | null;
  accessibilityInformation: Translated | null;
  /** JSON */
  address: VenueAddress | null;
  /** JSON */
  contactInfo: ContactInfo | null;
  /** JSON: read with `readSocialMedia`. */
  socialMedia: unknown;
  lat: number | null;
  lng: number | null;
  agency: string | null;
  primaryTerms: TermRef[];
  terms: TermRef[];
  events: LocationEventItem[];
  images: ApiImageData[];
  heroImage: ApiImageData | null;
};

// event(slug)
export type EventVenue = {
  id: number;
  title: Translated;
  slug: Translated;
  description: Translated | null;
  lat: number | null;
  lng: number | null;
  heroImage: ApiImageData | null;
  /** JSON */
  address: VenueAddress | null;
  terms: TermRef[];
  primaryTerms: TermRef[];
};
export type EventDetail = {
  id: number;
  title: Translated;
  slug: Translated;
  /** Free HTML text of older events. */
  address: string | null;
  /** JSON, `{}` when empty (contract). */
  fullAddress: VenueAddress | null;
  directions: string | null;
  hasOwnPlace: boolean;
  lat: number | null;
  lng: number | null;
  organiser: string | null;
  /** JSON: read with `readSocialMedia`. */
  socialMedia: unknown;
  isFree: boolean;
  ticketFee: string | null;
  description: Translated | null;
  metaDesc: Translated | null;
  firstEventDate: string | null;
  lastEventDate: string | null;
  terms: TermRef[];
  locations: EventVenue[];
  dates: EventDate[];
  images: ApiImageData[];
  heroImage: ApiImageData | null;
};

// tour(slug)
export type TourStopLocation = {
  id: number;
  title: Translated;
  slug: Translated;
  description: Translated | null;
  lat: number | null;
  lng: number | null;
  status: number;
  primaryTerms: TermRef[];
  terms: TermRef[];
  heroImage: ApiImageData | null;
};
export type TourStopDetail = {
  id: number;
  title: Translated;
  number: number;
  teaser: Translated | null;
  description: Translated | null;
  metaDesc: Translated | null;
  images: ApiImageData[];
  heroImage: ApiImageData | null;
  location: TourStopLocation;
};
export type TourDetail = {
  id: number;
  title: Translated;
  slug: Translated;
  distance: Translated | null;
  duration: Translated | null;
  teaser: Translated | null;
  description: Translated | null;
  metaDesc: Translated | null;
  orderNumber: number;
  ownerId: number;
  /** JSON: a GeoJSON value drawn as it is. */
  path: GeoJSON | null;
  heroImage: ApiImageData | null;
  tourStopCount: number;
  tourStops: TourStopDetail[];
};

// page(slug)
export type PageDetail = {
  id: number;
  title: Translated;
  slug: Translated;
  intro: Translated | null;
  content: Translated | null;
  metaDesc: Translated | null;
  heroImage: ApiImageData | null;
};

// homepage
export type PageLink = { id: number; title: Translated; slug: Translated };
export type Homepage = {
  /** JSON */
  missionStatement: Translated | null;
  /** JSON */
  missionStatementPage: PageLink | null;
  metaDesc: Translated | null;
  /** JSON: read with `readHighlights`. */
  highlights: unknown;
};
/** A place inside a highlight (an event's venue, a tour stop's location). */
export type HighlightPlace = {
  id: number;
  title: Translated;
  slug: Translated;
  lat?: number | null;
  lng?: number | null;
  primaryTerms?: TermRef[];
  terms?: TermRef[];
};
type HighlightBase = {
  id: number;
  title: Translated;
  slug: Translated;
  description?: Translated | null;
  heroImage?: ApiImageData | null;
};
export type LocationHighlight = HighlightBase & {
  type: "location";
  lat?: number | null;
  lng?: number | null;
  primaryTerms?: TermRef[];
  terms?: TermRef[];
};
export type EventHighlight = HighlightBase & {
  type: "event";
  dates?: EventDate[];
  hasOwnPlace?: boolean;
  lat?: number | null;
  lng?: number | null;
  location?: HighlightPlace | null;
  firstEventDate?: string | null;
  lastEventDate?: string | null;
};
export type TourHighlight = HighlightBase & {
  type: "tour";
  teaser?: Translated | null;
  tourStops?: {
    id: number;
    number: number;
    title: Translated;
    location: HighlightPlace | null;
  }[];
};
export type HomepageHighlight =
  LocationHighlight | EventHighlight | TourHighlight;

// list items
export type EventListItem = {
  id: number;
  title: Translated;
  slug: Translated;
  firstEventDate: string | null;
  lastEventDate: string | null;
  address: string | null;
  /** JSON */
  fullAddress: VenueAddress | null;
  terms: TermRef[];
  dates: EventDate[];
};
export type LocationListItem = {
  id: number;
  title: Translated;
  slug: Translated;
  description: Translated | null;
  primaryTerms: TermRef[];
  terms: TermRef[];
  heroImage: ApiImageData | null;
};
export type TourListItem = {
  id: number;
  title: Translated;
  slug: Translated;
  teaser: Translated | null;
  status: number;
  orderNumber: number;
  tourStopCount: number;
  tourStops: { id: number; title: Translated; number: number }[];
  heroImage: ApiImageData | null;
};
export type QuickSearchHit = {
  id: number;
  title: Translated;
  type: string;
  slug: Translated;
  countTourStops: number | null;
  geopoint: { lat: number; lng: number } | null;
  dates: EventDate[] | null;
  locations:
    | {
        id: number;
        slug: Translated;
        title: Translated;
        lat: number | null;
        lng: number | null;
      }[]
    | null;
};
export type QuickSearchModule = {
  module: string;
  totalCount: number;
  items: QuickSearchHit[];
};

// variables
/**
 * `$slug: String!`, given as the route hands it over (Next.js gives a string for a
 * `[slug]` route). It is typed like `params` so the call passes it on unchanged.
 */
export type SlugQueryVars = { slug: string | string[] | undefined };
/** The `where` filter of the list queries (the API's Prisma-style JSON). */
export type ListWhere = {
  AND?: ListWhere[];
  OR?: ListWhere[];
  fullText?: { contains: string; mode?: string };
  [field: string]: unknown;
};
export type ListOrderBy = Record<string, string>[];
/** Every variable of the list documents is nullable in the documents, so all are optional here. */
export type ListQueryVars = {
  where?: ListWhere;
  orderBy?: ListOrderBy | Record<string, string>;
  pageIndex?: number;
  pageSize?: number;
};
export type NoVars = Record<string, never>;

// data, one per document
export type SettingsQueryData = { frontendSettings: FrontendSettings | null }; // settingsQuery, NoVars
export type HomepageQueryData = SettingsQueryData & {
  homepage: Homepage | null;
}; // homepageQuery, NoVars
export type EventQueryData = SettingsQueryData & { event: EventDetail | null }; // eventQuery, SlugQueryVars
export type LocationQueryData = SettingsQueryData & {
  location: LocationDetail | null;
}; // locationQuery, SlugQueryVars
export type TourQueryData = SettingsQueryData & { tour: TourDetail | null }; // tourQuery, SlugQueryVars
export type PageQueryData = SettingsQueryData & { page: PageDetail | null }; // pageQuery, SlugQueryVars
export type ToursQueryData = SettingsQueryData & {
  tours: { tours: TourListItem[]; totalCount: number } | null;
}; // toursQuery, ListQueryVars
export type EventsQueryData = {
  events: { totalCount: number; events: EventListItem[] } | null;
}; // eventsQuery, ListQueryVars
export type LocationsQueryData = {
  locations: { totalCount: number; locations: LocationListItem[] } | null;
}; // locationsQuery, ListQueryVars
export type LocationsSearchQueryData = {
  locations: {
    totalCount: number;
    locations: { id: number; title: Translated }[];
  } | null;
}; // locationsSearchGQL, ListQueryVars
export type LocationIdsQueryData = { locationIds: { ids: number[] } | null }; // locationsIdsQuery, ListQueryVars
export type QuickSearchQueryData = { quickSearch: QuickSearchModule[] | null };
export type QuickSearchQueryVars = {
  search: string;
  lang: string;
  modules: string[];
};
export type ImageStatusQueryData = {
  imageStatus: {
    id: number;
    status: ImageStatusEnum;
    meta: ApiImageMetaInformation | null;
  } | null;
};
export type ImageStatusQueryVars = { id: number; claimKey?: string };
export type EventSuggestionMutationData = {
  eventSuggestion: { id: number } | null;
};
export type LocationSuggestionMutationData = {
  suggestion: { id: number } | null;
};
/** The input types are the API's; the forms build the object. */
export type SuggestionMutationVars = { data: Record<string, unknown> };
