import { gql, type TypedDocumentNode } from "@apollo/client";
import type { NoVars, SettingsQueryData } from "~/types/api";

export const settingsQueryPartial = `
  frontendSettings {
    centerOfGravity
    mapJsonUrl
    taxMapping
    suggestionsIntro
    suggestionsIntroEvent
    quickSearchInfo
    suggestionsMetaDesc
    suggestionsTandCInfo
    defaultMetaDesc
    eventPlaceTermId
    taxonomies {
      id
      name
      slug
      terms {
        id
        hasReducedVisibility
        iconKey
        name
        slug
        color
        taxonomyId
        colorDark
        _count
      }
    }
  }
`;

export const settingsQuery: TypedDocumentNode<SettingsQueryData, NoVars> = gql`
  query {
    ${settingsQueryPartial}
  }
`;
