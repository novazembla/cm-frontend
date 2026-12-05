import { vi } from "vitest";
import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { getApolloClient } from "~/services";

export type BackendFailure = "http500" | "graphql" | "unreachable";

/**
 * Stubs `getApolloClient().query` the way the real client (errorPolicy "all", RetryLink spent) ends up when the API
 * fails: every failure resolves without data, the failure in `error` (an HTTP 500 and an unreachable API as the network
 * error, a GraphQL `errors` answer as CombinedGraphQLErrors); the real client does not reject. The
 * contract with the real client is pinned in test/pages/backend-errors.test.ts.
 */
export function stubFailingClient(kind: BackendFailure) {
  return vi.spyOn(getApolloClient(), "query").mockImplementation((async () => {
    const error =
      kind === "http500"
        ? Object.assign(
            new Error("Response not successful: Received status code 500"),
            { name: "ServerError", statusCode: 500 }
          )
        : kind === "unreachable"
          ? Object.assign(new TypeError("fetch failed"), { name: "TypeError" })
          : new CombinedGraphQLErrors({
              data: null,
              errors: [{ message: "forced GraphQL error" }],
            });
    return { data: undefined, error };
  }) as never); // `query` is generic and overloaded; the stub answers any document
}
