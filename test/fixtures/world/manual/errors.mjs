// fallow-ignore-file unused-file -- vocabulary for `mock.override`, kept for tests that need an error answer; nothing imports it yet.
// Named error answers for `mock.override(key, spec)`: a GraphQL error in a 200 answer, and a network-level failure.
// GraphQL errors in a 200 answer are not retried by the app's RetryLink; HTTP errors other than 400, 403, 404 are.

/** A GraphQL error answer for any key. */
export const graphqlError = (
  message = "mock: GraphQL error",
  code = "INTERNAL_SERVER_ERROR"
) => ({
  data: null,
  errors: [{ message, extensions: { code } }],
});

/** The answer of a non-null root field (event, location, page, tour) for an unknown slug. */
export const notFoundError = (message = "Not found") =>
  graphqlError(message, "NOT_FOUND");

/** An HTTP failure answer (retried by the app unless the status is 400, 403 or 404). */
export const httpError = (status = 500) => ({
  status,
  body: { error: `mock: HTTP ${status}` },
});
