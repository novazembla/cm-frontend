import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import SeiteRoute from "~/pages/seite/[slug]";
import PageRoute from "~/pages/page/[slug]";
import type { PageDetail } from "~/types/api";
import { world } from "../fixtures/world";
import { must } from "../support/must";
import { tr } from "./locale";
import { mapCalls } from "./mapRecorder";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("./mapRecorder")).cultureMapModule
);
vi.mock("next-head-seo", async () => (await import("./seoRecorder")).seoModule);

// What a content page shows of its data: the editor's HTML, the hero image's credit and the notice for a missing
// translation. The links inside the content (router, new tabs) are in test/app-shell/multilang-html.test.tsx; a real
// click through the stack is a page test (test/browser/content/content-page.spec.ts).

const pageOf = (slug: string) =>
  must(world.data("frontendSettings+page", { slug }).page);
const Seite = (props: ComponentProps<typeof SeiteRoute>) => (
  <SeiteRoute {...props} />
);
const Page = (props: ComponentProps<typeof PageRoute>) => (
  <PageRoute {...props} />
);

const render = (page: PageDetail, locale: "de" | "en") =>
  renderApp({
    Component: locale === "de" ? Seite : Page,
    locale,
    pageProps: { frontendSettings: world.settings, page },
    router: createTestRouter(locale, { asPath: "/x" }),
  });

beforeEach(() => {
  mapCalls.length = 0;
});

describe("content page: the editor's formatting", () => {
  it("becomes headings, lists, emphasis and a link that keeps its target", async () => {
    await render(pageOf("page-html-content-de"), "de");
    const main = screen.getByRole("main");
    expect(
      within(main).getByRole("heading", { level: 2, name: "Über uns" })
    ).toBeTruthy();
    expect(
      within(main).getByRole("heading", { level: 3, name: "Unsere Angebote" })
    ).toBeTruthy();
    expect(
      within(main)
        .getAllByRole("listitem")
        .map((li) => li.textContent)
    ).toEqual(expect.arrayContaining(["Offene Werkstatt", "Mitmachen"]));
    expect(main.querySelector("strong")?.textContent).toBe(
      "gemeinnütziger Verein"
    );
    const link = within(main).getByRole("link", { name: "unserer Website" });
    expect(link.getAttribute("href")).toBe("https://example.org/kiez");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("mail and phone links carry their addresses", async () => {
    const page = {
      ...structuredClone(pageOf("impressum")),
      content: {
        de: '<p><a href="mailto:post@example.org">Mail</a> <a href="tel:+493055500001">Telefon</a></p>',
        en: "",
      },
    };
    await render(page, "de");
    expect(
      screen.getByRole("link", { name: "Mail" }).getAttribute("href")
    ).toBe("mailto:post@example.org");
    expect(
      screen.getByRole("link", { name: "Telefon" }).getAttribute("href")
    ).toBe("tel:+493055500001");
  });
});

describe("content page: the hero image and the translation", () => {
  it("names the credit of the hero image", async () => {
    const page = pageOf("page-published-de");
    await render(page, "de");
    expect(
      screen.getByText(new RegExp(must(must(page.heroImage).credits).de))
    ).toBeTruthy();
  });

  it("in English, a page without a translation shows the notice and the German text", async () => {
    const page = pageOf("page-de-only-de");
    await render(page, "en");
    expect(
      screen.getByRole("heading", { level: 1, name: page.title.de })
    ).toBeTruthy();
    expect(screen.getByText(tr("en", "translation.comingSoon"))).toBeTruthy();
    expect(screen.getByText("Nur auf Deutsch.")).toBeTruthy();
  });
});
