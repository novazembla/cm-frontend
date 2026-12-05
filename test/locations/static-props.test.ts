import { afterEach, describe, expect, it, vi } from "vitest";
import * as ort from "~/pages/ort/[slug]";
import * as location from "~/pages/location/[slug]";
import { world } from "../fixtures/world";
import { staticAnswer } from "../support/staticAnswer";
import { stubWorldClient } from "../pages/worldApollo";
import { itSendsPreviewHeaderOnlyOnPreviewReads } from "../pages/previewMatrix";

// getStaticProps and getStaticPaths of both location routes, with the recorded API.
afterEach(() => vi.restoreAllMocks());

const ctx = (
  locale: string,
  slug: string,
  extra: Record<string, unknown> = {}
) => ({ locale, params: { slug }, ...extra }) as never;

describe.each([
  ["ort (de)", ort, "de", "location-complete-de"],
  ["location (en)", location, "en", "location-complete-en"],
] as const)("location route %s", (_name, page, locale, slug) => {
  it("hands the location and the settings to the page, and asks for the slug", async () => {
    const calls = stubWorldClient();
    const result = staticAnswer(await page.getStaticProps(ctx(locale, slug)));
    expect(calls.map((c) => c.variables)).toEqual([{ slug }]);
    expect(result.props.location.slug[locale]).toBe(slug);
    expect(result.props.frontendSettings).toEqual(world.settings);
    expect(result.props._nextI18Next.initialLocale).toBe(locale);
    expect(result.revalidate).toBe(3600);
    expect(result.notFound).toBeUndefined();
  });

  it("an unknown or unpublished slug is not found, and is looked at again after 240 seconds", async () => {
    stubWorldClient();
    for (const unknown of ["does-not-exist", "location-draft-de"]) {
      const result = staticAnswer(
        await page.getStaticProps(ctx(locale, unknown))
      );
      expect(result.notFound).toBe(true);
      expect(result.revalidate).toBe(240);
      expect(result.props.location).toBeUndefined();
    }
  });

  it("renders every location on demand: no paths at build time, blocking fallback", async () => {
    expect(await page.getStaticPaths({} as never)).toEqual({
      paths: [],
      fallback: "blocking",
    });
  });

  describe("preview header", () => {
    itSendsPreviewHeaderOnlyOnPreviewReads(async (extra) => {
      const calls = stubWorldClient();
      await page.getStaticProps(ctx(locale, slug, extra));
      return calls;
    });
  });
});

describe("the route twins agree", () => {
  it("both routes give the same props for the same location", async () => {
    stubWorldClient();
    const a = staticAnswer(
      await ort.getStaticProps(ctx("de", "location-complete-de"))
    );
    const b = staticAnswer(
      await location.getStaticProps(ctx("de", "location-complete-de"))
    );
    expect(b.props.location).toEqual(a.props.location);
    expect(b.revalidate).toBe(a.revalidate);
  });
});
