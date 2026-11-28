import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as home from "~/pages/index";
import * as ort from "~/pages/ort/[slug]";
import * as seite from "~/pages/seite/[slug]";
import * as veranstaltungen from "~/pages/veranstaltungen/index";
import { getApolloClient } from "~/services";

// What the API sees of a read, taken from the real Apollo client with only `fetch` replaced: the method, the
// `Accept` and `content-type` headers, and the preview token, which goes only with a preview read that has a token.
// previewMatrix.ts pins the same rule at the level of the call options; this file pins it on the wire.
type Request = {
  url: string;
  method: string;
  headers: Record<string, string>;
  operationName: string;
};
let requests: Request[];

beforeEach(async () => {
  requests = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (
        url: string,
        init: { method: string; headers: Record<string, string>; body: string }
      ) => {
        const body = JSON.parse(init.body);
        requests.push({
          url: String(url),
          method: init.method,
          headers: Object.fromEntries(
            Object.entries(init.headers).map(([k, v]) => [k.toLowerCase(), v])
          ),
          operationName: body.operationName,
        });
        return new Response(JSON.stringify({ data: {} }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
    )
  );
  await getApolloClient().clearStore();
});
afterEach(() => vi.restoreAllMocks());

const PREVIEW = { preview: true, previewData: { accessToken: "tok-1" } };

describe("the request of a read", () => {
  it("is a POST with the JSON content type, accepts anything, and carries no authorization", async () => {
    await home.getStaticProps({ locale: "de" } as never);

    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("POST");
    expect(requests[0].headers["content-type"]).toBe("application/json");
    expect(requests[0].headers.accept).toBe("*/*");
    expect(requests[0].headers.authorization).toBeUndefined();
    expect(requests[0].url).toMatch(/\/graphql\/?$/);
  });

  it("is the same for the settings read of a list page", async () => {
    await veranstaltungen.getStaticProps({ locale: "de" } as never);

    expect(requests.length).toBeGreaterThan(0);
    for (const request of requests) {
      expect(request.method).toBe("POST");
      expect(request.headers["content-type"]).toBe("application/json");
      expect(request.headers.accept).toBe("*/*");
      expect(request.headers.authorization).toBeUndefined();
    }
  });
});

describe("the preview token on the wire", () => {
  it.each([
    [
      "homepage",
      () => home.getStaticProps({ locale: "de", ...PREVIEW } as never),
    ],
    [
      "location page (ort)",
      () =>
        ort.getStaticProps({
          locale: "de",
          params: { slug: "x" },
          ...PREVIEW,
        } as never),
    ],
    [
      "content page (seite)",
      () =>
        seite.getStaticProps({
          locale: "de",
          params: { slug: "x" },
          ...PREVIEW,
        } as never),
    ],
  ])("a preview read of the %s sends the bearer token", async (_name, run) => {
    await run();

    expect(requests.length).toBeGreaterThan(0);
    expect(requests[0].headers.authorization).toBe("Bearer tok-1");
    expect(requests[0].headers["content-type"]).toBe("application/json");
    expect(requests[0].headers.accept).toBe("*/*");
  });

  it.each([
    [
      "a normal read, with preview data around",
      { preview: false, previewData: { accessToken: "tok-1" } },
    ],
    ["a read without preview fields", {}],
    ["a preview read without a token", { preview: true, previewData: {} }],
  ])("%s sends no token", async (_name, extra) => {
    await home.getStaticProps({ locale: "de", ...extra } as never);

    expect(requests).toHaveLength(1);
    expect(requests[0].headers.authorization).toBeUndefined();
  });

  it("a preview read does not leave its token on the next normal read", async () => {
    await home.getStaticProps({ locale: "de", ...PREVIEW } as never);
    await getApolloClient().clearStore();
    await home.getStaticProps({ locale: "de" } as never);

    expect(requests).toHaveLength(2);
    expect(requests[0].headers.authorization).toBe("Bearer tok-1");
    expect(requests[1].headers.authorization).toBeUndefined();
  });
});
