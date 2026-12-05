import { gql } from "@apollo/client";
import { settingsQueryPartial } from "~/graphql";

export const pageQuery = gql`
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
