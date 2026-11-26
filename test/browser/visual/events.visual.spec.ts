import { test } from "../fixtures";
import { PATHS, declineTracking } from "../events/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";

// Visual baselines of the event pages (D45): list and detail page at phone and desktop (the card switches at 720 px),
// English once per route pair at desktop.

test.use({ clock: "fixed" });
test.beforeEach(async ({ context }) => {
  test.setTimeout(SHOT_TIMEOUT);
  await declineTracking(context);
});

test.describe("visual: event pages", { tag: ["@mobile", "@desktop"] }, () => {
  test("/veranstaltungen", async ({ page, mock, map }) =>
    shoot(page, {
      path: PATHS.listDe,
      name: "event-list",
      map,
      fullPage: true,
      ready: async (p) => {
        await mock.waitForRequest("events");
        await p.getByRole("heading", { level: 2 }).first().waitFor({ state: "visible" });
      },
    }));

  test("/veranstaltung/<slug>", async ({ page, map }) =>
    shoot(page, {
      path: PATHS.detailDe("event-complete"),
      name: "event-detail",
      map,
      fullPage: true,
      ready: (p) => p.getByRole("heading", { level: 1 }).first().waitFor({ state: "visible" }),
    }));
});

test.describe("visual: event pages in English", { tag: ["@desktop"] }, () => {
  test("/en/events", async ({ page, mock, map }) =>
    shoot(page, {
      path: "/en/events",
      name: "event-list-en",
      map,
      fullPage: true,
      ready: async (p) => {
        await mock.waitForRequest("events");
        await p.getByRole("heading", { level: 2 }).first().waitFor({ state: "visible" });
      },
    }));

  test("/en/event/<slug>", async ({ page, map }) =>
    shoot(page, {
      path: "/en/event/event-complete-en",
      name: "event-detail-en",
      map,
      fullPage: true,
      ready: (p) => p.getByRole("heading", { level: 1 }).first().waitFor({ state: "visible" }),
    }));
});
