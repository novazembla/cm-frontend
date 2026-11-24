import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { Page404 } from "~/pages/404";
import { renderApp } from "../support/renderApp";

// The 404 page without its map layout: the smallest real page that goes
// through every provider of the app shell. The map itself needs WebGL,
// which jsdom does not have.
const NotFoundPage = () => <Page404 />;

describe("app shell", () => {
  it("mounts a page in German, the default language", async () => {
    await renderApp({ Component: NotFoundPage, locale: "de" });

    expect(
      screen.getByRole("heading", { level: 1, name: "Seite nicht gefunden" })
    ).toBeTruthy();
  });

  it("mounts a page in English", async () => {
    await renderApp({ Component: NotFoundPage, locale: "en" });

    expect(
      screen.getByRole("heading", { level: 1, name: "Page not found" })
    ).toBeTruthy();
  });
});
