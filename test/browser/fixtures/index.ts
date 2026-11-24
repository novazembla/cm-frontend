import { test as base, expect } from "@playwright/test";
import { PINNED_NOW, type ClockMode } from "./clock";
import { closePages, installGuard, serverGuardLog, type Guard } from "./network-guard";
import { MockApi } from "./mock-api";
import { MapHelper } from "./map";

export { expect };
export type { MockRow, OverrideSpec } from "./mock-api";
export { PINNED_NOW };

/** The bands a page spec runs in unless it needs another one. */
export const DEFAULT_BANDS = ["@mobile", "@mobile-landscape", "@phablet-landscape", "@tablet-landscape", "@desktop"];

export type ConsoleEntry = { type: string; text: string };

type Options = {
  /** The mock API scenario; the smoke scenario until the recorded world exists. */
  scenario: string;
  /** "flat": no tiles; "real": the style of the cm-map container. */
  mapStyle: "flat" | "real";
  /** "flowing": time runs on from the pin; "fixed": it stands still; "off": the real clock. */
  clock: ClockMode;
};

type Fixtures = {
  guard: Guard;
  mock: MockApi;
  map: MapHelper;
  pageConsole: { messages(): ConsoleEntry[] };
  harness: void;
};

export const test = base.extend<Options & Fixtures>({
  scenario: ["smoke", { option: true }],
  mapStyle: ["flat", { option: true }],
  clock: ["flowing", { option: true }],

  // Registered before any page exists; a blocked request fails the test at teardown.
  // Deliberately a plain Error and not an expect(): the bug check reads expect() as a proof by assertion.
  guard: [
    async ({ context }, use) => {
      const server = serverGuardLog();
      const { guard, blocked } = await installGuard(context, server);
      await use(guard);
      // the pages go first (the guard stays installed on the context), so a late request cannot slip past
      await closePages(context);
      const refused = server.newLines();
      if (refused.length) throw new Error(`${refused[0]}${refused.length > 1 ? ` (+${refused.length - 1} more)` : ""}`);
      if (blocked.length) {
        throw new Error(`network guard: blocked requests outside 127.0.0.1: ${blocked.join(", ")}`);
      }
    },
    { auto: true },
  ],

  mock: [
    async ({ scenario, mapStyle, context }, use) => {
      const mock = new MockApi();
      await mock.begin(scenario, mapStyle);
      await use(mock);
      await closePages(context); // before the check, so nothing leaks into the next test's reset
      const unmatched = await mock.takeUnmatched();
      if (unmatched.length) {
        const list = unmatched.map((r) => `${r.method} ${r.path} [${r.key}]`).join(", ");
        throw new Error(`mock-api: unmatched requests: ${list}`);
      }
    },
    { auto: true },
  ],

  // Installs the pinned clock before the first navigation; context-wide, so new tabs get it too.
  harness: [
    async ({ context, clock, guard }, use) => {
      void guard; // the guard goes first, so it is in place before the page is created
      if (clock !== "off") {
        await context.clock.install({ time: new Date(PINNED_NOW) });
        if (clock === "fixed") await context.clock.setFixedTime(new Date(PINNED_NOW));
      }
      await use();
    },
    { auto: true },
  ],

  pageConsole: [
    async ({ page }, use, testInfo) => {
      const entries: ConsoleEntry[] = [];
      page.on("console", (m) => {
        if (m.type() === "error" || m.type() === "warning") entries.push({ type: m.type(), text: m.text() });
      });
      page.on("pageerror", (e) => entries.push({ type: "pageerror", text: e.message }));
      await use({ messages: () => entries.slice() });
      if (testInfo.status !== testInfo.expectedStatus && entries.length) {
        await testInfo.attach("console", {
          body: entries.map((e) => `${e.type}: ${e.text}`).join("\n"),
          contentType: "text/plain",
        });
      }
    },
    { auto: true },
  ],

  map: async ({ page }, use) => {
    await use(new MapHelper(page));
  },
});
