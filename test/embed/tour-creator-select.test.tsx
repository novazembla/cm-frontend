import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import CreateTour from "~/pages/embed/create/tour";
import { world } from "../fixtures/world";
import { mapCalls } from "../pages/mapRecorder";
import { must } from "../support/must";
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

// The tour embed creator: the preview and the code follow the tour chosen in the radio group.

const Tour = (props: ComponentProps<typeof CreateTour>) => (
  <CreateTour {...props} />
);
const tours = must(
  world.data("tours", {
    where: {},
    orderBy: [{ orderNumber: "asc" }],
    pageSize: 100,
    pageIndex: 0,
  }).tours
);

const code = () =>
  must(
    document.querySelector<HTMLTextAreaElement>('textarea[spellcheck="false"]')
  ).value;
const previewSrc = () => document.querySelector("iframe")?.getAttribute("src");

beforeEach(() => {
  mapCalls.length = 0;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

describe("tour embed creator: the chosen tour (de)", () => {
  it("choosing another tour changes the code and the preview", async () => {
    await renderApp({
      Component: Tour,
      locale: "de",
      pageProps: {
        frontendSettings: world.settings,
        tours: tours.tours,
        totalCount: tours.totalCount,
      },
      router: createTestRouter("de", { asPath: "/embed/create/tour" }),
    });
    expect(tours.tours.length).toBeGreaterThan(1);
    const [first, second] = tours.tours;
    expect(code()).toContain(`/embed/tour/${first.slug.de}"`);
    expect(previewSrc()).toBe(`${site}/embed/tour/${first.slug.de}`);

    fireEvent.click(screen.getByRole("radio", { name: second.title.de }));
    await waitFor(() =>
      expect(code()).toContain(`/embed/tour/${second.slug.de}"`)
    );
    expect(previewSrc()).toBe(`${site}/embed/tour/${second.slug.de}`);
  });
});
