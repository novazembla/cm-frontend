import { gql, type TypedDocumentNode } from "@apollo/client";
import { settingsQueryPartial } from "~/graphql";
import type { PageQueryData, SlugQueryVars } from "~/types/api";

export const pageQuery: TypedDocumentNode<PageQueryData, SlugQueryVars> = gql`
  query ($slug: String!) {
    ${settingsQueryPartial}
    page(slug: $slug) {
      id
      title
      slug
      intro
      content
      metaDesc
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
`;
