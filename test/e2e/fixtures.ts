import { test as base, expect } from "@playwright/test";
import { withPageCoverage } from "../browser/fixtures/coverage";
import { MapHelper } from "../browser/fixtures/map";
import { closePages, serverGuardLog } from "../browser/fixtures/network-guard";
import { NEXT_ORIGIN } from "./env";
import { installGuard } from "./guard";

export { expect };

const CONSENT_COOKIE = "cm-allow-tracking";

type Fixtures = {
  /** Auto: the network guard (browser and server side) and the stored "no tracking" choice, before any page exists. */
  harness: void;
  map: MapHelper;
};

export const test = base.extend<Fixtures>({
  harness: [
    async ({ context }, use) => {
      const server = serverGuardLog();
      const blocked = await installGuard(context);
      await context.addCookies([
        { name: CONSENT_COOKIE, value: "no", url: NEXT_ORIGIN },
      ]);
      await use();
      // the pages go first (the guard stays installed on the context), so a late request cannot slip past
      await closePages(context);
      const refused = server.newLines();
      if (refused.length)
        throw new Error(
          `${refused[0]}${refused.length > 1 ? ` (+${refused.length - 1} more)` : ""}`
        );
      if (blocked.length)
        throw new Error(
          `network guard: blocked requests outside 127.0.0.1: ${blocked.join(", ")}`
        );
    },
    { auto: true },
  ],
  // Plain page in a normal run; in a coverage run the page's scripts are measured (browser/fixtures/coverage.ts).
  page: async ({ page }, use) => {
    await withPageCoverage(page, () => use(page));
  },
  map: async ({ page }, use) => {
    await use(new MapHelper(page));
  },
});
