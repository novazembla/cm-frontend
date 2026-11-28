import type { Page } from "@playwright/test";
import { appConfig } from "../../../config";
import { expect, test } from "../fixtures";
import type { MapHelper } from "../fixtures/map";
import {
  WHERE_TOI_3,
  areFree,
  closeDrawerBelow992,
  declineTracking,
  geoPin,
  openMap,
  recordedIds,
  resultCount,
} from "./helpers";

// M2 the filter form and its URL, M8 what the map shows after a filter. (M3, the map in step with the list, is pinned in jsdom: test/map/filter-map-order.test.tsx.)
// Browser-only: the real router (reload of a filter address, the /en/map twin) and the real map. The request variables of the
// filter, the list and "load more", the keyword, the reset and the address written by the filter are pinned in jsdom
// (test/map/locations-filter.test.tsx, reset-button.test.tsx). The filter used: institution term 3 ("Erinnerungsorte"), the cluster switch.

const form = (page: Page) => page.locator("form");
const section = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

test.describe("filter and URL", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M2-2 the address of a filter reloads as the same filter: box ticked, same list, map ready", async ({
    page,
    map,
  }) => {
    await openMap(page, map, "/karte/toi=3");
    const n = recordedIds(WHERE_TOI_3).length;
    await expect.poll(() => resultCount(page)).toBe(n);
    await expect(
      page.getByRole("checkbox", { name: "Erinnerungsorte" })
    ).toBeChecked();

    await page.reload();
    await map.waitForCanvas();
    await map.waitForMapReady();
    await expect.poll(() => resultCount(page)).toBe(n);
    await expect(
      page.getByRole("checkbox", { name: "Erinnerungsorte" })
    ).toBeChecked();
    await expect(page).toHaveURL(/\/karte\/toi=3$/);
  });

  test("M2-4 the cluster switch swaps the map between clusters and single points, and the address follows it", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    expect((await map.uniqueFeatures("clusters")).length).toBeGreaterThan(0);

    await section(page, "Weitere Einstellungen").click();
    await form(page)
      .getByText("Naheliegende Orte gruppieren", { exact: true })
      .click();
    await expect(page).toHaveURL(/\/karte\/cluster=0$/);
    await expect
      .poll(
        async () => (await map.uniqueFeatures("unclustered-locations")).length
      )
      .toBeGreaterThan(0);
    expect(await map.uniqueFeatures("clusters")).toEqual([]);

    await form(page)
      .getByText("Naheliegende Orte gruppieren", { exact: true })
      .click();
    await expect(page).toHaveURL(/\/karte$/);
    await expect
      .poll(async () => (await map.uniqueFeatures("clusters")).length)
      .toBeGreaterThan(0);
    expect(await map.uniqueFeatures("unclustered-locations")).toEqual([]);
  });

  test("M2-6 the English twin takes the same address and shows English texts", async ({
    page,
    map,
  }) => {
    await openMap(page, map, "/en/map/toi=3");
    const n = recordedIds(WHERE_TOI_3).length;
    await expect.poll(() => resultCount(page)).toBe(n);
    await expect(
      page.getByText(`${n} location${n === 1 ? "" : "s"} found`)
    ).toBeVisible();
    await expect(page).toHaveURL(/\/en\/map\/toi=3$/);
    await expect(
      page.getByRole("button", { name: "Reset all filters" })
    ).toBeVisible();
  });
});

