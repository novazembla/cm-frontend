import { expect, test } from "../fixtures";
import {
  REST_ZOOM,
  SAME_A,
  SAME_AT,
  SAME_B,
  SAME_NEXT,
  SPIDER_PLACE,
  VENUE_ID,
  areFree,
  bringIntoView,
  closeDrawerBelow992,
  declineTracking,
  dragBy,
  drawnGroupIds,
  frames,
  freePlaced,
  freeSpot,
  geojsonFeatures,
  groupOf,
  isTouch,
  legCenter,
  legPin,
  legs,
  offsetByPx,
  openGroupIds,
  openMap,
  pixelAt,
  placed,
  placesWorld,
  popupOf,
  press,
  putAt,
  resultCount,
  routesSeen,
  spiderWorld,
  spiderfy,
  watchRoutes,
  type LngLat,
  type Pt,
} from "./helpers";
import { must } from "../../support/must";

// AO a group opens its legs by itself when the map rests at zoom 18, and what closes it again. Browser-only: the groups, their legs
// (DOM markers) and the colour of their bubbles belong to the real map (WebGL); the gestures and the camera are real. A leg click is a
// mouse click and a tap on the link of the leg's popup on a touch screen: the cases for both are named.
// The groups of the world: the recorded group of three (`SAME_A`, `SAME_B` and the place five metres away) and, where a case needs
// more, groups that `placesWorld` adds some distance away, in pixels at zoom 18.

const PAGE_A = /\/ort\/location-same-address-a-de$/;
/** The bubble of a group is 24 px in radius; the colours are `config/index.ts` (`colorClusterOpen`, `colorDark`). */
const BUBBLE = 24;
const OPEN_COLOUR: [number, number, number] = [0x33, 0x33, 0x33];
const CLOSED_COLOUR: [number, number, number] = [0x66, 0x0d, 0x36];

const expectColour = (
  actual: [number, number, number],
  expected: [number, number, number],
  what: string
) => {
  for (let i = 0; i < 3; i++)
    expect(
      Math.abs(actual[i] - expected[i]),
      `${what}: channel ${i} of ${actual.join(",")} against ${expected.join(",")}`
    ).toBeLessThanOrEqual(4);
};

/** The bubble nearest to `c` on the screen, with its coordinates. */
async function bubbleNear(map: Parameters<typeof placed>[0], c: LngLat) {
  const at = await map.screenPoint(c[0], c[1]);
  const all = await placed(map, "clusters");
  expect(all.length, "a bubble is drawn").toBeGreaterThan(0);
  all.sort(
    (a, b) =>
      Math.hypot(a.at.x - at.x, a.at.y - at.y) -
      Math.hypot(b.at.x - at.x, b.at.y - at.y)
  );
  return all[0];
}

/** The colour of the bubble's pixel left of its middle: away from the white count in it, inside the circle. */
async function bubbleColour(page: Parameters<typeof pixelAt>[0], at: Pt) {
  return pixelAt(page, { x: at.x - 17, y: at.y });
}

