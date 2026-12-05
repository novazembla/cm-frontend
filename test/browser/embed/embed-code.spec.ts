import type { Frame, Page, Response } from "@playwright/test";
import { expect, test } from "../fixtures";
import { MapHelper } from "../fixtures/map";
import {
  POINT_LAYER,
  WHERE_TOI_3,
  bringIntoView,
  focusPin,
  geoPin,
  holdMapData,
  hoverOn,
  popupOf,
  recordedEventPinIds,
  recordedIds,
  releaseMapData,
} from "../map/helpers";
import { recordedTour, tourStops } from "../content/helpers";
import { NEXT_ORIGIN, codeBox, declineTracking, iframeCode } from "./helpers";
import { must } from "../../support/must";

// X3 the code a creator generates, used the way a visitor uses it: the text of the code box (what the copy button copies,
// read from the DOM) is put, unchanged but for its origin, into an otherwise empty page made with `setContent`. The host page
// stays on the site's own origin, so the frame is same-origin here, not cross-origin as on a visitor's site: the browser refuses
// to frame a loopback address from a page of an opaque origin (`about:blank`) or from a page the test answers itself (its local
// network check, `ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`), and no other host may be used. That a visitor's site may frame
// the page is therefore proven by the page's own answer: no `X-Frame-Options`, no `frame-ancestors`. The frame must load the
// embedded page, have the size the code states, draw its map and open a place in a new tab on a click. What the code's
// text says is pinned in jsdom (test/embed/embed-code*.test.tsx); the creators' own preview is checked in creators.spec.ts.
//
// The code's origin is `config.baseUrl` (`NEXT_PUBLIC_URL`), which the page tests set to the test server, so the code points
// at this machine; the test checks that. Before the code goes into the host page its origin is replaced by the test
// server's (a no-op while the two agree). What keeps a request from reaching another host is `NEXT_PUBLIC_URL` in the config
// plus the network guard, which fails the test if one does.

const TOUR = "tour-complete";
const IFRAME_TAIL =
  ' width="100%" height="300px" style="border:1px solid #ccc;" loading="lazy"></iframe>';
const LOGO = /KULTURKARTE/;

type Seen = { errors: string[]; failed: string[]; documents: Response[] };

/** Starts recording what the host page and its frame log: console errors, failed requests, the frame's document answers. */
function watch(page: Page): Seen {
  const seen: Seen = { errors: [], failed: [], documents: [] };
  page.on("console", (m) => m.type() === "error" && seen.errors.push(m.text()));
  page.on("pageerror", (e) => seen.errors.push(e.message));
  // A request the browser itself cancels (an unused preload, a tile or style the map stops loading) is no failure.
  page.on(
    "requestfailed",
    (r) =>
      r.failure()?.errorText !== "net::ERR_ABORTED" &&
      seen.failed.push(`${r.url()} ${r.failure()?.errorText}`)
  );
  page.on("response", (r) => {
    if (
      r.request().resourceType() === "document" &&
      r.request().frame() !== page.mainFrame()
    )
      seen.documents.push(r);
  });
  return seen;
}

/**
 * The code of the creator: it states the configured base URL, the path and query, and the fixed frame (full width, 300 px
 * high, border, lazy). Returns the code with the origin of the test server in place of the configured one.
 */
async function generatedCode(
  page: Page,
  pathAndQuery: string
): Promise<string> {
  const code = await codeBox(page).inputValue();
  expect(code).toBe(
    `<iframe src="${NEXT_ORIGIN}${pathAndQuery}"${IFRAME_TAIL}`
  );
  const origin = new URL(must(/src="([^"]+)"/.exec(code))[1]).origin;
  expect(origin, "origin of the code is the site's configured base URL").toBe(
    NEXT_ORIGIN
  );
  expect(new URL(NEXT_ORIGIN).hostname, "the code points at this machine").toBe(
    "127.0.0.1"
  );
  return code.replace(`src="${origin}`, `src="${NEXT_ORIGIN}`);
}

