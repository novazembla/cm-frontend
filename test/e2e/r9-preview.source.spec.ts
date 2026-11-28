import { expect, test } from "./fixtures";
import { apiOrigin, NEXT_ORIGIN, PREVIEW_SECRET } from "./env";
import { expectPath, h1, SEED, type Lang } from "./helpers";

// R9 preview mode: a draft location is not public, but opens through `/api/preview` with a token the API issues.
// The API has no preview secret; the secret belongs to the frontend. The token comes from a login in Node
// (the seed's editor); it lives 40 minutes and gives read access.

const LANGS: Lang[] = ["de", "en"];

async function previewToken(): Promise<string> {
  const res = await fetch(`${apiOrigin()}/graphql`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `mutation { authLogin(scope: "backend", email: "editor@user.com", password: "editor") { tokens { preview { token expires } } } }`,
    }),
  });
  const json = (await res.json()) as {
    data?: { authLogin?: { tokens?: { preview?: { token?: string } } } };
  };
  const token = json.data?.authLogin?.tokens?.preview?.token;
  if (!token)
    throw new Error(
      `the API gave no preview token (HTTP ${res.status}): ${JSON.stringify(json).slice(0, 200)}`
    );
  return token;
}

const previewUrl = (token: string, slug: string, secret = PREVIEW_SECRET) =>
  `${NEXT_ORIGIN}/api/preview?secret=${encodeURIComponent(secret)}&token=${encodeURIComponent(token)}&slug=${encodeURIComponent(slug)}`;

test("R9-1 the preview route refuses a wrong secret", async ({ request }) => {
  const res = await request.get(
    previewUrl("any-token", "/", "not-the-secret"),
    { maxRedirects: 0 }
  );
  expect(res.status()).toBe(401);
});

for (const lang of LANGS) {
  test(`R9-2 ${lang}: a draft location is not found without preview and opens with a token from the API`, async ({
    page,
  }) => {
    const draft = SEED.location.draft;
    const plain = await page.goto(draft.path[lang]);
    expect(plain?.status()).toBe(404);

    const token = await previewToken();
    await page.goto(previewUrl(token, draft.path[lang]));
    await expectPath(page, draft.path[lang]);
    await expect(h1(page, draft.title[lang])).toBeVisible();
  });
}