test.describe("groups open by themselves at 18", {
  tag: ["@desktop", "@mobile"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("AO-1 at 18 every group on the screen has its legs open, with no click", async ({
    page,
    map,
    mock,
  }, info) => {
    // a second group, 300 px above the recorded one: both are on the screen with the point between them in the middle
    await placesWorld(mock, groupOf(offsetByPx(SAME_AT, 0, -300), 2));
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await bringIntoView(
      page,
      map,
      offsetByPx(SAME_AT, 0, -150),
      isTouch(info),
      REST_ZOOM
    );
    await expect(legs(page)).toHaveCount(5);
    await map.waitForMapReady();
    const drawn = await drawnGroupIds(map);
    expect(drawn, "the groups on the screen").toHaveLength(2);
    expect(await openGroupIds(map), "the groups drawn as open").toEqual(drawn);
  });

  test("AO-2 after a pan at 18 the groups that came into view open", async ({
    page,
    map,
    mock,
  }, info) => {
    const touch = isTouch(info);
    // a group 900 px above the recorded one: off the screen until the map is dragged
    const ids = await placesWorld(
      mock,
      groupOf(offsetByPx(SAME_AT, 0, -900), 2)
    );
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await bringIntoView(page, map, SAME_AT, touch, REST_ZOOM);
    await expect(legs(page)).toHaveCount(3);
    await map.waitForMapReady();

    // the visitor drags the map down: the group 900 px above comes into view, the recorded one leaves it
    const spot = await freeSpot(page);
    const from = { x: spot.x, y: 130 };
    expect(
      (await areFree(page, [from], 0))[0],
      "the drag starts on the canvas"
    ).toBe(true);
    await map.afterMove(() => dragBy(page, from, { x: 0, y: 620 }, touch));
    await expect(legs(page)).toHaveCount(2);
    for (const id of ids) await expect(legPin(page, id)).toHaveCount(1);
    await expect(legPin(page, SAME_A)).toHaveCount(0);
  });

  test("AO-3 a click on an open group at 18 does nothing", async ({
    page,
    map,
  }, info) => {
    const touch = isTouch(info);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const bubble = await spiderfy(page, map, touch);
    const before = {
      a: await legCenter(page, SAME_A),
      b: await legCenter(page, SAME_B),
      zoom: await map.zoom(),
      centre: await map.center(),
    };
    await watchRoutes(page);

    await press(page, (await bubbleNear(map, bubble)).at, touch);
    await frames(page, 60);

    await expect(legs(page)).toHaveCount(3);
    expect(
      await legCenter(page, SAME_A),
      "the legs stay where they are"
    ).toEqual(before.a);
    expect(await legCenter(page, SAME_B)).toEqual(before.b);
    expect(await map.zoom()).toBe(before.zoom);
    expect(await map.center()).toEqual(before.centre);
    expect(await routesSeen(page), "no navigation").toEqual([]);
  });

  test("AO-4 below 18, by any amount, every spiderfy is closed", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const bubble = await spiderfy(page, map, isTouch(info));
    expect((await openGroupIds(map)).length, "the group is open at 18").toBe(1);

    await map.jumpTo(bubble[0], bubble[1], REST_ZOOM - 0.1);
    await expect(legs(page)).toHaveCount(0);
    expect(await openGroupIds(map), "no group is drawn as open").toEqual([]);
    expect(
      (await drawnGroupIds(map)).length,
      "the group is still drawn"
    ).toBeGreaterThan(0);
  });

  test("AO-4b a spiderfy that a click opened below 18 closes on the next change of the zoom", async ({
    page,
    map,
    mock,
  }, info) => {
    const touch = isTouch(info);
    await spiderWorld(mock);
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    await bringIntoView(page, map, SPIDER_PLACE, touch, 15);
    const group = (await freePlaced(page, map, "clusters")).find(
      (c) => c.feature.properties.point_count === 12
    );
    expect(group, "the group of the twelve places").toBeDefined();
    await press(page, must(group).at, touch);
    await expect(legs(page)).toHaveCount(12);
    await map.waitForMapReady();

    // a small change of the zoom is enough
    await map.jumpTo(
      SPIDER_PLACE[0],
      SPIDER_PLACE[1],
      (await map.zoom()) + 0.2
    );
    await expect(legs(page)).toHaveCount(0);
  });

  test("AO-5 the bubble of an open group is #333, and the bubble of a closed one is burgundy", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const bubble = await spiderfy(page, map, isTouch(info));
    const at = (await bubbleNear(map, bubble)).at;
    expectColour(
      await bubbleColour(page, at),
      OPEN_COLOUR,
      "an open group at 18"
    );

    // the group stays where it is on the screen (off the drawer), a little further out
    await putAt(page, map, bubble, REST_ZOOM - 0.1, at);
    await expect(legs(page)).toHaveCount(0);
    expectColour(
      await bubbleColour(page, (await bubbleNear(map, bubble)).at),
      CLOSED_COLOUR,
      "the same group below 18"
    );
  });
});

