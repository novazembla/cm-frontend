import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";
import handler from "~/pages/api/sitemap/[file]";

// The sitemap route passes the API's sitemap through. The API is not GraphQL here, so the cases are: it answers,
// it answers an error status, it is not reachable.
afterEach(() => vi.restoreAllMocks());

async function callSitemap(file: unknown) {
  const out: {
    status?: number;
    body?: unknown;
    headers: Record<string, string>;
  } = { headers: {} };
  const res = {
    setHeader(k: string, v: string) {
      out.headers[k] = v;
    },
    status(code: number) {
      out.status = code;
      return res;
    },
    send(body: unknown) {
      out.body = body;
      return res;
    },
  };
  await handler(
    { query: { file } } as unknown as NextApiRequest,
    res as unknown as NextApiResponse
  );
  return out;
}

const stubApi = (impl: () => Promise<Response>) => {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("sitemap route (pages/api/sitemap/[file])", () => {
  it("passes the sitemap of the API through with its content type, and never lets a cache keep it", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
    const fetchMock = stubApi(
      async () =>
        new Response("<urlset/>", {
          status: 200,
          headers: { "content-type": "application/xml" },
        })
    );
    const out = await callSitemap("sitemap.xml");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/sitemap/sitemap.xml"
    );
    expect(out.status).toBe(200);
    expect(out.body).toBe("<urlset/>");
    expect(out.headers["Content-Type"]).toBe("application/xml");
    expect(out.headers["Cache-Control"]).toBe("no-cache, must-revalidate");
  });

  it.each([
    ["../etc/passwd"],
    ["other.xml"],
    ["sitemap.txt"],
    [undefined],
    [["sitemap.xml"]],
  ])("refuses the file %j with 400 and asks the API nothing", async (file) => {
    const fetchMock = stubApi(async () => new Response(""));
    const out = await callSitemap(file);
    expect(out.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("an unknown sitemap (the API says 404) answers 404", async () => {
    stubApi(async () => new Response("not found", { status: 404 }));
    expect((await callSitemap("sitemap_none.xml")).status).toBe(404);
  });

  it("an API that answers HTTP 500 gives 500", async () => {
    stubApi(async () => new Response("boom", { status: 500 }));
    expect((await callSitemap("sitemap.xml")).status).toBe(500);
  });

  it("an API that cannot be reached gives 500 with a plain message, not a crash", async () => {
    stubApi(async () => {
      throw new TypeError("fetch failed");
    });
    const out = await callSitemap("sitemap.xml");
    expect(out.status).toBe(500);
    expect(out.body).toBe("Internal server error");
  });
});
