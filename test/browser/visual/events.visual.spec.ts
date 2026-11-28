import { test } from "../fixtures";
import { recordedData } from "../content/helpers";
import { PATHS, declineTracking } from "../events/helpers";
import { SHOT_TIMEOUT, shoot } from "./helpers";

// Visual baselines of the event pages (D45): list and detail page at phone and desktop (the card switches at 720 px),
// English once per route pair at desktop. The export dialog of the detail page is one more shot.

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

  // the viewport, not the full page: the dialog is fixed and the page behind it is locked
  test("/veranstaltung/<slug> with the export dialog open", async ({ page, map }) =>
    shoot(page, {
      path: PATHS.detailDe("event-complete"),
      name: "event-detail-ics-dialog",
      map,
      ready: async (p) => {
        await p.getByRole("heading", { level: 1 }).first().waitFor({ state: "visible" });
        await p.getByRole("button", { name: "Termin(e) als iCal/ICS exportieren" }).click();
        await p.getByRole("dialog").waitFor({ state: "visible" });
        await p.getByText("Outlook legt", { exact: false }).waitFor({ state: "visible" });
      },
    }));
});

// An event with its own place, a full address and directions, set by hand on `Event: complete` (the shot predates the
// seed's own-place events and stays independent of them). The Next.js server
// renders the page from that answer, so the test needs the serial pass (dev server, one worker): @serial-server.
test.describe("visual: event page with an own place", { tag: ["@desktop", "@serial-server"] }, () => {
  test("/veranstaltung/<slug> with an own place, a full address and directions", async ({ page, mock, map }) => {
    const data = recordedData("frontendSettings+event", (v) => v.slug === "event-complete-de");
    Object.assign(data.event, {
      hasOwnPlace: true,
      lat: 52.5208,
      lng: 13.4094,
      fullAddress: { street1: "Karl-Marx-Allee", houseNumber: "1", postCode: "10178", city: "Berlin" },
      directions: "Ab U-Bahnhof Schillingstraße zwei Minuten nach links,\ndann durch den Hof zum Eingang im Seitenflügel.",
    });
    await mock.override("frontendSettings+event", { data });
    await shoot(page, {
      path: PATHS.detailDe("event-complete"),
      name: "event-detail-own-place",
      map,
      fullPage: true,
      ready: (p) => p.getByText("Anfahrt / Wegbeschreibung").waitFor({ state: "visible" }),
    });
  });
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