/** Puts the code into an empty page (the creator's page is replaced) and returns the frame once its page is there. */
async function embedInHost(
  page: Page,
  code: string,
  src: string
): Promise<Frame> {
  await page.setContent(
    `<!doctype html><html><body style="margin:0">${code}</body></html>`
  );
  await expect
    .poll(() => page.frames().some((f) => f.url() === src), {
      message: `waiting for the frame to load ${src}`,
    })
    .toBe(true);
  return must(page.frames().find((f) => f.url() === src));
}

/** The frame may be framed, has the size of the code (full width of its host, 300 px high) and loaded although it is lazy. */
async function expectEmbedded(
  page: Page,
  seen: Seen,
  frame: Frame,
  src: string
) {
  // the creator's own preview frame, still loading when the host page replaces its content, answers the same address
  const mine = seen.documents.filter((r) => r.request().frame() === frame);
  expect(mine.map((r) => r.url())).toEqual([src]);
  expect(mine[0].status()).toBe(200);
  const headers = await mine[0].allHeaders();
  expect(
    headers["x-frame-options"],
    "X-Frame-Options of the embed page"
  ).toBeUndefined();
  expect(
    headers["content-security-policy"] ?? "",
    "frame-ancestors of the embed page"
  ).not.toMatch(/frame-ancestors/);
  await expect(page.locator("iframe")).toHaveAttribute("loading", "lazy");

  const size = await page.locator("iframe").evaluate((el) => {
    if (!el.parentElement) throw new Error("the iframe has no parent");
    return {
      width: el.clientWidth,
      height: el.clientHeight,
      host: el.parentElement.clientWidth,
    };
  });
  expect(size.height).toBe(300);
  expect(size.width).toBe(size.host);
}

/** The embedded page is LayoutLight: the logo, and neither the site's header nor its footer. */
async function expectEmbedLayout(page: Page) {
  const inside = page.frameLocator("iframe");
  await expect(inside.getByRole("link", { name: LOGO }).first()).toBeVisible();
  await expect(inside.getByRole("banner")).toHaveCount(0);
  await expect(inside.getByRole("contentinfo")).toHaveCount(0);
}

/** The map of the frame has its layer and stands still. */
async function mapReady(map: MapHelper, layer: string) {
  await map.waitForCanvas();
  await map.waitForMapReady(layer);
}

/** The ids of the features a layer draws in the frame, once the map there is ready. */
async function drawnIn(map: MapHelper, layer: string): Promise<string[]> {
  await mapReady(map, layer);
  await expect
    .poll(async () => (await map.uniqueFeatures(layer)).length, {
      message: `waiting for ${layer} to draw something`,
    })
    .toBeGreaterThan(0);
  const features = await map.uniqueFeatures(layer);
  return features.map((f) => String(f.properties.id)).sort();
}

/** Where the frame's content starts on the host page, to turn a point of the frame into one of the page. */
const frameOrigin = (page: Page) =>
  page.locator("iframe").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + el.clientLeft, y: r.top + el.clientTop };
  });

/** A click on a point of the frame opens a tab; the frame and the host page stay as they were. */
async function clickAndExpectTab(
  page: Page,
  frame: Frame,
  at: { x: number; y: number },
  url: string,
  title: RegExp
) {
  const origin = await frameOrigin(page);
  const hostUrl = page.url();
  const frameUrl = frame.url();
  const onPage = { x: origin.x + at.x, y: origin.y + at.y };
  await hoverOn(page, onPage); // from beside the point, so the map sees the pointer enter it before the click
  await expect(
    popupOf(frame as unknown as Page),
    "the pin's popup shows before the click"
  ).toBeVisible();
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.mouse.click(onPage.x, onPage.y),
  ]);
  await expect(popup).toHaveURL(url);
  await expect(popup).toHaveTitle(title);
  expect(page.url()).toBe(hostUrl);
  expect(frame.isDetached()).toBe(false);
  expect(frame.url()).toBe(frameUrl);
  await expect(page.locator("iframe")).toHaveCount(1);
}

