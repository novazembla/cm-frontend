import type { GetStaticProps } from "next";
import { beforeEach, describe, expect, it } from "vitest";
import * as karteIndex from "~/pages/karte/index";
import * as karteFilter from "~/pages/karte/[filter]";
import * as mapIndex from "~/pages/map/index";
import * as mapFilter from "~/pages/map/[filter]";
import { frontendSettings } from "../fixtures/frontendSettings";
import { resetApolloCache, stubGraphql } from "./graphqlStub";

// getStaticProps of the map pages, called as functions with a stubbed API.
const ctx = (locale: string, filter?: string) =>
  ({ locale, params: filter === undefined ? {} : { filter } }) as never;

// The props and the revalidation of an answer that has props.
const staticProps = async (
  page: { getStaticProps: GetStaticProps },
  context: never
) => {
  const result = await page.getStaticProps(context);
  if (!("props" in result)) throw new Error("the page answered without props");
  return { props: await result.props, revalidate: result.revalidate };
};

beforeEach(async () => {
  await resetApolloCache();
  stubGraphql({ anonymous: () => ({ frontendSettings }) });
});

describe.each([
  ["karte", karteFilter, karteIndex],
  ["map", mapFilter, mapIndex],
])("map route twin %s", (_name, filterPage, indexPage) => {
  it("hands the filter segment to the page unchanged", async () => {
    const result = await staticProps(
      filterPage,
      ctx("de", "s=kunst&toi=10,11")
    );
    expect(result.props.filter).toBe("s=kunst&toi=10,11");
    expect(result.props.frontendSettings).toEqual(frontendSettings);
    expect(result.revalidate).toBe(300);
  });

  it("an empty filter segment becomes an empty string", async () => {
    const result = await staticProps(filterPage, ctx("en"));
    expect(result.props.filter).toBe("");
  });

  it("renders any filter on demand (no paths at build time, blocking fallback)", async () => {
    expect(await filterPage.getStaticPaths({} as never)).toEqual({
      paths: [],
      fallback: "blocking",
    });
  });

  it("the page without a filter sends no filter prop", async () => {
    const result = await staticProps(indexPage, ctx("de"));
    expect(result.props).not.toHaveProperty("filter");
    expect(result.revalidate).toBe(300);
  });
});
