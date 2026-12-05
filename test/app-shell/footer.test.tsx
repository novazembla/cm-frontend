import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { Footer } from "~/components/app/Footer";
import { Header } from "~/components/app/Header";
import { renderApp, type Locale } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import { ShellProviders } from "./helpers";

const FooterPage = () => <Footer />;
const HeaderPage = () => (
  <ShellProviders>
    <Header />
  </ShellProviders>
);

async function showFooter(locale: Locale) {
  setViewport("desktop");
  await renderApp({ Component: FooterPage, locale });
}

describe("Footer navigation", () => {
  it("German: lists the main and the footer entries that have a German path", async () => {
    await showFooter("de");
    const nav = within(screen.getByRole("contentinfo")).getByRole(
      "navigation",
      { name: "Weitere Inhalte" }
    );
    const links = within(nav).getAllByRole("link");
    // the five main entries come first, then the footer entries of config/index.ts: compared by path, not by name
    expect(links[0].getAttribute("href")).toBe("/karte");
    expect(
      within(nav)
        .getByRole("link", { name: "Veranstaltungen" })
        .getAttribute("href")
    ).toBe("/veranstaltungen");
    expect(
      within(nav).getByRole("link", { name: "Impressum" }).getAttribute("href")
    ).toBe("/seite/impressum");
  });

  it("English: hides the entries that have no English path", async () => {
    await showFooter("en");
    const nav = within(screen.getByRole("contentinfo")).getByRole(
      "navigation",
      { name: "secondary navigation" }
    );
    expect(
      within(nav).getByRole("link", { name: "Imprint" }).getAttribute("href")
    ).toBe("/page/imprint");
    expect(
      within(nav).queryByRole("link", { name: /Veranstaltungen|Events/ })
    ).toBeNull();
  });
});

describe("Header logo", () => {
  it.each([
    ["de", /KULTURKARTE\s+Lichtenberg/, /\/$/],
    ["en", /CULTURE MAP\s+Lichtenberg/, /\/en$/],
  ] as const)(
    "%s: the logo links to the home page of the language",
    async (locale, name, href) => {
      setViewport("desktop");
      await renderApp({ Component: HeaderPage, locale });
      const logo = within(screen.getByRole("banner")).getByRole("link", {
        name,
      });
      expect(logo.getAttribute("href")).toMatch(href);
    }
  );
});
