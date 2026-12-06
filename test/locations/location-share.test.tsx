import { must } from "../support/must";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import OrtRoute from "~/pages/ort/[slug]";
import LocationRoute from "~/pages/location/[slug]";
import { appConfig } from "~/config";
import { world } from "../fixtures/world";
import { tr } from "../pages/locale";
import { mapCalls } from "../pages/mapRecorder";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

// The address the location page hands to the share icons. The icons themselves (touch extras, copy) are in
// test/app-shell/share-icons.test.tsx.

const site = appConfig.baseUrl || window.location.origin;
const locationOf = (slug: string) =>
  must(world.data("frontendSettings+location", { slug }).location);
const Ort = (props: ComponentProps<typeof OrtRoute>) => <OrtRoute {...props} />;
const Location = (props: ComponentProps<typeof LocationRoute>) => (
  <LocationRoute {...props} />
);

beforeEach(() => {
  mapCalls.length = 0;
});

describe.each([
  ["ort", "de", "/ort"],
  ["location", "en", "/en/location"],
] as const)(
  "location detail on the %s route: share icons",
  (_route, locale, route) => {
    it("name the page's own address", async () => {
      const location = locationOf(`location-complete-${locale}`);
      await renderApp({
        Component: locale === "de" ? Ort : Location,
        locale,
        pageProps: { frontendSettings: world.settings, location },
        router: createTestRouter(locale, {
          query: { slug: location.slug[locale] },
          asPath: `${route}/${location.slug[locale]}`,
        }),
      });
      const url = encodeURIComponent(
        `${site}${route}/${location.slug[locale]}/`
      );
      expect(
        screen
          .getByRole("link", { name: tr(locale, "share.onFacebook") })
          .getAttribute("href")
      ).toContain(`sharer.php?u=${url}`);
      const bluesky = screen
        .getByRole("link", { name: tr(locale, "share.onBluesky") })
        .getAttribute("href");
      expect(bluesky).toContain("https://bsky.app/intent/compose?text=");
      expect(bluesky).toContain(
        encodeURIComponent(` ${site}${route}/${location.slug[locale]}/`)
      );
      expect(
        document.querySelector(
          'a[href*="twitter.com/intent"], a[href*="x.com/intent"]'
        )
      ).toBeNull();
    });
  }
);
