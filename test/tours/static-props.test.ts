import { afterEach, describe, expect, it, vi } from "vitest";
import * as tour from "~/pages/tour/[slug]";
import * as tourStop from "~/pages/tour/[slug]/[stop]";
import * as touren from "~/pages/touren";
import * as tours from "~/pages/tours";
import * as embedTour from "~/pages/embed/tour/[slug]";
import * as embedCreateTour from "~/pages/embed/create/tour";
import { world } from "../fixtures/world";
import { must } from "../support/must";
import { staticAnswer } from "../support/staticAnswer";
import { stubWorldClient } from "../pages/worldApollo";
import { itSendsPreviewHeaderOnlyOnPreviewReads } from "../pages/previewMatrix";

afterEach(() => vi.restoreAllMocks());

const ctx = (
  locale: string,
  params: Record<string, unknown>,
  extra: Record<string, unknown> = {}
) => ({ locale, params, ...extra }) as never;

describe.each([
  ["tour (page)", tour, 3600],
  ["embed/tour (page)", embedTour, 3600],
] as const)("tour route %s", (_name, page, revalidate) => {
  it("hands the tour and the settings to the page", async () => {
    const calls = stubWorldClient();
    const result = staticAnswer(
      await page.getStaticProps(ctx("de", { slug: "tour-complete-de" }))
    );
    expect(calls.map((c) => c.variables)).toEqual([
      { slug: "tour-complete-de" },
    ]);
    expect(result.props.tour.slug.de).toBe("tour-complete-de");
    expect(result.props.frontendSettings).toEqual(world.settings);
    expect(result.revalidate).toBe(revalidate);
  });

  it("an unknown or unpublished tour is not found, and is looked at again after 240 seconds", async () => {
    stubWorldClient();
    for (const slug of ["does-not-exist", "tour-draft-de"]) {
      const result = staticAnswer(
        await page.getStaticProps(ctx("de", { slug }))
      );
      expect(result.notFound).toBe(true);
      expect(result.revalidate).toBe(240);
    }
  });

  it("renders every tour on demand: no paths at build time, blocking fallback", async () => {
    expect(await page.getStaticPaths({} as never)).toEqual({
      paths: [],
      fallback: "blocking",
    });
  });

  describe("preview header", () => {
    itSendsPreviewHeaderOnlyOnPreviewReads(async (extra) => {
      const calls = stubWorldClient();
      await page.getStaticProps(ctx("de", { slug: "tour-complete-de" }, extra));
      return calls;
    });
  });
});

describe("tour stop route: the stop number", () => {
  const get = async (slug: string, stop: unknown, locale = "de") =>
    staticAnswer(
      await tourStop.getStaticProps(
        ctx(locale, stop === undefined ? { slug } : { slug, stop })
      )
    );

  it("stop 0 is the introduction: the tour without a stop", async () => {
    stubWorldClient();
    const result = await get("tour-complete-de", "0");
    expect(result.notFound).toBeUndefined();
    expect(result.props.tour.slug.de).toBe("tour-complete-de");
    expect(result.props.tourStop).toBeNull();
    expect(result.revalidate).toBe(300);
  });

  it("stop 1 is the first stop of the list", async () => {
    stubWorldClient();
    const result = await get("tour-complete-de", "1");
    expect(must(result.props.tourStop).number).toBe(1);
    expect(must(result.props.tourStop).id).toBe(
      result.props.tour.tourStops[0].id
    );
  });

  it("the last stop is found by its number", async () => {
    stubWorldClient();
    const result = await get("tour-complete-de", "4");
    expect(result.props.tour.tourStops).toHaveLength(4);
    expect(must(result.props.tourStop).number).toBe(4);
  });

  it("a stop number past the last stop is not found", async () => {
    stubWorldClient();
    const result = await get("tour-complete-de", "5");
    expect(result.notFound).toBe(true);
    expect(result.revalidate).toBe(240);
    expect(result.props.tour).toBeUndefined();
  });

  it.each([["-1"], ["abc"], [""], [undefined]])(
    "the stop %j is not found",
    async (stop) => {
      stubWorldClient();
      const result = await get("tour-complete-de", stop);
      expect(result.notFound).toBe(true);
    }
  );

  it("a stop given as a list takes its first entry", async () => {
    stubWorldClient();
    const result = await get("tour-complete-de", ["2", "3"]);
    expect(must(result.props.tourStop).number).toBe(2);
  });

  it("a tour without stops has an introduction but no stop 1", async () => {
    stubWorldClient();
    const intro = await get("tour-no-stops-de", "0");
    expect(intro.props.tourStop).toBeNull();
    expect(intro.props.tour.tourStops).toEqual([]);
    expect((await get("tour-no-stops-de", "1")).notFound).toBe(true);
  });

  it("an unknown tour is not found for stop 0 as well", async () => {
    stubWorldClient();
    const result = await get("does-not-exist", "0");
    expect(result.notFound).toBe(true);
    expect(result.revalidate).toBe(240);
  });

  it("renders every stop page on demand: no paths at build time, blocking fallback", async () => {
    expect(await tourStop.getStaticPaths({} as never)).toEqual({
      paths: [],
      fallback: "blocking",
    });
  });

  describe("preview header", () => {
    itSendsPreviewHeaderOnlyOnPreviewReads(async (extra) => {
      const calls = stubWorldClient();
      await tourStop.getStaticProps(
        ctx("de", { slug: "tour-complete-de", stop: "1" }, extra)
      );
      return calls;
    });
  });
});

describe.each([
  ["touren", touren],
  ["tours", tours],
  ["embed/create/tour", embedCreateTour],
] as const)("tour list route %s", (_name, page) => {
  const get = async () =>
    staticAnswer(await page.getStaticProps({ locale: "de" } as never));

  it("hands the tours, their count and the settings to the page", async () => {
    const calls = stubWorldClient();
    const result = await get();
    expect(calls[0].variables).toEqual({
      where: {},
      orderBy: [{ orderNumber: "asc" }],
      pageSize: 100,
      pageIndex: 0,
    });
    expect(result.props.totalCount).toBe(12);
    expect(result.props.tours).toHaveLength(12);
    expect(result.props.tours[0].slug.de).toBe("tour-complete-de");
    expect(result.props.frontendSettings).toEqual(world.settings);
    expect(result.revalidate).toBe(3600);
  });

  it("no answer for the list is not found", async () => {
    stubWorldClient({ tours: () => ({ tours: null }) });
    const result = await get();
    expect(result.notFound).toBe(true);
    expect(result.revalidate).toBe(240);
  });

  it("an empty list is still a page", async () => {
    stubWorldClient({ tours: () => ({ tours: { tours: [], totalCount: 0 } }) });
    const result = await get();
    expect(result.notFound).toBeUndefined();
    expect(result.props.tours).toEqual([]);
    expect(result.props.totalCount).toBe(0);
  });

  it("sends no preview header, whatever the context says", async () => {
    const calls = stubWorldClient();
    await page.getStaticProps({
      locale: "de",
      preview: true,
      previewData: { accessToken: "tok-1" },
    } as never);
    expect(calls[0].context?.headers).toBeUndefined();
  });
});
