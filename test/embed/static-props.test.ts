import { afterEach, describe, expect, it, vi } from "vitest";
import * as searchIndex from "~/pages/embed/search/index";
import * as searchFilter from "~/pages/embed/search/[filter]";
import * as createSearch from "~/pages/embed/create/search";
import * as createSelect from "~/pages/embed/create/select";
import { world } from "../fixtures/world";
import { staticAnswer } from "../support/staticAnswer";
import { stubWorldClient } from "../pages/worldApollo";

afterEach(() => vi.restoreAllMocks());

describe.each([
  ["embed/create/search", createSearch],
  ["embed/create/select", createSelect],
] as const)("embed creator %s", (_name, route) => {
  it("hands the settings to the page, and is renewed every 5 minutes", async () => {
    const calls = stubWorldClient();
    const result = staticAnswer(
      await route.getStaticProps({ locale: "en" } as never)
    );
    expect(calls.map((c) => c.key)).toEqual(["frontendSettings"]);
    expect(result.props.frontendSettings).toEqual(world.settings);
    expect(result.props._nextI18Next.initialLocale).toBe("en");
    expect(result.revalidate).toBe(300);
  });
});

describe.each([
  ["embed/search/[filter]", searchFilter],
  ["embed/search", searchIndex],
] as const)("embedded map route %s", (_name, route) => {
  const get = async (params: Record<string, unknown> = {}) =>
    staticAnswer(await route.getStaticProps({ locale: "de", params } as never));

  it("hands the filter segment and the settings to the page", async () => {
    stubWorldClient();
    const result = await get({ filter: "toi=1&s=kunst" });
    expect(result.props.filter).toBe("toi=1&s=kunst");
    expect(result.props.frontendSettings).toEqual(world.settings);
  });

  it("no filter segment becomes an empty filter", async () => {
    stubWorldClient();
    expect((await get()).props.filter).toBe("");
  });

  it("FE-701 asks Next.js to renew the page every 5 minutes", async () => {
    stubWorldClient();
    const result = await get({ filter: "toi=1" });
    expect(result.revalidate).toBe(300);
  });
});

describe("embed/search/[filter] paths", () => {
  it("renders every filter on demand: no paths at build time, blocking fallback", async () => {
    expect(await searchFilter.getStaticPaths({} as never)).toEqual({
      paths: [],
      fallback: "blocking",
    });
  });
});
