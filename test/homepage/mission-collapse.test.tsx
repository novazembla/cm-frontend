import { must } from "../support/must";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  isInaccessible,
  screen,
  waitFor,
} from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import HomeRoute from "~/pages/index";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

// The mission statement is a collapsible panel below 720 px: open it is read by everybody, once closed it is out of the
// accessibility tree. The panel animates shut, so the test waits for the end of the animation.

const homepage = must(world.data("homepage+frontendSettings", {}).homepage);
const Home = (props: ComponentProps<typeof HomeRoute>) => (
  <HomeRoute {...props} />
);

const render = (locale: "de" | "en") =>
  renderApp({
    Component: Home,
    locale,
    pageProps: { frontendSettings: world.settings, homepage },
    router: createTestRouter(locale, { asPath: locale === "en" ? "/en" : "/" }),
  });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  setViewport("mobile");
});

describe.each(["de", "en"] as const)(
  "home page: the mission statement panel (%s)",
  (locale) => {
    it("is reachable while open and out of the accessibility tree once the close button has shut it", async () => {
      await render(locale);
      const text = () =>
        screen.getByText(must(homepage.missionStatement)[locale]);
      expect(isInaccessible(text())).toBe(false);
      fireEvent.click(
        screen.getByRole("button", {
          name: tr(locale, "mission.statement.close"),
        })
      );
      await waitFor(() => expect(isInaccessible(text())).toBe(true));
      expect(
        screen.queryByRole("button", {
          name: tr(locale, "mission.statement.close"),
        })
      ).toBeNull();
    });
  }
);
