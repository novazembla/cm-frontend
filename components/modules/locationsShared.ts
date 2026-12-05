import { gql, type TypedDocumentNode } from "@apollo/client";
import type {
  ListQueryVars,
  LocationIdsQueryData,
  LocationsQueryData,
} from "~/types/api";

// The keyword as it goes into the path segment of a filter address (`s=<keyword>`).
// Next.js decodes the segment once and the page reads it as a query string, so the
// characters that would end or split the value are written as an escape sequence
// (`&` as `%26`), and the percent signs of those sequences are escaped once more for
// the address.
export const keywordForAddress = (keyword: string) =>
  keyword
    .replace(
      /[%&+#/?\\]/g,
      (char) =>
        `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`
    )
    .replace(/%/g, "%25");

export const locationsIdsQuery: TypedDocumentNode<
  LocationIdsQueryData,
  ListQueryVars
> = gql`
  query locationsIds($where: JSON) {
    locationIds(where: $where) {
      ids
    }
  }
`;

// The id comes last because it is unique: locations with the same title would
// otherwise come back in no defined order, and paging could skip or repeat one.
export const locationsOrderBy = (language: string) => [
  { [`title_${language}`]: "asc" },
  { id: "asc" },
];

export const locationsInitialQueryState = {
  where: {},
  orderBy: [
    {
      id: "asc",
    },
  ],
  pageSize: 20,
  pageIndex: 0,
};

export const locationsQuery: TypedDocumentNode<
  LocationsQueryData,
  ListQueryVars
> = gql`
  query locations(
    $where: JSON
    $orderBy: JSON
    $pageIndex: Int
    $pageSize: Int
  ) {
    locations(
      where: $where
      orderBy: $orderBy
      pageIndex: $pageIndex
      pageSize: $pageSize
    ) {
      totalCount
      locations {
        id
        title
        slug
        description
        primaryTerms {
          id
          taxonomyId
          name
        }
        terms {
          id
          taxonomyId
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
`;
