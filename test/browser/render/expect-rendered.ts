import { expect, type Locator, type Page } from "@playwright/test";
import { must } from "../../support/must";

/**
 * The render check (one load of a page at one band). jsdom tests the DOM tree, not the applied styling; this check
 * fails loudly when a component or styling upgrade breaks how a page is drawn. Every module adds its pages to
 * `test/browser/render/<module>.spec.ts` and calls `expectRendered` once per page and band.
 *
 * It loads `path`, then checks:
 * - load: no console error and no hydration warning, no uncaught page error, no failed request, no
 *   answer with status 400 or more except the page's own (`status`, default 200);
 * - landmarks: each is visible, has a size, and lies inside the viewport (`fit: "viewport"`, for fixed parts such as the
 *   header) or inside its width (`fit: "width"`, the default: the page may scroll, but nothing sticks out sideways);
 * - layout: no horizontal overflow of the document, and no overlap of the pairs named in `apart`;
 * - styles: computed styles that hold only when the theme and component styles are applied. Take expected values from
 *   the theme (`theme/`), not from pixels copied out of a browser.
 *
 * Listeners are attached before the navigation, so nothing of the load is missed. `ready` waits for what the page
 * needs besides the load (for example the map).
 */
export type Landmark = {
  name: string;
  locator: (page: Page) => Locator;
  fit?: "viewport" | "width";
};

export type StyleCheck = {
  /** Shown in the failure message. */
  name: string;
  /** "body", or the element to read. */
  target: "body" | ((page: Page) => Locator);
  /** The CSS property in camelCase, as `getComputedStyle` has it. */
  property: string;
  /** A string compares equal after removing all white space; a RegExp is tested on the raw value. */
  expected: string | RegExp;
};

export type RenderSpec = {
  path: string;
  /** Status of the page's own answer. */
  status?: number;
  ready?: (page: Page) => Promise<void>;
  /** What shows that the layout is drawn after the fonts are ready; the header (`banner`) unless the layout has none. */
  shell?: (page: Page) => Locator;
  landmarks: Landmark[];
  /** Pairs of landmark names that must not overlap. */
  apart?: [string, string][];
  styles?: StyleCheck[];
  /**
   * Console messages of known bugs, each named by its ID in a comment at the call. They are left out of the load check;
   * the bug has its own `[BUG]` test.
   */
  known?: RegExp[];
};

const squash = (v: string) => v.replace(/\s+/g, "");

export async function expectRendered(page: Page, spec: RenderSpec) {
  const problems: string[] = [];
  const own = new URL(spec.path, "http://127.0.0.1").pathname;

  const status = spec.status ?? 200;
  page.on("console", (m) => {
    if (spec.known?.some((k) => k.test(m.text()))) return;
    // Chromium logs the page's own error status as a console error
    if (
      status >= 400 &&
      m.text() ===
        `Failed to load resource: the server responded with a status of ${status} (${status === 404 ? "Not Found" : "Internal Server Error"})`
    )
      return;
    // an error is a problem; a warning only when it is a hydration warning (the app and its libraries log other warnings)
    const hydration = /hydrat|did not match|Text content does not match/i.test(
      m.text()
    );
    if (m.type() === "error" || (m.type() === "warning" && hydration))
      problems.push(`console ${m.type()}: ${m.text().slice(0, 300)}`);
  });
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("requestfailed", (r) =>
    problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`)
  );
  page.on("response", (r) => {
    const isDocument =
      r.request().isNavigationRequest() && new URL(r.url()).pathname === own;
    if (isDocument) return;
    if (r.status() >= 400) problems.push(`answer ${r.status()}: ${r.url()}`);
  });

  const res = await page.goto(spec.path);
  expect(must(res).status(), `status of ${spec.path}`).toBe(status);
  await (spec.shell?.(page) ?? page.getByRole("banner")).waitFor({
    state: "visible",
  }); // the shell is drawn after the fonts are ready
  await spec.ready?.(page);

  const view = must(page.viewportSize());
  const boxes = new Map<
    string,
    { x: number; y: number; width: number; height: number }
  >();
  for (const l of spec.landmarks) {
    const el = l.locator(page).first();
    await expect(el, `landmark ${l.name} is visible`).toBeVisible();
    const box = must(await el.boundingBox());
    expect(box.width, `landmark ${l.name} has a width`).toBeGreaterThan(0);
    expect(box.height, `landmark ${l.name} has a height`).toBeGreaterThan(0);
    expect(
      box.x,
      `landmark ${l.name} starts inside the viewport`
    ).toBeGreaterThanOrEqual(-1);
    expect(
      box.x + box.width,
      `landmark ${l.name} ends inside the viewport width`
    ).toBeLessThanOrEqual(view.width + 1);
    if (l.fit === "viewport") {
      expect(
        box.y,
        `landmark ${l.name} starts inside the viewport`
      ).toBeGreaterThanOrEqual(-1);
      expect(
        box.y + box.height,
        `landmark ${l.name} ends inside the viewport`
      ).toBeLessThanOrEqual(view.height + 1);
    }
    boxes.set(l.name, box);
  }

  const overflow = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }));
  expect(
    overflow.scroll,
    "no horizontal overflow (scrollWidth <= innerWidth)"
  ).toBeLessThanOrEqual(overflow.inner);

  for (const [a, b] of spec.apart ?? []) {
    const p = must(boxes.get(a));
    const q = must(boxes.get(b));
    const overlap =
      p.x < q.x + q.width &&
      q.x < p.x + p.width &&
      p.y < q.y + q.height &&
      q.y < p.y + p.height;
    expect(overlap, `${a} and ${b} do not overlap`).toBe(false);
  }

  for (const s of spec.styles ?? []) {
    const el =
      s.target === "body" ? page.locator("body") : s.target(page).first();
    const value = await el.evaluate(
      (node, prop) =>
        (getComputedStyle(node) as unknown as Record<string, string>)[prop],
      s.property
    );
    if (typeof s.expected === "string")
      expect(squash(value), `style ${s.name} (${s.property})`).toBe(
        squash(s.expected)
      );
    else expect(value, `style ${s.name} (${s.property})`).toMatch(s.expected);
  }

  expect(problems, "load: console, page errors and requests").toEqual([]);
}
