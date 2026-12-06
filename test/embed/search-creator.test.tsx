import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import CreateSearch from "~/pages/embed/create/search";
import {
  locationRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
} from "../map/graphqlStub";
import { mapCalls } from "../pages/mapRecorder";
import { must } from "../support/must";
import { appConfig } from "~/config";

// the address of the embedded page: the configured site, or the page's own origin when none is configured
const site = appConfig.baseUrl || window.location.origin;

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

// The search creator without its layout: what the filter does to the embed code and to the preview address.
const Creator = (props: ComponentProps<typeof CreateSearch>) => (
  <CreateSearch {...props} />
);

const IFRAME_TAIL =
  ' width="100%" height="300px" style="border:1px solid #ccc;" loading="lazy"></iframe>';
const codeBox = () =>
  document.querySelector<HTMLTextAreaElement>('textarea[spellcheck="false"]');
const previewSrc = () => document.querySelector("iframe")?.getAttribute("src");

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  mapCalls.length = 0;
  await resetApolloCache();
  stubGraphql({
    locations: () => ({
      locations: {
        __typename: "LocationList",
        totalCount: 1,
        locations: [locationRow(1)],
      },
    }),
    locationsIds: () => ({
      locationIds: { __typename: "LocationIds", ids: [1] },
    }),
  });
});

const render = () =>
  renderApp({
    Component: Creator,
    locale: "de",
    pageProps: { frontendSettings: settingsWithTaxonomies },
  });

describe("embed creator: search", () => {
  it("starts with the whole map: the code and the preview share one address", async () => {
    await render();
    await waitFor(() => expect(codeBox()).not.toBeNull());
    expect(must(codeBox()).value).toBe(
      `<iframe src="${site}/embed/search/"${IFRAME_TAIL}`
    );
    expect(previewSrc()).toBe(`${site}/embed/search/`);
  });

  it("a category chosen in the filter goes into the address of the code and of the preview", async () => {
    await render();
    await waitFor(() => expect(codeBox()).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Einrichtungsart" }));
    fireEvent.click(await screen.findByRole("checkbox", { name: "Museum de" }));
    await waitFor(() =>
      expect(previewSrc()).toBe(`${site}/embed/search/toi=10`)
    );
    expect(must(codeBox()).value).toBe(
      `<iframe src="${site}/embed/search/toi=10"${IFRAME_TAIL}`
    );
  });

  it("switching off the grouping adds cluster=0, switching it on again takes it out", async () => {
    await render();
    await waitFor(() => expect(codeBox()).not.toBeNull());
    fireEvent.click(
      screen.getByRole("button", { name: "Weitere Einstellungen" })
    );
    const group = () =>
      screen.getByRole("checkbox", { name: "Naheliegende Orte gruppieren" });
    fireEvent.click(
      await screen.findByRole("checkbox", {
        name: "Naheliegende Orte gruppieren",
      })
    );
    await waitFor(() =>
      expect(must(codeBox()).value).toBe(
        `<iframe src="${site}/embed/search/cluster=0"${IFRAME_TAIL}`
      )
    );
    fireEvent.click(group());
    await waitFor(() =>
      expect(must(codeBox()).value).toBe(
        `<iframe src="${site}/embed/search/"${IFRAME_TAIL}`
      )
    );
  });
});
