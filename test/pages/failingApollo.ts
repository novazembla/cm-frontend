import { vi } from "vitest";
import { getApolloClient } from "~/services";

export type BackendFailure = "http500" | "graphql" | "unreachable";

/**
 * Stubs `getApolloClient().query` the way the real client (errorPolicy "all", RetryLink spent) ends up when the API
 * fails: an HTTP 500 or an unreachable API rejects; a GraphQL `errors` answer resolves without data. The
 * contract with the real client is pinned in test/pages/backend-errors.test.ts.
 */
export function stubFailingClient(kind: BackendFailure) {
  return vi.spyOn(getApolloClient(), "query").mockImplementation((async () => {
    if (kind === "http500") {
      throw Object.assign(new Error("Response not successful: Received status code 500"), { name: "ServerError", statusCode: 500 });
    }
    if (kind === "unreachable") throw Object.assign(new TypeError("fetch failed"), { name: "TypeError" });
    return { data: undefined, errors: [{ message: "forced GraphQL error" }], loading: false, networkStatus: 7 };
  }) as any);
}
