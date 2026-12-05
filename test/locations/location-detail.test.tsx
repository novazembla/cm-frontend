import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import OrtRoute from "~/pages/ort/[slug]";
import LocationRoute from "~/pages/location/[slug]";
import { world } from "../fixtures/world";
import { socialLinks } from "../support/socialLinks";
import { tr } from "../pages/locale";
import { callsTo, mapCalls, typedCallsTo } from "../pages/mapRecorder";
import type { LocationDetail, LocationEventItem } from "~/types/api";
import { lastSeo, seoProps } from "../pages/seoRecorder";
import { Header } from "~/components/app/Header";
import { setViewport } from "../support/viewport";
import { ShellProviders } from "../app-shell/helpers";
import { must } from "../support/must";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

const locationOf = (slug: string) =>
  must(world.data("frontendSettings+location", { slug }).location);
const complete = locationOf("location-complete-de");
const clone = <T,>(value: T): T => structuredClone(value);

// Both routes without their map layout.
const Ort = (props: ComponentProps<typeof OrtRoute>) => <OrtRoute {...props} />;
const Location = (props: ComponentProps<typeof LocationRoute>) => (
  <LocationRoute {...props} />
);

const render = (location: LocationDetail, locale: "de" | "en" = "de") =>
  renderApp({
    Component: locale === "de" ? Ort : Location,
    locale,
    pageProps: { frontendSettings: world.settings, location },
    router: createTestRouter(locale, {
      query: { slug: location.slug[locale] },
      asPath: `${locale === "en" ? "/en/location" : "/ort"}/${location.slug[locale]}`,
    }),
  });

const NOW = new Date("2030-03-28T10:37:00+01:00");

beforeEach(() => {
  mapCalls.length = 0;
  seoProps.length = 0;
});
afterEach(() => vi.useRealTimers());

describe.each([
  ["ort", "de"],
  ["location", "en"],
] as const)("location detail on the %s route", (_route, locale) => {
  it("shows the title, the address, the contact and the links", async () => {
    await render(locationOf(`location-complete-${locale}`), locale);
    expect(
      screen.getByRole("heading", { level: 1, name: complete.title[locale] })
    ).toBeTruthy();
    expect(screen.getByText(/Frankfurter Allee/)).toBeTruthy();
    expect(screen.getByText(/10365/)).toBeTruthy();
    const mail = screen.getByRole("link", {
      name: "kontakt@complete.example.org",
    });
    expect(mail.getAttribute("href")).toBe(
      "mailto:kontakt@complete.example.org"
    );
    const web = screen.getByRole("link", {
      name: "https://complete.example.org",
    });
    expect(web.getAttribute("href")).toBe("https://complete.example.org");
    expect(web.getAttribute("target")).toBe("_blank");
  });

  it("groups the terms by taxonomy under their labels", async () => {
    await render(locationOf(`location-complete-${locale}`), locale);
    const names = (ids: number[]) =>
      complete.terms
        .filter((t) => ids.includes(t.id))
        .map((t) => t.name[locale])
        .join(", ");
    for (const [label, ids] of [
      [
        "taxonomy.label.typeOfInstitution",
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      ],
      ["taxonomy.label.targetAudience", [13, 14, 15, 16, 17]],
      ["taxonomy.label.typeOfOrganisation", [18, 19, 20]],
    ] as const) {
      const heading = screen.getByText(tr(locale, label));
      expect(
        within(must(heading.parentElement)).getByText(names([...ids]))
      ).toBeTruthy();
    }
  });

  it("shows the accessibility terms as icons", async () => {
    await render(locationOf(`location-complete-${locale}`), locale);
    const icons = screen
      .getAllByRole("img")
      .filter((i) => i.getAttribute("src")?.startsWith("/accessibility/"));
    expect(icons.length).toBe(9);
  });

  it("the back link goes to the map of its language", async () => {
    await render(locationOf(`location-complete-${locale}`), locale);
    const back = screen
      .getAllByRole("link")
      .find((a) => /\/(karte|en\/map)$/.test(a.getAttribute("href") ?? ""));
    expect(back?.getAttribute("href")).toBe(
      locale === "de" ? "/karte" : "/en/map"
    );
  });
});

describe("location detail: sparse data", () => {
  it("a location with no address, contact, links or terms shows its title and no empty blocks", async () => {
    const minimal = locationOf("location-minimal-de");
    await render(minimal);
    expect(
      screen.getByRole("heading", { level: 1, name: minimal.title.de })
    ).toBeTruthy();
    expect(
      screen.queryByText(tr("de", "taxonomy.label.typeOfInstitution"))
    ).toBeNull();
    expect(screen.queryByText(tr("de", "location.label.agency"))).toBeNull();
    expect(screen.queryByRole("link", { name: /@/ })).toBeNull();
  });

  it("the agency shows when set", async () => {
    await render(complete);
    expect(screen.getByText(tr("de", "location.label.agency"))).toBeTruthy();
    expect(screen.getByText("Kulturamt Lichtenberg")).toBeTruthy();
  });

  it("the category above the title is the first primary term", async () => {
    await render(complete);
    expect(screen.getByText(complete.primaryTerms[0].name.de)).toBeTruthy();
  });
});

