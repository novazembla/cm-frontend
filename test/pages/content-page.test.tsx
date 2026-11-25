import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import SeiteRoute from "~/pages/seite/[slug]";
import PageRoute from "~/pages/page/[slug]";
import { world } from "../fixtures/world";
import { tr } from "./locale";
import { callsTo, mapCalls } from "./mapRecorder";
import { lastSeo, seoProps } from "./seoRecorder";
import { createEventRouter } from "../app-shell/helpers";

vi.mock("~/services/CultureMap", async () => (await import("./mapRecorder")).cultureMapModule);
vi.mock("next-head-seo", async () => (await import("./seoRecorder")).seoModule);

const pageOf = (slug: string) => (world.answer("frontendSettings+page", { slug }) as any).data.page;

// Both content routes without their map layout.
const Seite = (props: any) => <SeiteRoute {...props} />;
const Page = (props: any) => <PageRoute {...props} />;

const render = (page: any, locale: "de" | "en", router = createTestRouter(locale, { asPath: "/x" })) =>
  renderApp({
    Component: locale === "de" ? Seite : Page,
    locale,
    pageProps: { frontendSettings: world.settings, page },
    router,
  });

beforeEach(() => {
  mapCalls.length = 0;
  seoProps.length = 0;
});

describe.each([
  ["seite", "de", "impressum"],
  ["page", "en", "imprint"],
] as const)("content page on the %s route", (_route, locale, slug) => {
  it("shows the page's title as the heading and its HTML content", async () => {
    const page = pageOf(slug);
    await render(page, locale);
    expect(screen.getByRole("heading", { level: 1, name: page.title[locale] })).toBeTruthy();
    expect(screen.getByText(/Möllendorffstraße 6/)).toBeTruthy();
    expect(callsTo("showCurrentView").length).toBeGreaterThan(0);
  });

  it("the head carries the page's title", async () => {
    const page = pageOf(slug);
    await render(page, locale);
    expect(lastSeo().title).toMatch(new RegExp(`^${page.title[locale]} - `));
  });

  it("[BUG] FE-716 the canonical address is the page's own route, with its language's route name", async () => {
    await render(pageOf(slug), locale);
    const routeName = locale === "de" ? "seite" : "page";
    expect(lastSeo().canonical).toMatch(new RegExp(`/${routeName}/${slug}$`));
  });
});

describe("content page: the intro and the hero image", () => {
  it("shows the intro when there is one", async () => {
    const page = { ...structuredClone(pageOf("impressum")), intro: { de: "<p>Kurz gesagt</p>", en: "" } };
    await render(page, "de");
    expect(screen.getByText("Kurz gesagt")).toBeTruthy();
  });

  it("shows no intro block when there is none", async () => {
    const page = { ...structuredClone(pageOf("impressum")), intro: null };
    await render(page, "de");
    expect(screen.queryByText("Kurz gesagt")).toBeNull();
  });
});

describe("content page: the list of institution types", () => {
  const withList = (content: string) => ({
    ...structuredClone(pageOf("impressum")),
    content: { de: content, en: content },
  });

  it("the placeholder is replaced by every type of institution of the settings", async () => {
    await render(withList("<p>Arten:</p>[list-type-of-institutions]"), "de");
    const types = world.settings.taxonomies.find((t: any) => String(t.id) === world.settings.taxMapping.typeOfInstitution).terms;
    expect(types.length).toBeGreaterThan(0);
    for (const type of types) expect(screen.getByText(type.name.de)).toBeTruthy();
    expect(screen.queryByText(/\[list-type-of-institutions\]/)).toBeNull();
  });

  it("the types are listed alphabetically in the page's language", async () => {
    await render(withList("[list-type-of-institutions]"), "en");
    const types = world.settings.taxonomies.find((t: any) => String(t.id) === world.settings.taxMapping.typeOfInstitution).terms;
    const expected = types.map((t: any) => t.name.en).sort();
    const shown = expected.map((name: string) => screen.getByText(name));
    const positions = shown.map((el: Element) => Array.from(document.body.querySelectorAll("*")).indexOf(el));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
});

describe("content page: suggest-content page buttons", () => {
  const suggestPage = () => ({
    ...structuredClone(pageOf("impressum")),
    slug: { de: "inhalte-vorschlagen", en: "suggest-content" },
  });

  it("the German page offers both suggestion forms", async () => {
    const { router, push } = createEventRouter("de");
    await render(suggestPage(), "de", router);
    fireEvent.click(screen.getByRole("button", { name: tr("de", "suggestContent.button.suggestLocation") }));
    expect(push).toHaveBeenCalledWith("/ort-vorschlagen");
    fireEvent.click(screen.getByRole("button", { name: tr("de", "suggestContent.button.suggestEvent") }));
    expect(push).toHaveBeenLastCalledWith("/veranstaltung-vorschlagen");
  });

  it("another page has no such buttons", async () => {
    await render(pageOf("impressum"), "de");
    expect(screen.queryByRole("button", { name: tr("de", "suggestContent.button.suggestLocation") })).toBeNull();
  });

  it("[BUG] FE-718 the English page sends the visitor to the English route of the location form", async () => {
    const { router, push } = createEventRouter("en");
    const page = { ...suggestPage(), slug: { de: "inhalte-vorschlagen", en: "suggest-content" } };
    await render(page, "en", router);
    fireEvent.click(screen.getByRole("button", { name: tr("en", "suggestContent.button.suggestLocation") }));
    expect(push).toHaveBeenCalledWith("/suggest-a-location");
  });
});
