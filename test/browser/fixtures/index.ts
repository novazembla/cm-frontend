import { test as base, expect } from "@playwright/test";
import { PINNED_NOW, type ClockMode } from "./clock";
import {
  closePages,
  installGuard,
  serverGuardLog,
  type Guard,
} from "./network-guard";
import { MockApi, TEST_ID_HEADER } from "./mock-api";
import { MOCK_ORIGIN } from "./ports";
import { MapHelper } from "./map";
import { withPageCoverage } from "./coverage";

export { expect };
export type { MockRow, OverrideSpec } from "./mock-api";
export { PINNED_NOW };

/** The bands a page spec runs in unless it needs another one. */
export const DEFAULT_BANDS = [
  "@mobile",
  "@mobile-landscape",
  "@phablet-landscape",
  "@tablet-landscape",
  "@desktop",
];

export type ConsoleEntry = { type: string; text: string };

type Options = {
  /** The mock API scenario; the recorded world unless a spec asks for another. */
  scenario: string;
  /** "flat": no tiles; "real": the style of the cm-map container. */
  mapStyle: "flat" | "real";
  /** "flowing": time runs on from the pin; "fixed": it stands still; "off": the real clock. */
  clock: ClockMode;
};

type Fixtures = {
  /** Unique per test run (also per repeat and retry); it keys what the mock keeps for this test. */
  testKey: string;
  /** True in a serial project (project metadata `serial`): the test owns the mock and the Next.js server while it runs. */
  serial: boolean;
  guard: Guard;
  mock: MockApi;
  map: MapHelper;
  pageConsole: { messages(): ConsoleEntry[] };
  harness: undefined;
};

export const test = base.extend<Options & Fixtures>({
  scenario: ["world", { option: true }],
  mapStyle: ["flat", { option: true }],
  clock: ["flowing", { option: true }],

  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the fixtures a fixture needs from this pattern, and it needs none
  testKey: async ({}, use, testInfo) => {
    await use(
      `${testInfo.testId}-${testInfo.repeatEachIndex}-${testInfo.retry}`
    );
  },
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the fixtures a fixture needs from this pattern, and it needs none
  serial: async ({}, use, testInfo) => {
    await use(testInfo.project.metadata?.serial === true);
  },

  // Registered before any page exists; a blocked request fails the test at teardown.
  // Deliberately a plain Error and not an expect(): the bug check reads expect() as a proof by assertion.
  guard: [
    async ({ context, serial }, use) => {
      const server = serverGuardLog(serial);
      const { guard, blocked } = await installGuard(context, server);
      await use(guard);
      // the pages go first (the guard stays installed on the context), so a late request cannot slip past
      await closePages(context);
      const refused = server.newLines();
      if (refused.length)
        throw new Error(
          `${refused[0]}${refused.length > 1 ? ` (+${refused.length - 1} more)` : ""}`
        );
      if (blocked.length) {
        throw new Error(
          `network guard: blocked requests outside 127.0.0.1: ${blocked.join(", ")}`
        );
      }
    },
    { auto: true },
  ],

  mock: [
    async ({ scenario, mapStyle, context, testKey, serial }, use) => {
      const mock = new MockApi(testKey, serial);
      // The browser's requests to the mock carry the id the mock keys its state by. Only to the mock: cm-map would
      // have to allow the header in a preflight. A serial test also sees the requests without an id.
      await context.route(`${MOCK_ORIGIN}/**`, (route) =>
        route.fallback({
          headers: { ...route.request().headers(), [TEST_ID_HEADER]: testKey },
        })
      );
      await mock.begin(scenario, mapStyle);
      let unmatched: Awaited<ReturnType<MockApi["takeUnmatched"]>> = [];
      try {
        await use(mock);
        await closePages(context); // before the check, so no late request escapes it
        unmatched = await mock.takeUnmatched();
      } finally {
        await mock.end();
      }
      if (unmatched.length) {
        const list = unmatched
          .map((r) => `${r.method} ${r.path} [${r.key}]`)
          .join(", ");
        throw new Error(`mock-api: unmatched requests: ${list}`);
      }
    },
    { auto: true },
  ],

  // Installs the pinned clock before the first navigation; context-wide, so new tabs get it too.
  harness: [
    async ({ context, clock, guard }, use) => {
      void guard; // the guard goes first, so it is in place before the page is created
      // A production build prefetches the page data (`/_next/data/...`) of every link in view, and Next runs the target's
      // `getStaticProps` on the server for each of them. That asks the mock for pages no test is about, answers 404 for
      // links to pages the seed lacks, and logs the answer as a console error. Next marks such a request with the header
      // `purpose: prefetch` (`fetchNextData` in next/dist/shared/lib/router/router.js) and ignores a prefetch that
      // fails (`.catch(() => false)`), dropping its cache entry. So the page's `fetch` rejects those requests before they
      // leave the browser: no request, no console error, no failed-request event, and nothing stale in Next's data cache
      // (an empty 204 would stay there for the real navigation). A navigation's own data request has no such header.
      await context.addInitScript(() => {
        const realFetch = window.fetch.bind(window);
        window.fetch = (input, init) => {
          const url =
            typeof input === "string"
              ? input
              : input instanceof URL
                ? input.href
                : input.url;
          const headers = new Headers(
            init?.headers ??
              (input instanceof Request ? input.headers : undefined)
          );
          if (
            headers.get("purpose") === "prefetch" &&
            new URL(url, window.location.href).pathname.includes("/_next/data/")
          ) {
            return Promise.reject(new TypeError("Failed to fetch"));
          }
          return realFetch(input, init);
        };
      });
      if (clock !== "off") {
        await context.clock.install({ time: new Date(PINNED_NOW) });
        if (clock === "fixed")
          await context.clock.setFixedTime(new Date(PINNED_NOW));
      }
      await use(undefined);
    },
    { auto: true },
  ],

  pageConsole: [
    async ({ page }, use, testInfo) => {
      const entries: ConsoleEntry[] = [];
      page.on("console", (m) => {
        if (m.type() === "error" || m.type() === "warning")
          entries.push({ type: m.type(), text: m.text() });
      });
      page.on("pageerror", (e) =>
        entries.push({ type: "pageerror", text: e.message })
      );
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

  // Plain page in a normal run; in a coverage run the page's scripts are measured (fixtures/coverage.ts).
  page: async ({ page }, use) => {
    await withPageCoverage(page, () => use(page));
  },

  map: async ({ page }, use) => {
    await use(new MapHelper(page));
  },
});
