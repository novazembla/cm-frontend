import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { declineTracking } from "../shell/helpers";
import { must } from "../../support/must";
import { recordedEvent } from "../events/helpers";

// The icons and logos of the shell and of a detail page: every image the page draws loads (no failed request, no
// error answer, a real size) and the two logos of the footer keep the size the layout gives them. The pictures of the
// places are the CMS's; their own cases are in the content specs.

/** Scrolls every image into view (the large logos load lazily), then waits until each one has decoded. */
async function loadAll(page: Page): Promise<Locator> {
  const images = page.locator("img");
  const count = await images.count();
  for (let i = 0; i < count; i++) await images.nth(i).scrollIntoViewIfNeeded();
  await expect
    .poll(
      () =>
        images.evaluateAll((all) =>
          all
            .filter(
              (img) =>
                !(img as HTMLImageElement).complete ||
                (img as HTMLImageElement).naturalWidth === 0
            )
            .map((img) => img.getAttribute("alt") ?? img.outerHTML.slice(0, 80))
        ),
      { message: "images that have not loaded" }
    )
    .toEqual([]);
  return images;
}

test.describe("images", { tag: ["@desktop"] }, () => {
  test.beforeEach(async ({ context }) => declineTracking(context));

  for (const [lang, path] of [
    ["German", "/ort/location-complete-de"],
    ["English", "/en/location/location-complete-en"],
  ] as const) {
    test(`every image of a detail page and its footer loads and has a size (${lang})`, async ({
      page,
    }) => {
      const failed: string[] = [];
      page.on("requestfailed", (r) =>
        failed.push(`${r.url()} (${r.failure()?.errorText})`)
      );
      page.on("response", (r) => {
        if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
      });
      await page.goto(path);
      await expect(page.getByRole("contentinfo")).toBeVisible();
      const images = await loadAll(page);

      const sizes = await images.evaluateAll((all) =>
        all.map((img) => {
          const box = img.getBoundingClientRect();
          return {
            alt: img.getAttribute("alt"),
            width: box.width,
            height: box.height,
            natural: (img as HTMLImageElement).naturalWidth,
          };
        })
      );
      expect(
        sizes.length,
        "the page draws icons, pictures and logos"
      ).toBeGreaterThan(15);
      for (const s of sizes) {
        expect(s.natural, `natural width of ${s.alt}`).toBeGreaterThan(0);
        expect(s.width, `width of ${s.alt}`).toBeGreaterThan(0);
        expect(s.height, `height of ${s.alt}`).toBeGreaterThan(0);
      }
      // the footer: the back-to-top arrow and three logos
      const footer = page.getByRole("contentinfo").locator("img");
      expect(await footer.count()).toBe(4);
      expect(failed).toEqual([]);
    });
  }

  for (const [lang, path, slug] of [
    ["German", "/veranstaltung/event-complete-de", "event-complete-de"],
    ["English", "/en/event/event-complete-en", "event-complete-en"],
  ] as const) {
    test(`the gallery images of an event page load, in the order of the answer (${lang})`, async ({
      page,
    }) => {
      const failed: string[] = [];
      page.on("requestfailed", (r) =>
        failed.push(`${r.url()} (${r.failure()?.errorText})`)
      );
      page.on("response", (r) => {
        if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
      });
      const gallery = recordedEvent(slug).images.map((image) =>
        must(image.meta?.availableSizes?.original?.url, "original url")
      );
      expect(gallery.length, "the recorded event has a gallery").toBe(4);

      await page.goto(path);
      await expect(page.getByRole("contentinfo")).toBeVisible();
      await loadAll(page);

      const sources = await page
        .locator("img")
        .evaluateAll((all) => all.map((img) => img.getAttribute("src")));
      const shown = sources.filter((src) => src && gallery.includes(src));
      expect(shown, "the gallery images, in the order of the answer").toEqual(
        gallery
      );
      const heights = await Promise.all(
        gallery.map(
          async (src) =>
            must(await page.locator(`img[src="${src}"]`).boundingBox()).height
        )
      );
      for (const height of heights) expect(height).toBeGreaterThan(0);
      expect(failed).toEqual([]);
    });
  }

  test("the two logos of the footer keep their rendered size", async ({
    page,
  }) => {
    await page.goto("/touren");
    const footer = page.getByRole("contentinfo");
    await expect(footer).toBeVisible();
    await loadAll(page);
    const size = async (name: string) => {
      const box = must(await footer.getByRole("img", { name }).boundingBox());
      return { width: Math.round(box.width), height: Math.round(box.height) };
    };
    // both fill the footer's navigation (two thirds of the footer) at the desktop width; the heights follow from the logos' proportions
    expect(await size("Logo Bezirksamt Lichtenberg von Berlin")).toEqual({
      width: 390,
      height: 78,
    });
    expect(
      await size("Logo Senatsverwaltung für Wirtschaft, Energie und Betriebe")
    ).toEqual({ width: 390, height: 71 });
  });
});
