import { expect, test } from "../fixtures";

// What `next.config.mjs` does through the real Next.js server: the sitemap rewrites, the open CORS header on every route,
// and the static robots file. The sitemap handler itself is tested in jsdom (test/server-routes/sitemap.test.ts).

test.describe("next.config: sitemap rewrites", { tag: ["@desktop"] }, () => {
  // The mock API serves two sitemap files; each address below is one rewrite rule, and the body shows which file the handler asked for.
  const cases = [
    {
      path: "/sitemap.xml",
      rule: "the fixed address of the index",
      body: "<sitemapindex",
    },
    {
      path: "/sitemap_index.xml",
      rule: "the file pattern at the root",
      body: "<sitemapindex",
    },
    {
      path: "/sitemap/sitemap_index.xml",
      rule: "the file pattern in the folder",
      body: "<sitemapindex",
    },
    {
      path: "/sitemap/sitemap.xml",
      rule: "the file pattern in the folder, a list of pages",
      body: "<urlset",
    },
  ];
  for (const { path, rule, body } of cases) {
    test(`${path} reaches the sitemap handler (${rule})`, async ({
      request,
    }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toMatch(/^application\/xml/);
      expect(await res.text()).toContain(body);
    });
  }
});

test.describe("next.config: Access-Control-Allow-Origin", {
  tag: ["@desktop"],
}, () => {
  for (const [name, path, status] of [
    ["a page", "/", 200],
    ["an API route", "/api/preview", 401],
    ["an embed page", "/embed/search", 200],
  ] as const) {
    test(`${name} (${path}) allows every origin`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(status);
      expect(res.headers()["access-control-allow-origin"]).toBe("*");
    });
  }
});

test.describe("robots.txt", { tag: ["@desktop"] }, () => {
  test("/robots.txt answers 200 as plain text and allows every crawler", async ({
    request,
  }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(/^text\/plain/);
    const body = await res.text();
    expect(body).toContain("User-agent: *");
    expect(body).toContain("Allow: /");
  });
});
