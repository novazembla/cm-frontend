import { BANDS, type BandName } from "../../support/viewport";
import { expect, test } from "../fixtures";

// Every band is a project; a spec runs in the bands it tags. This spec tags all nine,
// which also proves that the tag-to-project selection works.
const ALL_BANDS = (Object.keys(BANDS) as BandName[]).map((b) => `@${b}`);

test.use({ scenario: "smoke" });

test.describe("projects", { tag: ALL_BANDS }, () => {
  test("the project's viewport and input match its band", async ({
    page,
  }, testInfo) => {
    const name = testInfo.project.name as BandName;
    const band = BANDS[name];
    expect(testInfo.tags).toContain(`@${name}`);

    // the project's own grep selects exactly its own band tag: @mobile is not @mobile-landscape, @desktop is not @desktop-l
    const greps = ([] as RegExp[]).concat(testInfo.project.grep ?? []);
    expect(ALL_BANDS.filter((tag) => greps.some((g) => g.test(tag)))).toEqual([
      `@${name}`,
    ]);

    // a mobile viewport needs the viewport meta, as every real page has it
    await page.setContent(
      '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>band</title>'
    );

    const seen = await page.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
      mobileQuery: window.matchMedia("(max-width: 44.9999em)").matches,
      coarse: window.matchMedia("(pointer: coarse)").matches,
      fine: window.matchMedia("(pointer: fine)").matches,
    }));

    expect(seen.width).toBe(band.width);
    expect(seen.height).toBe(band.height);
    expect(seen.mobileQuery).toBe(band.width <= 44.9999 * 16);
    expect(seen.coarse).toBe(band.touch);
    expect(seen.fine).toBe(!band.touch);
  });
});
