import { MOCK_ORIGIN, NEXT_ORIGIN } from "../fixtures/ports";
import { expect, test } from "../fixtures";

test.use({ scenario: "smoke" });

test.describe("mock API", { tag: ["@mobile", "@desktop"] }, () => {
  test("server-side and browser-side GraphQL of a page reach the mock", async ({
    page,
    mock,
  }) => {
    await page.goto("/veranstaltungen");

    // the server side: getStaticProps of the page
    const server = await mock.waitForRequest(
      "frontendSettings",
      (r) => r.side === "server"
    );
    expect(server.status).toBe(200);

    // the browser side: the page's own query; this also proves a .env file cannot redirect it
    const browser = await mock.waitForRequest(
      "events",
      (r) => r.side === "browser"
    );
    expect(browser.origin).toBe(NEXT_ORIGIN);
    expect(browser.status).toBe(200);
  });

  test("an unknown operation is answered with an error and logged as unmatched", async ({
    request,
    mock,
  }) => {
    const res = await request.post(`${MOCK_ORIGIN}/graphql`, {
      data: {
        operationName: "noSuchThing",
        query: "query noSuchThing { noSuchThing { id } }",
        variables: {},
      },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data).toBeNull();
    expect(body.errors[0].extensions.code).toBe("MOCK_UNKNOWN_OPERATION");
    expect(body.errors[0].message).toContain('"noSuchThing"');

    const unmatched = await mock.takeUnmatched(); // taken: this test expected it
    expect(unmatched.map((r) => r.key)).toEqual(["noSuchThing"]);
  });
});
