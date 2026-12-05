import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gql } from "@apollo/client";
import { CombinedGraphQLErrors, ServerError } from "@apollo/client/errors";
import { getApolloClient } from "~/services";
import { settingsQueryPartial } from "~/graphql";
import { isRecord } from "~/utils/apiJson";
import { stubWorldFetch } from "./worldFetch";

// The read of a location detail, as the location module sends it (same root fields, so the same key).
const locationRead = gql`
  query ($slug: String!) {
    ${settingsQueryPartial}
    location(slug: $slug) {
      id
      slug
    }
  }
`;

const read = (slug: string) =>
  getApolloClient().query({ query: locationRead, variables: { slug } });

describe("worldFetch: the real client against the recorded world", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("answers a recorded read through the client", async () => {
    const { calls, ready } = stubWorldFetch();
    await ready;
    const result = await read("location-complete-de");
    expect(result.error).toBeUndefined();
    expect(
      isRecord(result.data) &&
        isRecord(result.data.location) &&
        result.data.location.slug
    ).toBeTruthy();
    expect(calls).toHaveLength(1);
    expect(calls[0].key).toBe("frontendSettings+location");
    expect(calls[0].variables).toEqual({ slug: "location-complete-de" });
    expect(calls[0].headers.accept).toBe("*/*");
  });

  it("serves the next test from an empty cache", async () => {
    const { calls, ready } = stubWorldFetch();
    await ready;
    await read("location-complete-de");
    expect(calls).toHaveLength(1);
  });

  it("reports a recorded NOT_FOUND answer as combined GraphQL errors", async () => {
    const { calls, ready } = stubWorldFetch();
    await ready;
    const result = await read("does-not-exist");
    expect(CombinedGraphQLErrors.is(result.error)).toBe(true);
    expect(
      (result.error as CombinedGraphQLErrors).errors.map(
        (e) => e.extensions?.code
      )
    ).toEqual(["NOT_FOUND"]);
    expect(calls).toHaveLength(1);
  });

  it("gives a 404 as a ServerError and asks once", async () => {
    const { calls, ready } = stubWorldFetch({
      "frontendSettings+location": () => ({
        status: 404,
        body: { data: null, errors: [{ message: "gone" }] },
      }),
    });
    await ready;
    const result = await read("location-complete-de");
    expect(ServerError.is(result.error)).toBe(true);
    expect((result.error as ServerError).statusCode).toBe(404);
    expect(calls).toHaveLength(1);
  });

  describe("a 500 answer (fake timers: the RetryLink waits between attempts)", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    it("gives a ServerError with that status after three attempts", async () => {
      const { calls, ready } = stubWorldFetch({
        "frontendSettings+location": () => ({
          status: 500,
          body: { data: null, errors: [{ message: "boom" }] },
        }),
      });
      await ready;
      const pending = read("location-complete-de");
      await vi.advanceTimersByTimeAsync(60000);
      const result = await pending;
      expect(ServerError.is(result.error)).toBe(true);
      expect((result.error as ServerError).statusCode).toBe(500);
      expect(calls).toHaveLength(3);
    });
  });

  it("fails loudly on a request nobody recorded", async () => {
    const { unmatched, ready } = stubWorldFetch();
    await ready;
    // a rejected fetch is a network error, which the RetryLink asks again: fake timers skip the waits
    vi.useFakeTimers();
    const pending = read("no-such-slug");
    await vi.advanceTimersByTimeAsync(60000);
    const result = await pending;
    expect(result.error).toBeDefined();
    expect(String(result.error)).toContain("no recorded answer");
    expect(unmatched).toHaveLength(3);
    expect(unmatched[0]).toContain("frontendSettings+location");
  });
});
