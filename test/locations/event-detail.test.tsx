import { must } from "../support/must";
import { staticAnswer } from "../support/staticAnswer";
import type { EventDetail } from "~/types/api";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import * as eventPage from "~/pages/event/[slug]";
import * as veranstaltungPage from "~/pages/veranstaltung/[slug]";
import { readSocialMedia } from "~/utils/apiJson";
import { world } from "../fixtures/world";
import { stubWorldClient } from "../pages/worldApollo";
import { itSendsPreviewHeaderOnlyOnPreviewReads } from "../pages/previewMatrix";
import { mapCalls } from "../pages/mapRecorder";
import { lastSeo, seoProps } from "../pages/seoRecorder";

// Event detail (the event routes are the twins `veranstaltung` and `event`): the data functions and the
// parts of the page that share their code with the location detail. They sit in this folder with the location detail tests.
vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);
vi.mock(
  "next-head-seo",
  async () => (await import("../pages/seoRecorder")).seoModule
);

const eventOf = (slug: string) =>
  must(world.data("frontendSettings+event", { slug }).event);
const ctx = (
  locale: string,
  slug: string,
  extra: Record<string, unknown> = {}
) => ({ locale, params: { slug }, ...extra }) as never;

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe.each([
  ["veranstaltung (de)", veranstaltungPage, "de", "event-complete-de"],
  ["event (en)", eventPage, "en", "event-complete-en"],
] as const)("event route %s", (_name, route, locale, slug) => {
  it("hands the event and the settings to the page", async () => {
    const calls = stubWorldClient();
    const result = staticAnswer(await route.getStaticProps(ctx(locale, slug)));
    expect(calls.map((c) => c.variables)).toEqual([{ slug }]);
    expect(result.props.event.slug[locale]).toBe(slug);
    expect(result.props.frontendSettings).toEqual(world.settings);
    expect(result.revalidate).toBe(3600);
  });

  it("an unknown or unpublished event is not found, and is looked at again after 240 seconds", async () => {
    stubWorldClient();
    const result = staticAnswer(
      await route.getStaticProps(ctx(locale, "does-not-exist"))
    );
    expect(result.notFound).toBe(true);
    expect(result.revalidate).toBe(240);
    expect(result.props.event).toBeUndefined();
  });

  it("renders every event on demand: no paths at build time, blocking fallback", async () => {
    expect(await route.getStaticPaths({} as never)).toEqual({
      paths: [],
      fallback: "blocking",
    });
  });

  describe("preview header", () => {
    itSendsPreviewHeaderOnlyOnPreviewReads(async (extra) => {
      const calls = stubWorldClient();
      await route.getStaticProps(ctx(locale, slug, extra));
      return calls;
    });
  });
});

describe("event detail page", () => {
  const Page = (props: ComponentProps<typeof veranstaltungPage.default>) => (
    <veranstaltungPage.default {...props} />
  );
  const render = (event: EventDetail, locale: "de" | "en" = "de") =>
    renderApp({
      Component: Page,
      locale,
      pageProps: { frontendSettings: world.settings, event },
      router: createTestRouter(locale, {
        query: { slug: event.slug[locale] },
        asPath: `/veranstaltung/${event.slug[locale]}`,
      }),
    });

  beforeEach(() => {
    mapCalls.length = 0;
    seoProps.length = 0;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2030-03-28T10:37:00+01:00"));
  });

  it("shows the event's title as the heading", async () => {
    const event = eventOf("event-complete-de");
    await render(event);
    expect(
      screen.getByRole("heading", { level: 1, name: event.title.de })
    ).toBeTruthy();
  });

  it("the canonical address is the event's own page, not a tour page", async () => {
    await render(eventOf("event-complete-de"));
    expect(lastSeo().canonical).not.toContain("/tour/");
    expect(lastSeo().canonical).toMatch(/\/event-complete-de$/);
  });

  it("a term that the settings do not know does not take the whole page down", async () => {
    const event = structuredClone(eventOf("event-complete-de"));
    event.terms = [{ ...event.terms[0], id: 9999 }, event.terms[1]];
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let renderError: unknown;
    try {
      await render(event);
    } catch (error) {
      renderError = error;
    }
    expect(
      renderError instanceof Error ? renderError.message : renderError
    ).toBeUndefined();
  });

  it("external links give no referrer (rel carries a valid noreferrer)", async () => {
    const event = structuredClone(eventOf("event-complete-de"));
    await render(event);
    const external = screen
      .getAllByRole("link")
      .filter((a) => a.getAttribute("target") === "_blank");
    expect(external.length).toBeGreaterThan(0);
    for (const a of external)
      expect(a.getAttribute("rel")?.split(/\s+/)).toContain("noreferrer");
  });

  it("a website value with an unsafe scheme is shown as text, not as a link", async () => {
    const event = structuredClone(eventOf("event-complete-de"));
    event.socialMedia = {
      ...readSocialMedia(event.socialMedia),
      website: "data:text/html,<b>x</b>",
      facebook: "https://www.facebook.com/complete",
    };
    await render(event);
    expect(document.querySelector('a[href^="data:"]')).toBeNull();
    expect(
      screen.getByText("data:text/html,<b>x</b>", { exact: false })
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "https://www.facebook.com/complete" })
    ).toBeTruthy();
  });
});

describe("event detail page: the photo credit", () => {
  const Page = (props: ComponentProps<typeof veranstaltungPage.default>) => (
    <veranstaltungPage.default {...props} />
  );

  beforeEach(() => {
    seoProps.length = 0;
  });

  it("a hero image without credits shows no credit line", async () => {
    const event = structuredClone(eventOf("event-complete-de"));
    must(event.heroImage).credits = null;
    // the gallery has credits of its own: this case is about the hero image alone
    event.images = [];
    await renderApp({
      Component: Page,
      locale: "de",
      pageProps: { frontendSettings: world.settings, event },
      router: createTestRouter("de", {
        asPath: "/veranstaltung/event-complete-de",
      }),
    });
    expect(screen.queryAllByText(/^©/)).toHaveLength(0);
  });
});