// the drawer and the controls cover different parts of the map per band (drawer from 992 px, phone layout below 720 px)
// The filter's sections: a closed section's controls cannot be seen or reached with the keyboard, an open one's can. jsdom cannot see this
// (the closed panel is hidden by a running animation), so it is checked here.
test.describe("filter sections", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("M2-7 the controls of a closed section are not visible and Tab skips them; after opening they are reached", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const header = section(page, "Einrichtungsart");
    const box = page.getByRole("checkbox", { name: "Erinnerungsorte" });
    if ((await header.getAttribute("aria-expanded")) === "true")
      await header.click();
    await expect(header).toHaveAttribute("aria-expanded", "false");
    await expect(box).toBeHidden();
    await header.focus();
    await page.keyboard.press("Tab");
    // the next stop is the button of the next section, not a control inside the closed one
    await expect(page.locator(":focus")).toHaveAttribute("aria-expanded", /.+/);
    await expect(page.locator(":focus")).not.toHaveAccessibleName(
      "Einrichtungsart"
    );

    await header.click();
    await expect(header).toHaveAttribute("aria-expanded", "true");
    await expect(box).toBeVisible();
    await header.focus();
    await page.keyboard.press("Tab");
    // the first stop inside the section: a checkbox (the list is sorted, so not necessarily the one looked at above)
    await expect(page.locator(":focus")).toHaveAttribute("type", "checkbox");
  });
});

test.describe("map after a filter", {
  tag: ["@mobile", "@tablet-landscape", "@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  // the fit eases to the camera it computed; the padding it fits into leaves the filtered points under the drawer on the wide bands
  test("M8-1 after a filter the map shows every filtered point, clear of the drawer, the controls and the edges", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map, "/karte/toi=3", "fitted");
    await expect
      .poll(() => resultCount(page))
      .toBe(recordedIds(WHERE_TOI_3).length);
    await closeDrawerBelow992(page, info);
    const coordinates = recordedIds(WHERE_TOI_3).flatMap((id) => {
      try {
        return [{ id, at: geoPin(`loc-${id}`).geometry.coordinates }];
      } catch {
        return []; // a location without a point on the map
      }
    });
    expect(coordinates.length).toBeGreaterThan(0);

    const hidden = async () =>
      page.evaluate((list) => {
        const out: number[] = [];
        const probe = window.cmMapProbe;
        if (!probe) throw new Error("the map probe is missing");
        for (const { id, at } of list) {
          const r = probe.screenPoint(at[0], at[1]);
          const inside =
            r.x >= 40 &&
            r.y >= 40 &&
            r.x <= innerWidth - 40 &&
            r.y <= innerHeight - 40;
          if (
            !inside ||
            !document.elementFromPoint(r.x, r.y)?.matches(".maplibregl-canvas")
          )
            out.push(id);
        }
        return out;
      }, coordinates);
    await map.waitForMapReady();
    await expect
      .poll(hidden, {
        message:
          "filtered locations that are off the screen or under the drawer",
      })
      .toEqual([]);
  });

  // the configured centre at zoom 13, in the part of the screen the drawer leaves free
  const expectFirstView = async (page: Page, map: MapHelper) => {
    await map.waitForMapReady();
    expect(await map.zoom()).toBeCloseTo(appConfig.zoom, 1);
    const at = await map.screenPoint(appConfig.lng, appConfig.lat);
    expect(
      await areFree(page, [at], 40),
      `the configured centre at ${JSON.stringify(at)} is clear of the drawer and the edges`
    ).toEqual([true]);
  };

  // the places are fitted only after a real filter; an unfiltered map keeps the configured centre and zoom
  test("M8-10 the first view of an unfiltered /karte is the configured centre at zoom 13", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map, "/karte", "fitted");
    await closeDrawerBelow992(page, info);
    await expectFirstView(page, map);
  });

  // a filter with no place leaves the view as it is: the first view still shows, not held back for a fit that has nothing to fit
  test("M8-11 a cold load of a filtered /karte address that matches no place shows the configured centre at zoom 13", async ({
    page,
    map,
    mock,
  }, info) => {
    // no place and no event pin matches: the list of ids and the feed of the event pins both answer with nothing
    await mock.override("locationsIds", {
      data: { locationIds: { ids: [], __typename: "LocationIDsQueryResult" } },
    });
    await page.route(/\/geojson\?terms=/, (route) =>
      route.fulfill({
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({ type: "FeatureCollection", features: [] }),
      })
    );
    await openMap(page, map, "/karte/toi=3", "fitted");
    await closeDrawerBelow992(page, info);
    await expectFirstView(page, map);
  });
});
