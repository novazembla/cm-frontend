import { must } from "../support/must";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import CreateSearch from "~/pages/embed/create/search";
import CreateSelect from "~/pages/embed/create/select";
import CreateTour from "~/pages/embed/create/tour";
import { world } from "../fixtures/world";
import { mapCalls } from "../pages/mapRecorder";
import { resetApolloCache, stubGraphql } from "../map/graphqlStub";
import { appConfig } from "~/config";

// the address of the embedded page: the configured site, or the page's own origin when none is configured
const site = appConfig.baseUrl || window.location.origin;

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

// Embeds are German only by design: an embed made on an English creator page points at the German embed page, without /en.
const Search = (props: ComponentProps<typeof CreateSearch>) => (
  <CreateSearch {...props} />
);
const Select = () => <CreateSelect />;
const Tour = (props: ComponentProps<typeof CreateTour>) => (
  <CreateTour {...props} />
);

const embedSrc = () => {
  const code =
    document.querySelector<HTMLTextAreaElement>('textarea[spellcheck="false"]')
      ?.value ?? "";
  return /<iframe src="([^"]*)"/.exec(code)?.[1];
};

const tours = must(
  world.data("tours", {
    where: {},
    orderBy: [{ orderNumber: "asc" }],
    pageSize: 100,
    pageIndex: 0,
  }).tours
);

beforeEach(async () => {
  mapCalls.length = 0;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  await resetApolloCache();
  stubGraphql({
    locations: () => ({
      locations: { __typename: "LocationList", totalCount: 0, locations: [] },
    }),
    locationsIds: () => ({
      locationIds: { __typename: "LocationIds", ids: [] },
    }),
  });
});

describe("embed code made on an English creator page", () => {
  it("the search creator's code points at the German embed page", async () => {
    await renderApp({
      Component: Search,
      locale: "en",
      pageProps: { frontendSettings: world.settings },
    });
    await waitFor(() => expect(embedSrc()).toBeDefined());
    expect(embedSrc()).toBe(`${site}/embed/search/`);
  });

  it("the select creator's code points at the German embed page", async () => {
    await renderApp({
      Component: Select,
      locale: "en",
      pageProps: { frontendSettings: world.settings },
      router: createTestRouter("en", { asPath: "/en/embed/create/select" }),
    });
    expect(embedSrc()).toBe(`${site}/embed/search/ids=`);
  });

  it("the tour creator's code points at the German embed page", async () => {
    await renderApp({
      Component: Tour,
      locale: "en",
      pageProps: {
        frontendSettings: world.settings,
        tours: tours.tours,
        totalCount: tours.totalCount,
      },
      router: createTestRouter("en", { asPath: "/en/embed/create/tour" }),
    });
    expect(embedSrc()).toBe(`${site}/embed/tour/${tours.tours[0].slug.en}`);
  });
});
