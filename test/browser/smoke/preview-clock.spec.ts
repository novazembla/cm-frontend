import { PINNED_NOW, expect, test } from "../fixtures";
import { must } from "../../support/must";
import {
  sealPreviewTicket,
  TEST_PREVIEW_ORIGIN,
} from "../../support/previewTicket";

// The server clock of `next dev`, proven where it reaches a response: the preview cookie (the production test server is
// proven the same way by test/browser/embed/preview-clock.spec.ts in the main pass; smoke/ runs only in the dev pass).
// `/api/preview` signs `__next_preview_data` with the server's `Date.now()`, so the token's `iat` is the server's time. The server clock starts at the pin
// when the page-test server starts and runs on, so `iat` is the pin plus the server's age, and `exp - iat` is 15 minutes.
// Browser-only reason: the clock across the stack (the server process, a real response header).

// The ticket is sealed with `PREVIEW_KEY` of the page-test server (`playwright.config.ts`, `appEnv`); its `exp` is read
// against the server's pinned clock, so it counts from the pin.
const PIN = Math.floor(Date.parse(PINNED_NOW) / 1000);
const HOUR = 3600;
const ticket = () => sealPreviewTicket({ path: "/", exp: PIN + HOUR });

type Claims = { iat: number; exp: number };

async function preview(page: import("@playwright/test").Page) {
  const res = await page.request.post("/api/preview", {
    headers: { origin: TEST_PREVIEW_ORIGIN },
    form: { ticket: ticket() },
    maxRedirects: 0,
  });
  expect(res.status()).toBe(303);
  const cookie = res
    .headersArray()
    .filter((h) => h.name.toLowerCase() === "set-cookie")
    .map((h) => h.value)
    .find((v) => v.startsWith("__next_preview_data="));
  expect(cookie, "the preview data cookie").toBeDefined();
  const jwt = must(cookie).split(";")[0].slice("__next_preview_data=".length);
  return JSON.parse(
    Buffer.from(jwt.split(".")[1], "base64url").toString("utf8")
  ) as Claims;
}

test.describe("server clock under next dev", { tag: ["@desktop"] }, () => {
  test("the preview cookie is signed at the pinned time and valid for fifteen minutes", async ({
    page,
  }) => {
    const claims = await preview(page);
    expect(claims.iat).toBeGreaterThanOrEqual(PIN);
    // a real clock would not be at the pinned moment; the server's age since the start of the run stays far below a day
    expect(claims.iat - PIN).toBeLessThan(24 * HOUR);
    expect(claims.exp - claims.iat).toBe(15 * 60);
  });
});
