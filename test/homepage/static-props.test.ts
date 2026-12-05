import { afterEach, describe, expect, it, vi } from "vitest";
import * as home from "~/pages/index";
import { readHighlights } from "~/utils/apiJson";
import { world } from "../fixtures/world";
import { must } from "../support/must";
import { staticAnswer } from "../support/staticAnswer";
import { stubWorldClient } from "../pages/worldApollo";
import { itSendsPreviewHeaderOnlyOnPreviewReads } from "../pages/previewMatrix";

afterEach(() => vi.restoreAllMocks());

describe("home page getStaticProps", () => {
  it("hands the homepage and the settings to the page, and is renewed every 5 minutes", async () => {
    const calls = stubWorldClient();
    const result = staticAnswer(
      await home.getStaticProps({ locale: "de" } as never)
    );
    expect(calls).toHaveLength(1);
    expect(calls[0].key).toBe("homepage+frontendSettings");
    expect(
      readHighlights(must(result.props.homepage).highlights).length
    ).toBeGreaterThan(0);
    expect(must(must(result.props.homepage).missionStatementPage).slug.de).toBe(
      "kultur-in-lichtenberg"
    );
    expect(result.props.frontendSettings).toEqual(world.settings);
    expect(result.props._nextI18Next.initialLocale).toBe("de");
    expect(result.revalidate).toBe(300);
  });

  it("falls back to English translations without a locale", async () => {
    stubWorldClient();
    const result = staticAnswer(await home.getStaticProps({} as never));
    expect(result.props._nextI18Next.initialLocale).toBe("en");
  });

  it("an answer without a homepage still renders a page (undefined homepage)", async () => {
    stubWorldClient({
      "homepage+frontendSettings": () => ({
        homepage: null,
        frontendSettings: world.settings,
      }),
    });
    const result = staticAnswer(
      await home.getStaticProps({ locale: "de" } as never)
    );
    expect(result.notFound).toBeUndefined();
    expect(result.props.homepage).toBeNull();
  });

  describe("preview header", () => {
    itSendsPreviewHeaderOnlyOnPreviewReads(async (extra) => {
      const calls = stubWorldClient();
      await home.getStaticProps({ locale: "de", ...extra } as never);
      return calls;
    });
  });
});
