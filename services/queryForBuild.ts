import type { ApolloClient, OperationVariables } from "@apollo/client";
import { CombinedGraphQLErrors } from "@apollo/client/errors";

import { getApolloClient } from "./apolloClient";

/**
 * The one read of the API while a page is built (`getStaticProps`). Any error
 * of the answer, whether the network, the HTTP status or the GraphQL `errors`,
 * throws, so that Next.js answers 500 and keeps the page it already has. What
 * returns is the data of a clean answer. One exception: the API answers an
 * unknown or unpublished slug with no data and GraphQL errors that all carry
 * the code NOT_FOUND. That is no failure but "there is nothing here", so the
 * (empty) data returns and the detail pages answer 404. Any other error, alone
 * or next to a NOT_FOUND one, still throws.
 */
export async function queryForBuild<
  TData,
  TVariables extends OperationVariables = OperationVariables,
>(
  options: ApolloClient.QueryOptions<TData, TVariables>
): Promise<TData | undefined>;
// The implementation is not generic: the client's `query` types its result from the document, which a
// generic wrapper cannot pass on. The overload above is what callers see.
export async function queryForBuild(
  options: ApolloClient.QueryOptions
): Promise<unknown> {
  const result = await getApolloClient().query(options);
  if (result.error && !isOnlyNotFound(result.error)) throw result.error;
  return result.data;
}

function isOnlyNotFound(error: unknown): boolean {
  return (
    CombinedGraphQLErrors.is(error) &&
    error.errors.length > 0 &&
    error.errors.every((e) => e.extensions?.code === "NOT_FOUND")
  );
}