describe("location detail: the map", () => {
  it("shows the map's current view and highlights the location, panning to it", async () => {
    await render(complete);
    expect(callsTo("showCurrentView").length).toBeGreaterThan(0);
    const [highlights] = must(
      typedCallsTo<[{ [field: string]: unknown }[]]>("setHighlights").at(-1)
    );
    expect(highlights).toHaveLength(1);
    expect(highlights[0]).toMatchObject({
      id: complete.id,
      lat: complete.lat,
      lng: complete.lng,
      slug: complete.slug,
    });
    expect(callsTo("panTo").at(-1)?.slice(0, 2)).toEqual([
      complete.lng,
      complete.lat,
    ]);
  });

  it("the highlight carries the colour the settings give the location's first primary term", async () => {
    const settings = clone(world.settings);
    const termId = complete.primaryTerms[0].id;
    for (const taxonomy of settings.taxonomies)
      for (const term of taxonomy.terms)
        if (term.id === termId) term.color = "#123456";
    await renderApp({
      Component: Ort,
      locale: "de",
      pageProps: { frontendSettings: settings, location: complete },
      router: createTestRouter("de", {
        query: { slug: complete.slug.de },
        asPath: `/ort/${complete.slug.de}`,
      }),
    });
    const [highlights] = must(
      typedCallsTo<[{ [field: string]: unknown }[]]>("setHighlights").at(-1)
    );
    expect(highlights[0].color).toBe("#123456");
  });

  it("a location without coordinates is not highlighted and the map does not pan to it", async () => {
    const noCoordinates = locationOf("location-no-coordinates-de");
    expect(noCoordinates.lat).toBeNull();
    await render(noCoordinates);
    expect(callsTo("panTo")).toEqual([]);
    expect(callsTo("setHighlights")).toEqual([]);
  });
});

describe("location detail: events held at the location", () => {
  const event = (
    id: number,
    begin: string,
    end: string,
    title = `Event ${id}`
  ) => ({
    __typename: "Event",
    id,
    slug: { de: `event-${id}`, en: `event-${id}` },
    title: { de: title, en: title },
    description: null,
    heroImage: null,
    hasOwnPlace: false,
    firstEventDate: new Date(begin).toISOString(),
    lastEventDate: new Date(end).toISOString(),
    dates: [],
  });
  const withEvents = (events: LocationEventItem[]) => ({
    ...clone(complete),
    events,
  });
  const shown = () =>
    screen.queryAllByText(/^Event \d+$/).map((e) => e.textContent);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });

  it("shows the events that are running or still to come, earliest first", async () => {
    await render(
      withEvents([
        event(3, "2030-04-10T20:00:00+02:00", "2030-04-10T22:00:00+02:00"),
        event(1, "2030-03-28T09:00:00+01:00", "2030-03-28T23:00:00+01:00"), // running now
        event(2, "2030-03-29T20:00:00+01:00", "2030-03-29T22:00:00+01:00"),
      ])
    );
    expect(shown()).toEqual(["Event 1", "Event 2", "Event 3"]);
  });

  it("hides an event that ended before now, also earlier today", async () => {
    await render(
      withEvents([
        event(1, "2030-03-28T08:00:00+01:00", "2030-03-28T10:36:00+01:00"),
        event(2, "2030-03-20T08:00:00+01:00", "2030-03-21T10:00:00+01:00"),
        event(3, "2030-03-28T10:00:00+01:00", "2030-03-28T10:37:00+01:00"), // ends at this very moment
      ])
    );
    expect(shown()).toEqual(["Event 3"]);
  });

  it("hides an event that begins after the 100-day look-ahead", async () => {
    // 100 days after the start of the day: the 6th of July 2030, 00:00 Berlin summer time
    await render(
      withEvents([
        event(1, "2030-07-05T23:00:00+02:00", "2030-07-05T23:30:00+02:00"),
        event(2, "2030-07-06T12:00:00+02:00", "2030-07-06T13:00:00+02:00"),
        event(3, "2030-09-01T12:00:00+02:00", "2030-09-01T13:00:00+02:00"),
      ])
    );
    expect(shown()).toEqual(["Event 1"]);
  });

  it("the look-ahead is 100 calendar days: an event after midnight of the 100th day stays out across the clock change", async () => {
    // The clocks go forward on the 31st of March, so 100 steps of 24 hours end at 01:00 on the 6th of July.
    await render(
      withEvents([
        event(1, "2030-07-05T23:30:00+02:00", "2030-07-05T23:45:00+02:00"),
        event(2, "2030-07-06T00:30:00+02:00", "2030-07-06T00:45:00+02:00"),
      ])
    );
    expect(shown()).toEqual(["Event 1"]);
  });

  it("an event that has begun long ago and is still running is shown", async () => {
    await render(
      withEvents([
        event(1, "2029-12-01T10:00:00+01:00", "2030-05-01T10:00:00+02:00"),
      ])
    );
    expect(shown()).toEqual(["Event 1"]);
  });

  it("a location without events lists none", async () => {
    await render(withEvents([]));
    expect(shown()).toEqual([]);
  });
});