// A click on a leg with the mouse.
test.describe("a leg click by mouse", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  /** Opens the recorded group at 18, clicks the leg of `SAME_A` and waits for the place's page, the map at rest and the legs gone. */
  async function leaveByLeg(
    page: Parameters<typeof spiderfy>[0],
    map: Parameters<typeof spiderfy>[1]
  ) {
    const bubble = await spiderfy(page, map, false);
    const leg = await legCenter(page, SAME_A);
    await page.mouse.click(leg.x, leg.y);
    await expect(page).toHaveURL(PAGE_A);
    await map.waitForMapReady();
    await expect(legs(page)).toHaveCount(0);
    return bubble;
  }

  test("AO-6 a leg click opens the place's page, centres the map on the highlight and closes that group, which stays closed", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const bubble = await leaveByLeg(page, map);

    // the page puts the place at the desktop offset (left of the middle by the drawer's share), as for an event pin
    const box = must(
      await page.locator(".maplibregl-canvas").first().boundingBox()
    );
    const now = await map.screenPoint(SAME_AT[0], SAME_AT[1]);
    expect(
      Math.abs(
        now.x -
          (box.x + box.width / 2 + (must(page.viewportSize()).width - 725) / 2)
      ),
      "across"
    ).toBeLessThanOrEqual(4);
    expect(
      Math.abs(now.y - (box.y + box.height / 2 + 40)),
      "up and down"
    ).toBeLessThanOrEqual(4);

    // the group is drawn, closed and burgundy; the move of the page does not open it
    expect(await openGroupIds(map), "no group is drawn as open").toEqual([]);
    expect(
      (await bubbleNear(map, bubble)).feature.properties.point_count,
      "the group is still there"
    ).toBe(3);
    await frames(page, 60);
    await expect(legs(page)).toHaveCount(0);
  });

  test("AO-6b the closed group opens again after the visitor drags the map", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    await leaveByLeg(page, map);
    const from = await freeSpot(page);
    await map.afterMove(() => dragBy(page, from, { x: -60, y: 40 }, false));
    await expect(legs(page)).toHaveCount(3);
  });

  test("AO-6c the closed group opens again after a click on it", async ({
    page,
    map,
  }) => {
    await openMap(page, map);
    const bubble = await leaveByLeg(page, map);
    // the highlight of the page lies over the middle of the bubble: the click goes to the rim, away from the highlight's ring
    const at = (await bubbleNear(map, bubble)).at;
    await page.mouse.click(at.x + BUBBLE - 4, at.y);
    await expect(legs(page)).toHaveCount(3);
  });

  test("AO-7 an event's leg makes one move, and the page makes it", async ({
    page,
    map,
    mock,
  }) => {
    const pin = geojsonFeatures().find(
      (f) => f.properties.slug?.de === "event-own-place-host-1-de"
    );
    expect(pin, "the recorded event with an own place").toBeDefined();
    const own = must(pin).geometry.coordinates;
    const pageUrl = /\/veranstaltung\/event-own-place-host-1-de$/;
    // three places a few metres from the event: one group of four, whose point is not the event's
    await placesWorld(mock, groupOf(offsetByPx(own, 22, 0), 3));
    await openMap(page, map);
    // the event is far from where the page will put it
    await putAt(page, map, own, REST_ZOOM, { x: 880, y: 230 });
    await expect(legs(page)).toHaveCount(4);
    await map.waitForMapReady();

    // the page's data is held, so what the click itself does can be seen
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route(
      /\/_next\/data\/.+\/veranstaltung\/event-own-place-host-1-de\.json/,
      async (route) => {
        await gate;
        await route.fallback();
      }
    );
    await watchRoutes(page);
    const before = await map.screenPoint(own[0], own[1]);
    const leg = await legCenter(page, must(pin).properties.id);
    await page.mouse.click(leg.x, leg.y);
    await expect
      .poll(async () => (await routesSeen(page)).length, {
        message: "the click starts the route change",
      })
      .toBe(1);
    await frames(page, 90);
    const held = await map.screenPoint(own[0], own[1]);
    expect(
      Math.hypot(held.x - before.x, held.y - before.y),
      "the leg click itself moves the map"
    ).toBeLessThanOrEqual(1);

    // the page comes: the one move, straight to the event's own place
    const path: Pt[] = [];
    await page.evaluate(
      ({ lng, lat }) => {
        const w = window as unknown as {
          __path: { x: number; y: number }[];
          __run: boolean;
        };
        w.__path = [];
        w.__run = true;
        const probe = window.cmMapProbe;
        if (!probe) throw new Error("the map probe is missing");
        const tick = () => {
          if (!w.__run) return;
          w.__path.push(probe.screenPoint(lng, lat));
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { lng: own[0], lat: own[1] }
    );
    release();
    await expect(page).toHaveURL(pageUrl);
    await map.waitForMapReady();
    await frames(page, 30);
    path.push(
      ...(await page.evaluate(() => {
        const w = window as unknown as {
          __path: { x: number; y: number }[];
          __run: boolean;
        };
        w.__run = false;
        return w.__path;
      }))
    );

    const box = must(
      await page.locator(".maplibregl-canvas").first().boundingBox()
    );
    const end = {
      x: box.x + box.width / 2 + (must(page.viewportSize()).width - 725) / 2,
      y: box.y + box.height / 2 + 40,
    };
    const last = path[path.length - 1];
    expect(Math.abs(last.x - end.x), "across").toBeLessThanOrEqual(4);
    expect(Math.abs(last.y - end.y), "up and down").toBeLessThanOrEqual(4);
    // one move is a straight line from where the event stood to where it ends
    const length = Math.hypot(end.x - before.x, end.y - before.y);
    const detour = Math.max(
      ...path.map(
        (p) =>
          Math.abs(
            (end.x - before.x) * (before.y - p.y) -
              (before.x - p.x) * (end.y - before.y)
          ) / length
      )
    );
    expect(
      detour,
      "the largest distance of the event's path from the straight line"
    ).toBeLessThanOrEqual(3);
  });

  test("AO-8 a leg click on a filtered map keeps the group closed on the place page, where the map shows every place again", async ({
    page,
    map,
    mock,
  }) => {
    // the filter names the three places of the recorded group; the group 300 px above is not part of it
    const filtered = [SAME_A, SAME_B, SAME_NEXT].map((id) =>
      Number(id.replace("loc-", ""))
    );
    const [firstOther, secondOther] = await placesWorld(
      mock,
      groupOf(offsetByPx(SAME_AT, 0, -300), 2),
      filtered
    );
    await openMap(page, map, "/karte/toi=3", "fitted");
    await expect.poll(() => resultCount(page)).toBeGreaterThan(0);
    await bringIntoView(
      page,
      map,
      offsetByPx(SAME_AT, 0, -150),
      false,
      REST_ZOOM
    );
    await expect(legs(page)).toHaveCount(3);
    await expect(legPin(page, firstOther)).toHaveCount(0);
    await map.waitForMapReady();

    const leg = await legCenter(page, SAME_A);
    await page.mouse.click(leg.x, leg.y);
    await expect(page).toHaveURL(PAGE_A);
    await map.waitForMapReady();
    // the data is the whole map's again: the other group is there and open, the one of the leg stays closed
    await expect(legPin(page, firstOther)).toHaveCount(1);
    await expect(legPin(page, secondOther)).toHaveCount(1);
    await expect(legs(page)).toHaveCount(2);
    await frames(page, 60);
    await expect(legs(page)).toHaveCount(2);
    await expect(legPin(page, SAME_A)).toHaveCount(0);
  });

  test("AO-10 a click on a leg never reaches the pin under it", async ({
    page,
    map,
    mock,
  }) => {
    // two places at one address (the pages of `SAME_A` and `SAME_B`), and a place with the page of another one under each of the two
    // legs of their group (52 px to the right and left of its point)
    const under = [
      offsetByPx(SPIDER_PLACE, 52, 0),
      offsetByPx(SPIDER_PLACE, -52, 0),
    ].map((at) => ({ at, like: VENUE_ID }));
    const [first] = await placesWorld(mock, [
      { at: SPIDER_PLACE, like: SAME_A },
      { at: SPIDER_PLACE, like: SAME_B },
      ...under,
    ]);
    await openMap(page, map);
    await putAt(page, map, SPIDER_PLACE, REST_ZOOM, await freeSpot(page));
    await expect(legs(page)).toHaveCount(2);
    await map.waitForMapReady();
    // both neighbours are drawn, one under each leg
    for (const p of under) {
      const at = await map.screenPoint(p.at[0], p.at[1]);
      expect(
        await page.evaluate(
          ({ x, y }) =>
            !!document.elementFromPoint(x, y)?.closest(".spider-leg-container"),
          at
        ),
        "a leg lies over the place"
      ).toBe(true);
    }
    await watchRoutes(page);

    const leg = await legCenter(page, first);
    await page.mouse.click(leg.x, leg.y);
    await expect(page).toHaveURL(PAGE_A);
    await map.waitForMapReady();
    await frames(page, 60); // a second navigation, from the click reaching the pin under the leg, would come now
    expect(
      await routesSeen(page),
      "one navigation, to the leg's place"
    ).toHaveLength(1);
    await expect(page).toHaveURL(PAGE_A);
  });
});

// A tap on a leg shows its popup; the link of the popup opens the page and closes the group, as the click of a mouse does.
test.describe("a leg tap by touch", { tag: ["@mobile"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("AO-9 the link of a leg's popup opens the place's page and closes that group, which stays closed", async ({
    page,
    map,
  }, info) => {
    await openMap(page, map);
    await closeDrawerBelow992(page, info);
    const bubble = await spiderfy(page, map, true);
    const leg = await legCenter(page, SAME_A);
    await page.touchscreen.tap(leg.x, leg.y);
    await expect(popupOf(page).locator("a.arrow")).toBeVisible();
    await popupOf(page).locator("a.arrow").tap();
    await expect(page).toHaveURL(PAGE_A);
    await map.waitForMapReady();

    await expect(legs(page)).toHaveCount(0);
    expect(await openGroupIds(map), "no group is drawn as open").toEqual([]);
    expect(
      (await bubbleNear(map, bubble)).feature.properties.point_count,
      "the group is still there"
    ).toBe(3);
    await frames(page, 60);
    await expect(legs(page)).toHaveCount(0);
  });
});
