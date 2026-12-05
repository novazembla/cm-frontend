import type {
  ApiImageData,
  EventDate,
  EventDetail,
  EventListItem,
  FrontendSettings,
  Homepage,
  LocationDetail,
  PageDetail,
  TermRef,
  TourDetail,
  TourListItem,
  TourStopDetail,
  Translated,
} from "./api";

/** What every page's getStaticProps hands to the app shell next to the page's own props. */
export type AppPageProps = {
  frontendSettings?: FrontendSettings | null;
  errorStatus?: number;
};
/** The props a module's getStaticProps returns: the page's own and the settings. */
export type StaticPageProps<P> = P & {
  frontendSettings?: FrontendSettings | null;
};

export type EventPageProps = { event: EventDetail };
export type LocationPageProps = { location: LocationDetail };
export type ContentPageProps = { page: PageDetail };
export type TourPageProps = { tour: TourDetail };
export type TourStopPageProps = {
  tour: TourDetail;
  tourStop: TourStopDetail | null;
};
export type ToursPageProps = { tours: TourListItem[]; totalCount: number };
export type HomePageProps = { homepage?: Homepage | null };

/** The card data: what each card reads, met by every source that passes one in. */
export type CardLocationData = {
  id: number;
  title: Translated;
  slug: Translated;
  description?: Translated | null;
  primaryTerms?: TermRef[];
  terms?: TermRef[];
  heroImage?: ApiImageData | null;
};
export type CardEventData = {
  id: number;
  title: Translated;
  slug: Translated;
  description?: Translated | null;
  heroImage?: ApiImageData | null;
  firstEventDate?: string | null;
  lastEventDate?: string | null;
  dates?: EventDate[];
  hasOwnPlace?: boolean;
};
export type CardTourData = {
  id: number;
  title: Translated;
  slug: Translated;
  teaser?: Translated | null;
  heroImage?: ApiImageData | null;
  tourStops?: { id: number }[];
};
export type CardLocationProps = {
  location: CardLocationData;
  fillContainer?: boolean;
};
export type CardEventProps = { event: CardEventData; fillContainer?: boolean };
export type CardTourProps = { tour: CardTourData; fillContainer?: boolean };
export type CardTourStopProps = {
  tour: Pick<TourDetail, "slug">;
  tourStop: TourStopDetail;
  fillContainer?: boolean;
};
export type ListedEventProps = { event: EventListItem };
