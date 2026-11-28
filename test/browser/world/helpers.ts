import type { BrowserContext } from "@playwright/test";
import { NEXT_ORIGIN } from "../fixtures/ports";

/** Stores "no tracking" so the consent banner does not cover the page. */
export async function declineTracking(context: BrowserContext) {
  await context.addCookies([
    { name: "cm-allow-tracking", value: "no", url: NEXT_ORIGIN },
  ]);
}
