import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import CreateTour from "~/pages/embed/create/tour";
import CreateSelect from "~/pages/embed/create/select";
import { LocationEmbedCodeSearch } from "~/components/modules/locationEmbedCodeSearch";
import { ShareIcons } from "~/components/ui/ShareIcons";
import { appConfig } from "~/config";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
import { mapCalls } from "../pages/mapRecorder";
import { must } from "../support/must";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

// Shared and embedded addresses are absolute: built on the configured site address, or on the address of the page when
// none is configured (as in a build without NEXT_PUBLIC_URL).

const SITE = "https://culturemap.test";
const ORIGIN = window.location.origin;
const configured = appConfig.baseUrl;

const tours = must(
  world.data("tours", {
    where: {},
    orderBy: [{ orderNumber: "asc" }],
    pageSize: 100,
    pageIndex: 0,
  }).tours
);

const Tour = (props: ComponentProps<typeof CreateTour>) => (
  <CreateTour {...props} />
);
const Select = () => <CreateSelect />;

let copied: string[];
const embedCodeText = () =>
  (screen.getByRole("textbox") as HTMLTextAreaElement).value;
const previewSrc = () => document.querySelector("iframe")?.getAttribute("src");

beforeEach(() => {
  mapCalls.length = 0;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  copied = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn(async (text: string) => void copied.push(text)) },
  });
});
afterEach(() => {
  appConfig.baseUrl = configured;
  delete (navigator as { clipboard?: unknown }).clipboard;
});

describe.each([
  ["no site address is configured", "", ORIGIN],
  ["a site address is configured", SITE, SITE],
] as const)("when %s", (_name, baseUrl, origin) => {
  beforeEach(() => {
    appConfig.baseUrl = baseUrl;
  });

  describe("share icons", () => {
    const show = () =>
      renderApp({
        Component: () => (
          <ShareIcons
            title="Museum"
            url={`${baseUrl}/en/location/blo-studios/`}
          />
        ),
        locale: "en",
      });
    const address = `${origin}/en/location/blo-studios/`;

    it("the copy button copies the absolute address", async () => {
      await show();
      fireEvent.click(screen.getByTitle("Copy url to clipboard"));
      expect(copied).toEqual([address]);
    });

    it("the Facebook and Bluesky links carry the absolute address", async () => {
      await show();
      expect(screen.getByTitle("Share on Facebook").getAttribute("href")).toBe(
        `http://www.facebook.com/sharer.php?u=${encodeURIComponent(address)}&t=Museum`
      );
      expect(screen.getByTitle("Share on Bluesky").getAttribute("href")).toBe(
        `https://bsky.app/intent/compose?text=${encodeURIComponent(`Museum ${address}`)}`
      );
    });
  });

  describe("embed codes", () => {
    const tail =
      ' width="100%" height="300px" style="border:1px solid #ccc;" loading="lazy"></iframe>';

    it("search: the code and the preview use the absolute address", async () => {
      await renderApp({
        Component: () => <LocationEmbedCodeSearch query="toi=1,2" />,
        locale: "de",
      });
      expect(embedCodeText()).toBe(
        `<iframe src="${origin}/embed/search/toi=1,2"${tail}`
      );
      expect(previewSrc()).toBe(`${origin}/embed/search/toi=1,2`);
      fireEvent.click(
        screen.getByRole("button", {
          name: tr("de", "locations.embed.button.copy"),
        })
      );
      expect(copied).toEqual([embedCodeText()]);
    });

    it("select: the code and the preview use the absolute address", async () => {
      await renderApp({
        Component: Select,
        locale: "de",
        pageProps: { frontendSettings: world.settings },
        router: createTestRouter("de", { asPath: "/embed/create/select" }),
      });
      expect(embedCodeText()).toBe(
        `<iframe src="${origin}/embed/search/ids="${tail}`
      );
      expect(previewSrc()).toBe(`${origin}/embed/search/ids=`);
    });

    it("tour: the code and the preview use the absolute address", async () => {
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
      expect(embedCodeText()).toBe(
        `<iframe src="${origin}/embed/tour/${tours.tours[0].slug.de}"${tail}`
      );
      expect(previewSrc()).toBe(
        `${origin}/embed/tour/${tours.tours[0].slug.de}`
      );
    });
  });
});
