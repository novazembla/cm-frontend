import { beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import CreateSearch from "~/pages/embed/create/search";
import CreateSelect from "~/pages/embed/create/select";
import CreateTour from "~/pages/embed/create/tour";
import { world } from "../fixtures/world";
import { mapCalls } from "../pages/mapRecorder";
import { resetApolloCache, stubGraphql } from "../map/graphqlStub";

vi.mock("~/services/CultureMap", async () => (await import("../pages/mapRecorder")).cultureMapModule);
vi.mock("next-head-seo", async () => (await import("../pages/seoRecorder")).seoModule);

// What an embed made on an English creator page points at: the English embed page (an embed made in English stays English).
const Search = (props: any) => <CreateSearch {...props} />;
const Select = (props: any) => <CreateSelect {...props} />;
const Tour = (props: any) => <CreateTour {...props} />;

const embedSrc = () => {
  const code = document.querySelector<HTMLTextAreaElement>('textarea[spellcheck="false"]')?.value ?? "";
  return /<iframe src="([^"]*)"/.exec(code)?.[1];
};

const tours = (world.answer("tours", {
  where: {},
  orderBy: [{ orderNumber: "asc" }],
  pageSize: 100,
  pageIndex: 0,
}) as any).data.tours;

beforeEach(async () => {
  mapCalls.length = 0;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  await resetApolloCache();
  stubGraphql({
    locations: () => ({ locations: { __typename: "LocationList", totalCount: 0, locations: [] } }),
    locationsIds: () => ({ locationIds: { __typename: "LocationIds", ids: [] } }),
  });
});

describe("embed code made on an English creator page", () => {
  it("[BUG] FE-1202 the search creator's code points at the English embed page", async () => {
    await renderApp({ Component: Search, locale: "en", pageProps: { frontendSettings: world.settings } });
    await waitFor(() => expect(embedSrc()).toBeDefined());
    expect(embedSrc()).toBe("/en/embed/search/");
  });

  it("[BUG] FE-1202 the select creator's code points at the English embed page", async () => {
    await renderApp({
      Component: Select,
      locale: "en",
      pageProps: { frontendSettings: world.settings },
      router: createTestRouter("en", { asPath: "/en/embed/create/select" }),
    });
    expect(embedSrc()).toBe("/en/embed/search/ids=");
  });

  it("[BUG] FE-1202 the tour creator's code points at the English embed page", async () => {
    await renderApp({
      Component: Tour,
      locale: "en",
      pageProps: { frontendSettings: world.settings, tours: tours.tours, totalCount: tours.totalCount },
      router: createTestRouter("en", { asPath: "/en/embed/create/tour" }),
    });
    expect(embedSrc()).toBe(`/en/embed/tour/${tours.tours[0].slug.en}`);
  });
});
