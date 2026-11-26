import { gql, type TypedDocumentNode } from "@apollo/client";

export const locationsIdsQuery: TypedDocumentNode<any, any> = gql`
  query locationsIds($where: JSON) {
    locationIds(where: $where) {
      ids
    }
  }
`;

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


export const locationsQuery: TypedDocumentNode<any, any> = gql`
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