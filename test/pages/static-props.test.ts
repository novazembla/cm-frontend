import { afterEach, describe, expect, it, vi } from "vitest";
import * as seite from "~/pages/seite/[slug]";
import * as page from "~/pages/page/[slug]";
import { world } from "../fixtures/world";
import { staticAnswer } from "../support/staticAnswer";
import { stubWorldClient } from "./worldApollo";
import { itSendsPreviewHeaderOnlyOnPreviewReads } from "./previewMatrix";

afterEach(() => vi.restoreAllMocks());

const ctx = (
  locale: string,
  slug: string,
  extra: Record<string, unknown> = {}
) => ({ locale, params: { slug }, ...extra }) as never;

describe.each([
  ["seite (de)", seite, "de", "impressum"],
  ["page (en)", page, "en", "imprint"],
] as const)("content page route %s", (_name, route, locale, slug) => {
  it("hands the page and the settings to the route", async () => {
    const calls = stubWorldClient();
    const result = staticAnswer(await route.getStaticProps(ctx(locale, slug)));
    expect(calls.map((c) => c.variables)).toEqual([{ slug }]);
    expect(result.props.page.slug[locale]).toBe(slug);
    expect(result.props.frontendSettings).toEqual(world.settings);
    expect(result.revalidate).toBe(3600);
  });

  it("an unknown slug is not found, and is looked at again after 240 seconds", async () => {
    stubWorldClient();
    const result = staticAnswer(
      await route.getStaticProps(ctx(locale, "does-not-exist"))
    );
    expect(result.notFound).toBe(true);
    expect(result.revalidate).toBe(240);
    expect(result.props.page).toBeUndefined();
  });

  it("renders every page on demand: no paths at build time, blocking fallback", async () => {
    expect(await route.getStaticPaths({} as never)).toEqual({
      paths: [],
      fallback: "blocking",
    });
  });

  describe("preview header", () => {
    itSendsPreviewHeaderOnlyOnPreviewReads(async (extra) => {
      const calls = stubWorldClient();
      await route.getStaticProps(ctx(locale, slug, extra));
      return calls;
    });
  });
});
