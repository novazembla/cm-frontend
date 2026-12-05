import { getLocationColors } from "~/utils";
import { gql, type TypedDocumentNode } from "@apollo/client";
import { settingsQueryPartial } from "~/graphql";
import type { MapTourType } from "~/services/mapTypes";
import type { ParsedSettings } from "~/provider/SettingsContext";
import type { SlugQueryVars, TourQueryData, TourStopDetail } from "~/types/api";

export const tourQuery: TypedDocumentNode<TourQueryData, SlugQueryVars> = gql`
  query ($slug: String!) {
    ${settingsQueryPartial}
    tour(slug: $slug) {
      id
      title
      slug
      distance
      duration
      teaser
      description
      metaDesc
      orderNumber
      ownerId
      path
      heroImage {
        id
        meta
        status
        alt
        credits
        cropPosition
      }
      tourStopCount
      tourStops {
        id
        title
        number
        teaser
        description
        metaDesc
        images {
          id
          status
          meta
          alt
          credits
        }
        heroImage {
          id
          status
          meta
          alt
          credits
          cropPosition
        }
        location {
          id
          title
          slug
          description
          lat
          lng
          status
          primaryTerms {
            id
            name
          }
          terms {
            id
            name
          }
          heroImage {
            id
            status
            meta
            alt
            credits
            cropPosition
          }
        }
      }
    }
  }
`;

export const createTourStops = (
  stops: TourStopDetail[] | null | undefined,
  tourSlug: string,
  newIndex: number,
  settings: ParsedSettings | null
): MapTourType[] | undefined => {
  return stops
    ?.map((ts) => ({
      number: ts?.number,
      id: ts?.location.id,
      lng: ts?.location?.lng,
      lat: ts?.location?.lat,
      title: ts?.title,
      slug: `/tour/${tourSlug}/${ts?.number}`,
      color: getLocationColors(ts?.location, settings).color,
      highlight: ts?.number === newIndex + 1,
    }))
    .sort((a, b) => {
      if (a?.number < b?.number) return -1;
      if (a?.number > b?.number) return 1;
      return 0;
    });
};
