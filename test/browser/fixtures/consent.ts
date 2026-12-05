import type { BrowserContext } from "@playwright/test";

/** The local storage key of the tracking choice (utils/storedChoices.ts). */
export const CONSENT_KEY = "cm-allow-tracking";

/**
 * Stores "no tracking" in every page of the context before its scripts run, so the consent banner does not cover the
 * page. The choice expires far in the future, so the pinned clock of the page tests cannot make it run out.
 */
export async function declineTracking(context: BrowserContext) {
  await context.addInitScript((key) => {
    try {
      if (localStorage.getItem(key) === null)
        localStorage.setItem(
          key,
          JSON.stringify({ choice: "no", expires: "2999-01-01T00:00:00.000Z" })
        );
    } catch {
      // a page without storage (about:blank, an opaque origin) has no banner either
    }
  }, CONSENT_KEY);
}
