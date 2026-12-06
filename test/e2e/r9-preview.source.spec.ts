import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { ADMIN_ORIGIN, apiOrigin, NEXT_ORIGIN } from "./env";
import { expectPath, h1, SEED, type Lang } from "./helpers";

// R9 preview mode: a draft location is not public, but opens through `POST /api/preview` with a sealed ticket the API
// issues. The key belongs to the API and the website; the browser only carries the ticket. The ticket comes from the
// API's `previewTicket` with an access token of a login in Node (the seed's editor), and is posted by a form on a
// page of the admin app's origin (PREVIEW_ORIGIN of the e2e server), as the admin app does it. A post from any other
// origin is refused.

const LANGS: Lang[] = ["de", "en"];

async function graphql<T>(
  query: string,
  variables: Record<string, unknown> = {},
  bearer?: string
): Promise<T> {
  const res = await fetch(`${apiOrigin()}/graphql`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await res.json()) as { data?: T };
  if (!json.data)
    throw new Error(
      `the API gave no data (HTTP ${res.status}): ${JSON.stringify(json).slice(0, 200)}`
    );
  return json.data;
}

async function previewTicket(path: string): Promise<string> {
  const login = await graphql<{
    authLogin: { tokens: { access: { token: string } } };
  }>(
    `mutation { authLogin(scope: "backend", email: "editor@user.com", password: "editor") { tokens { access { token } } } }`
  );
  const data = await graphql<{ previewTicket: { ticket: string } }>(
    `mutation ($path: String!) { previewTicket(path: $path) { ticket expires } }`,
    { path },
    login.authLogin.tokens.access.token
  );
  return data.previewTicket.ticket;
}

/** A page on `origin` with a form that posts the ticket to the website, like the admin app. */
async function openFormPage(page: Page, ticket: string, origin: string) {
  const formUrl = `${origin}/preview-form-for-the-test`;
  await page.route(formUrl, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><title>form</title>
<form method="post" action="${NEXT_ORIGIN}/api/preview">
  <input type="hidden" name="ticket" value="${ticket}">
  <button type="submit">Open preview</button>
</form>`,
    })
  );
  await page.goto(formUrl);
}

const submit = (page: Page) =>
  page.getByRole("button", { name: "Open preview" }).click();

test("R9-1 the preview route refuses a bad ticket and a GET", async ({
  request,
}) => {
  const bad = await request.post(`${NEXT_ORIGIN}/api/preview`, {
    headers: { origin: ADMIN_ORIGIN },
    form: { ticket: "v1.not-a-ticket" },
    maxRedirects: 0,
  });
  expect(bad.status()).toBe(401);
  expect(
    bad.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie")
  ).toEqual([]);

  const get = await request.get(`${NEXT_ORIGIN}/api/preview`, {
    maxRedirects: 0,
  });
  expect(get.status()).toBe(405);
  expect(get.headers().allow).toBe("POST");
});

for (const lang of LANGS) {
  test(`R9-2 ${lang}: a draft location is not found without preview and opens with a ticket from the API posted from the admin origin`, async ({
    page,
    context,
  }) => {
    const draft = SEED.location.draft;
    const plain = await page.goto(draft.path[lang]);
    expect(plain?.status()).toBe(404);

    await openFormPage(
      page,
      await previewTicket(draft.path[lang]),
      ADMIN_ORIGIN
    );
    const posted = page.waitForResponse(
      (res) =>
        res.url() === `${NEXT_ORIGIN}/api/preview` &&
        res.request().method() === "POST"
    );
    await submit(page);
    const answer = await posted;
    expect(answer.status()).toBe(303);
    expect(answer.headers().location).toBe(draft.path[lang]);

    await expectPath(page, draft.path[lang]);
    await expect(h1(page, draft.title[lang])).toBeVisible();
    const names = (await context.cookies(NEXT_ORIGIN)).map((c) => c.name);
    expect(names).toContain("__prerender_bypass");
    expect(names).toContain("__next_preview_data");
  });
}

test("R9-3 a good ticket posted from a page of another origin answers 403 and sets no preview cookie", async ({
  page,
  context,
}) => {
  const draft = SEED.location.draft;
  await openFormPage(page, await previewTicket(draft.path.de), apiOrigin());
  const posted = page.waitForResponse(
    (res) =>
      res.url() === `${NEXT_ORIGIN}/api/preview` &&
      res.request().method() === "POST"
  );
  await submit(page);
  const answer = await posted;

  expect(answer.status()).toBe(403);
  expect(
    (await answer.headersArray()).filter(
      (h) => h.name.toLowerCase() === "set-cookie"
    )
  ).toEqual([]);
  expect(await context.cookies(NEXT_ORIGIN)).toEqual([]);
  const plain = await page.goto(draft.path.de);
  expect(plain?.status()).toBe(404);
});