describe("location detail: the head", () => {
  it("the title is the location's, followed by the site name", async () => {
    await render(complete);
    expect(lastSeo().title?.startsWith(`${complete.title.de} - `)).toBe(true);
  });

  it("the canonical address is the location's own page, not a tour page", async () => {
    await render(complete);
    expect(lastSeo().canonical).toMatch(/\/location-complete-de$/);
    expect(lastSeo().canonical).not.toContain("/tour/");
  });

  it("in English the canonical address keeps the language prefix", async () => {
    await render(locationOf("location-complete-en"), "en");
    expect(lastSeo().canonical).toMatch(/\/en\//);
  });
});

describe("location detail: terms of the location and the settings", () => {
  const term = (id: number, taxonomyId: number, name: string) => ({
    __typename: "Term",
    id,
    name: { de: name, en: name },
    slug: { de: `t${id}`, en: `t${id}` },
    iconKey: "",
    taxonomyId,
  });

  it("a single known term is shown under its taxonomy", async () => {
    const location = {
      ...clone(complete),
      terms: [term(1, 1, "Begegnungsstätten")],
    };
    await render(location);
    expect(screen.getByText("Begegnungsstätten")).toBeTruthy();
  });

  it("a term that the settings do not know does not take the whole page down", async () => {
    const location = {
      ...clone(complete),
      terms: [term(9999, 1, "Neu angelegt"), term(1, 1, "Begegnungsstätten")],
    };
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let renderError: unknown;
    try {
      await render(location);
    } catch (error) {
      renderError = error;
    }
    expect(
      renderError instanceof Error ? renderError.message : renderError
    ).toBeUndefined();
    expect(screen.queryByText("Begegnungsstätten")).not.toBeNull();
  });
});

describe("location detail: HTML built from the address, contact and links", () => {
  it("markup in the address is shown as text and never becomes an element", async () => {
    const location = clone(complete);
    location.address = {
      ...must(location.address),
      street1:
        '<img src="x" alt="injected-image" onerror="window.__pwned = 1">',
    };
    location.contactInfo = {
      ...must(location.contactInfo),
      phone1: '<b id="injected-bold">0800</b>',
    };
    await render(location);
    expect(document.querySelector('img[alt="injected-image"]')).toBeNull();
    expect(document.getElementById("injected-bold")).toBeNull();
    expect(screen.queryByText(/injected-image/)).not.toBeNull();
  });

  it("external links give no referrer (rel carries a valid noreferrer)", async () => {
    await render(complete);
    const web = screen.getByRole("link", {
      name: "https://complete.example.org",
    });
    expect(web.getAttribute("rel")?.split(/\s+/)).toContain("noreferrer");
  });
});

describe("location detail: link schemes", () => {
  it.each(["javascript:alert(1)", "data:text/html,<b>x</b>", "not a url"])(
    "a website value of %j is shown as text, not as a link",
    async (value) => {
      const location = clone(complete);
      location.socialMedia = {
        ...socialLinks(location.socialMedia),
        website: value,
      };
      await render(location);
      expect(screen.queryByRole("link", { name: value })).toBeNull();
      expect(
        document.querySelector('a[href^="javascript:"], a[href^="data:"]')
      ).toBeNull();
      expect(screen.getByText(value, { exact: false })).toBeTruthy();
    }
  );

  it("a quote in a link value cannot break out of the attribute", async () => {
    const location = clone(complete);
    location.socialMedia = {
      ...socialLinks(location.socialMedia),
      website: 'https://x.example/"onmouseover="window.__pwned=1',
    };
    await render(location);
    expect(document.querySelector("[onmouseover]")).toBeNull();
  });

  it("mailto and tel values are links", async () => {
    const location = clone(complete);
    location.socialMedia = {
      ...socialLinks(location.socialMedia),
      website: "mailto:info@complete.example.org",
      facebook: "tel:+4930123456",
    };
    await render(location);
    expect(
      screen
        .getByRole("link", { name: "mailto:info@complete.example.org" })
        .getAttribute("href")
    ).toBe("mailto:info@complete.example.org");
    expect(
      screen.getByRole("link", { name: "tel:+4930123456" }).getAttribute("href")
    ).toBe("tel:+4930123456");
  });
});

describe("location detail: the photo credit", () => {
  it("shows the credit of the hero image", async () => {
    await render({ ...clone(complete), images: [] });
    expect(screen.getByText(/Singlespeedfahrer/)).toBeTruthy();
  });

  it("a hero image without credits shows no credit line", async () => {
    const location = { ...clone(complete), images: [] };
    must(location.heroImage).credits = null;
    await render(location);
    expect(
      screen.queryByText(new RegExp(`^${tr("de", "text.photo.credits")}`))
    ).toBeNull();
  });

  // docs/rules/site.md: the credit is the sign and the name, no colon
  it("a gallery image's credit is the credit sign and the name, without a colon", async () => {
    const location = clone(complete);
    must(location.heroImage).credits = null;
    location.images = [
      { ...must(location.images[0]), credits: { de: "Galerie-Autorin" } },
    ];
    await render(location);
    const line = must(screen.getByText(/Galerie-Autorin/).closest("p"));
    expect(line.textContent).toBe(
      `${tr("de", "text.photo.credits")} Galerie-Autorin`
    );
  });
});

describe("location detail: the social media links", () => {
  // the recorded venue may or may not carry a bluesky link yet: the test brings its own, next to the stored twitter one
  const withBluesky = () => {
    const location = clone(complete);
    location.socialMedia = {
      ...socialLinks(location.socialMedia),
      bluesky: "https://bsky.app/profile/complete.example.org",
    };
    return location;
  };

  it.each(["ort", "location"] as const)(
    "every filled value of socialMedia is a link to that address, a stored twitter value is not (%s route)",
    async (route) => {
      const location = withBluesky();
      const locale = route === "ort" ? "de" : "en";
      await render(location, locale);
      const { twitter: storedTwitter, ...shown } = socialLinks(
        location.socialMedia
      );
      const twitter = must(storedTwitter);
      expect(twitter).toBeTruthy();
      const entries = Object.entries(shown).filter(([, value]) => !!value);
      expect(entries.map(([key]) => key)).toContain("bluesky");
      expect(entries.length).toBeGreaterThanOrEqual(5);
      for (const [, url] of entries) {
        const link = screen.getByRole("link", { name: url });
        expect(link.getAttribute("href")).toBe(url);
      }
      expect(screen.queryByRole("link", { name: twitter })).toBeNull();
      expect(document.body.innerHTML).not.toContain(twitter);
    }
  );

  it("the bluesky link stands where the twitter link stood: after instagram, before youtube", async () => {
    const location = withBluesky();
    await render(location);
    const hrefs = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    const links = socialLinks(location.socialMedia);
    const at = (key: string) => hrefs.indexOf(must(links[key]));
    expect(at("instagram")).toBeGreaterThan(-1);
    expect(at("bluesky")).toBe(at("instagram") + 1);
    expect(at("youtube")).toBe(at("bluesky") + 1);
  });

  it("a venue without a bluesky value shows no bluesky link", async () => {
    const location = clone(complete);
    const { bluesky: _removed, ...withoutBluesky } = socialLinks(
      location.socialMedia
    );
    location.socialMedia = withoutBluesky;
    await render(location);
    // the share buttons link to bsky.app too, to its compose page, never to a profile
    expect(
      screen
        .queryAllByRole("link")
        .filter((link) =>
          link.getAttribute("href")?.includes("bsky.app/profile")
        )
    ).toHaveLength(0);
  });
});

// The language switch sits in the header of the layout; this puts it next to the detail route (desktop band, where it is inline).
describe("language switch on the location detail page", () => {
  it("the English link leads to the location's English slug, not to its German one", async () => {
    setViewport("desktop");
    const location = clone(complete);
    location.slug = { de: "x-de", en: "x-en" };
    await renderApp({
      Component: (props: ComponentProps<typeof OrtRoute>) => (
        <ShellProviders>
          <Header />
          <OrtRoute {...props} />
        </ShellProviders>
      ),
      locale: "de",
      pageProps: { frontendSettings: world.settings, location },
      router: createTestRouter("de", {
        query: { slug: "x-de" },
        asPath: "/ort/x-de",
      }),
    });
    const link = within(screen.getByRole("banner")).getByRole("link", {
      name: /^en$/i,
    });
    expect(link.getAttribute("href")).toMatch(/\/location\/x-en$/);
  });
});