test.describe("embed code in another page", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  test("X3-1 the search creator's code with a filter embeds the filtered map", async ({
    page,
  }) => {
    await page.goto("/embed/create/search");
    await page
      .getByRole("button", { name: "Einrichtungsart", exact: true })
      .click();
    await page
      .locator("form")
      .getByText("Erinnerungsorte", { exact: true })
      .click();
    await expect(codeBox(page)).toHaveValue(/\/embed\/search\/toi=3"/);
    const src = `${NEXT_ORIGIN}/embed/search/toi=3`;
    const code = await generatedCode(page, "/embed/search/toi=3");

    const seen = watch(page);
    const frame = await embedInHost(page, code, src);
    const map = new MapHelper(frame as unknown as Page);
    const drawn = await drawnIn(map, POINT_LAYER);
    await expectEmbedded(page, seen, frame, src);
    await expectEmbedLayout(page);
    const allowed = recordedIds(WHERE_TOI_3)
      .map((id) => `loc-${id}`)
      .concat(recordedEventPinIds());
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.filter((id) => !allowed.includes(id))).toEqual([]);

    // a click on one of the filtered places opens it in a tab
    const id = "loc-81"; // "Location: complete", whose page is recorded
    expect(allowed).toContain(id);
    const at = await focusPin(frame as unknown as Page, map, id, false);
    const pin = geoPin(id).properties;
    await clickAndExpectTab(
      page,
      frame,
      at,
      `${NEXT_ORIGIN}/ort/${pin.slug.de}`,
      new RegExp(escapeText(pin.title.de))
    );
    expect(seen.errors).toEqual([]);
    expect(seen.failed).toEqual([]);
  });

  test("X3-2 the select creator's code with a chosen location embeds a map of that location", async ({
    page,
    mock,
  }) => {
    // the embedded map asks for the ids of the chosen place; the seed records no answer for this one, so the mock is told
    await mock.override("locationsIds", {
      data: {
        locationIds: { ids: [81], __typename: "LocationIDsQueryResult" },
      },
    });
    await page.goto("/embed/create/select");
    await page.locator("form input").first().fill("Location");
    await page
      .getByRole("option", { name: "AAA Location: complete (DE)", exact: true })
      .click();
    await expect(codeBox(page)).toHaveValue(/\/embed\/search\/ids=81"/);
    const src = `${NEXT_ORIGIN}/embed/search/ids=81`;
    const code = await generatedCode(page, "/embed/search/ids=81");

    const seen = watch(page);
    const frame = await embedInHost(page, code, src);
    const map = new MapHelper(frame as unknown as Page);
    await mapReady(map, POINT_LAYER);
    await expectEmbedded(page, seen, frame, src);
    await expectEmbedLayout(page);

    const at = await focusPin(frame as unknown as Page, map, "loc-81", false);
    const pin = geoPin("loc-81").properties;
    await clickAndExpectTab(
      page,
      frame,
      at,
      `${NEXT_ORIGIN}/ort/${pin.slug.de}`,
      new RegExp(escapeText(pin.title.de))
    );
    expect(seen.errors).toEqual([]);
    expect(seen.failed).toEqual([]);
  });

  for (const [lang, prefix, slug] of [
    ["de", "", `${TOUR}-de`],
    ["en", "/en", `${TOUR}-en`],
  ] as const) {
    test(`X3-3 ${lang}: the tour creator's code embeds the chosen tour`, async ({
      page,
      mock,
    }) => {
      await page.goto(`${prefix}/embed/create/tour`);
      await page
        .getByRole("radio", {
          name: recordedTour(slug).title[lang],
          exact: true,
        })
        .click({ force: true });
      await expect(codeBox(page)).toHaveValue(
        new RegExp(`/embed/tour/${slug}"`)
      );
      const src = `${NEXT_ORIGIN}/embed/tour/${slug}`;
      const code = await generatedCode(page, `/embed/tour/${slug}`);

      // The frame's map gets its own data after the page (the order of a cold load, as in X4-1 and the screenshots): in the
      // other order the layer of all places lies under the stops and the click may hit a place. Which layers a tour shows
      // is pinned by X4-1. A page of the site without a map replaces the creator first, so its preview asks for nothing more.
      await page.goto(`${NEXT_ORIGIN}/robots.txt`);
      const held = await holdMapData(mock);
      const seen = watch(page);
      const frame = await embedInHost(page, code, src);
      const map = new MapHelper(frame as unknown as Page);
      await map.waitForCanvas();
      await releaseMapData(mock, held);
      const stops = tourStops(slug);
      const drawn = await drawnIn(map, "tourStops");
      expect(
        drawn.filter((id) => !stops.some((s) => `loc-${s.spot.id}` === id)),
        "only stops of the chosen tour are drawn"
      ).toEqual([]);
      await expectEmbedded(page, seen, frame, src);
      await expectEmbedLayout(page);

      const stop = stops[0];
      const at = await bringIntoView(
        frame as unknown as Page,
        map,
        [stop.spot.lng, stop.spot.lat],
        false,
        17
      );
      // embeds are German only: the stop opens on the German tour page, also from the English creator's code
      await clickAndExpectTab(
        page,
        frame,
        at,
        `${NEXT_ORIGIN}/tour/${TOUR}-de/${stop.number}`,
        /\S/
      );
      expect(seen.errors).toEqual([]);
      expect(seen.failed).toEqual([]);
    });
  }
});

