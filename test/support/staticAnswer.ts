import type {
  EventDetail,
  FrontendSettings,
  Homepage,
  LocationDetail,
  PageDetail,
  TourDetail,
  TourListItem,
  TourStopDetail,
} from "~/types/api";
import { isRecord } from "~/utils/apiJson";

/**
 * What the tests read from the props a `getStaticProps` hands over. A page has only its own fields; a not-found answer
 * has none, and the tests that look at it expect `undefined` there.
 */
export type StaticProps = {
  frontendSettings?: FrontendSettings | null;
  _nextI18Next: {
    initialLocale: string;
    initialI18nStore: Record<string, { common: unknown }>;
    ns: string[];
  };
  homepage: Homepage | null;
  page: PageDetail;
  location: LocationDetail;
  event: EventDetail;
  tour: TourDetail;
  tourStop: TourStopDetail | null;
  tours: TourListItem[];
  totalCount: number;
  filter: string;
};

/** The answer of a `getStaticProps` as the tests read it: the props, and the `revalidate` and `notFound` marks. */
export type StaticAnswer = {
  props: StaticProps;
  revalidate?: number;
  notFound?: true;
};

/**
 * Gives a `getStaticProps` answer the shape the tests read. The route types give it as a union of the props, a
 * redirect and not-found; the tests check the values themselves, so the shape is only named here, after the check that
 * the answer is an object.
 */
export function staticAnswer(answer: unknown): StaticAnswer {
  if (!isRecord(answer)) throw new Error("getStaticProps gave no object");
  return answer as StaticAnswer;
}
