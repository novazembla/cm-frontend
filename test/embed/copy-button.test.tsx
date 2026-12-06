import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import CreateTour from "~/pages/embed/create/tour";
import CreateSelect from "~/pages/embed/create/select";
import { LocationEmbedCodeSearch } from "~/components/modules/locationEmbedCodeSearch";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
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

// The copy button of the three embed creators puts the code of the text box on the clipboard. The clipboard is read
// whichever way it is written: today through a selection and `execCommand("copy")`, later perhaps `navigator.clipboard`.
// The button's own text does not change after a copy today, so that is not pinned.

const Tour = (props: ComponentProps<typeof CreateTour>) => (
  <CreateTour {...props} />
);
const Select = () => <CreateSelect />;

let copied: string[];
const code = () =>
  must(
    document.querySelector<HTMLTextAreaElement>('textarea[spellcheck="false"]')
  ).value;

beforeEach(() => {
  mapCalls.length = 0;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  copied = [];
  Object.defineProperty(document, "execCommand", {
    configurable: true,
    writable: true,
    value: vi.fn(() => {
      copied.push(window.getSelection()?.toString() ?? "");
      return true;
    }),
  });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn(async (text: string) => void copied.push(text)) },
  });
});
afterEach(() => {
  delete (document as { execCommand?: unknown }).execCommand;
  delete (navigator as { clipboard?: unknown }).clipboard;
});

describe.each(["de", "en"] as const)(
  "embed creators: the copy button (%s)",
  (locale) => {
    const button = () =>
      screen.getByRole("button", {
        name: tr(locale, "locations.embed.button.copy"),
      });

    it("search: copies the embed code of the filter", async () => {
      await renderApp({
        Component: () => <LocationEmbedCodeSearch query="toi=1,2&s=kunst" />,
        locale,
      });
      fireEvent.click(button());
      expect(copied).toEqual([code()]);
      expect(copied[0]).toContain(
        `<iframe src="${site}/embed/search/toi=1,2&s=kunst"`
      );
    });

    it("select: copies the embed code with the ids chosen so far", async () => {
      await renderApp({
        Component: Select,
        locale,
        pageProps: { frontendSettings: world.settings },
        router: createTestRouter(locale, { asPath: "/embed/create/select" }),
      });
      fireEvent.click(button());
      expect(copied).toEqual([code()]);
      expect(copied[0]).toContain(`<iframe src="${site}/embed/search/ids="`);
    });

    it("tour: copies the embed code", async () => {
      await renderApp({
        Component: Tour,
        locale,
        pageProps: { frontendSettings: world.settings },
        router: createTestRouter(locale, { asPath: "/embed/create/tour" }),
      });
      fireEvent.click(button());
      expect(copied).toEqual([code()]);
      expect(copied[0]).toContain("<iframe");
    });
  }
);