// The code's frame is 300 px high, and the embedded map is meant to show all the places or stops it was made for in that
// window (embedded-map.spec.ts pins the same for the full-height embed page). A place whose point lies outside the frame is not shown; a
// point on the frame's edge counts as inside.
test.describe("embed code in another page: the whole choice is in the frame", {
  tag: ["@desktop"],
}, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  /** The numbers of the points that lie outside the iframe of the host page. */
  async function outsideFrame(
    page: Page,
    map: MapHelper,
    points: Record<string, [number, number]>
  ) {
    const box = must(await page.locator("iframe").boundingBox());
    const outside: string[] = [];
    for (const [name, [lng, lat]] of Object.entries(points)) {
      const at = await map.screenPoint(lng, lat);
      if (at.x < 0 || at.y < 0 || at.x > box.width || at.y > box.height)
        outside.push(name);
    }
    return outside;
  }

  test("the embedded tour in the 300 px frame shows every stop", async ({
    page,
    mock,
  }) => {
    const slug = `${TOUR}-de`;
    const src = `${NEXT_ORIGIN}/embed/tour/${slug}`;
    // The map's own data comes after the page (the order of a cold load, as in X4-1): in the other order the camera of the
    // layer of all places can follow that of the tour, and where the stops lie in the frame depends on the order.
    const held = await holdMapData(mock);
    const frame = await embedInHost(page, iframeCode(src), src);
    const map = new MapHelper(frame as unknown as Page);
    await map.waitForCanvas();
    await releaseMapData(mock, held);
    await mapReady(map, "tourStops");
    const points = Object.fromEntries(
      tourStops(slug).map((s) => [
        `stop ${s.number}`,
        [s.spot.lng, s.spot.lat] as [number, number],
      ])
    );
    expect(
      await outsideFrame(page, map, points),
      "stops outside the frame"
    ).toEqual([]);
  });

  test("the embedded map with a filter in the 300 px frame shows every filtered place", async ({
    page,
  }) => {
    const src = `${NEXT_ORIGIN}/embed/search/toi=3`;
    const frame = await embedInHost(page, iframeCode(src), src);
    const map = new MapHelper(frame as unknown as Page);
    await mapReady(map, POINT_LAYER);
    const points = Object.fromEntries(
      recordedIds(WHERE_TOI_3).map((id) => [
        `loc-${id}`,
        geoPin(`loc-${id}`).geometry.coordinates as [number, number],
      ])
    );
    expect(
      await outsideFrame(page, map, points),
      "places outside the frame"
    ).toEqual([]);
  });

  test("the embedded map of one chosen place in the 300 px frame shows that place", async ({
    page,
    mock,
  }) => {
    await mock.override("locationsIds", {
      data: {
        locationIds: { ids: [81], __typename: "LocationIDsQueryResult" },
      },
    });
    const src = `${NEXT_ORIGIN}/embed/search/ids=81`;
    const frame = await embedInHost(page, iframeCode(src), src);
    const map = new MapHelper(frame as unknown as Page);
    await mapReady(map, POINT_LAYER);
    const points = {
      "loc-81": geoPin("loc-81").geometry.coordinates as [number, number],
    };
    expect(
      await outsideFrame(page, map, points),
      "places outside the frame"
    ).toEqual([]);
  });
});

/** The text as a pattern that matches only itself. */
function escapeText(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
