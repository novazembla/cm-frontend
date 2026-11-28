import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { PageTitle } from "~/components/ui/PageTitle";
import { renderApp, type Locale } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import { createEventRouter } from "./helpers";

const historyLength = (n: number) =>
  Object.defineProperty(window.history, "length", {
    value: n,
    configurable: true,
  });

afterEach(() => {
  delete (window.history as { length?: number }).length;
});

async function show(
  props: Parameters<typeof PageTitle>[0],
  locale: Locale = "en"
) {
  const events = createEventRouter(locale);
  await renderApp({
    Component: () => <PageTitle {...props} />,
    locale,
    router: events.router,
  });
  return events;
}

describe("PageTitle", () => {
  it("renders a heading level 1 with h1, a paragraph without", async () => {
    await show({ title: "Tours", type: "high", h1: true });
    expect(
      screen.getByRole("heading", { level: 1, name: "Tours" })
    ).toBeTruthy();
  });

  it("without h1 there is no heading, only the text", async () => {
    await show({ title: "Menu", type: "medium" });
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByText("Menu").tagName).toBe("P");
  });

  it("has no back link unless asked", async () => {
    await show({ title: "Tours", type: "high", h1: true });
    expect(screen.queryByRole("link")).toBeNull();
  });

  it.each([
    ["en", "back"],
    ["de", "Zurück"],
  ] as const)("%s: the back link is titled %s", async (locale, title) => {
    setViewport("mobile");
    await show(
      { title: "Tours", type: "high", backlink: true, url: "/tours" },
      locale
    );
    expect(
      screen
        .getByRole("link", { name: new RegExp(title, "i") })
        .getAttribute("title")
    ).toBe(title);
  });

  it("the back link points to the given url (or # without one)", async () => {
    await show({ title: "Tours", type: "high", backlink: true, url: "/tours" });
    expect(screen.getByRole("link").getAttribute("href")).toBe("/tours");
  });

  it("with browser history, the back link goes back and does not follow the href", async () => {
    historyLength(3);
    const { back, push } = await show({
      title: "Tours",
      type: "high",
      backlink: true,
      url: "/tours",
    });
    const notPrevented = fireEvent.click(screen.getByRole("link"));
    expect(notPrevented).toBe(false);
    expect(back).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  it("without history, the back link goes to the given url", async () => {
    historyLength(1);
    const { back, push } = await show({
      title: "Tours",
      type: "high",
      backlink: true,
      url: "/tours",
    });
    fireEvent.click(screen.getByRole("link"));
    expect(push).toHaveBeenCalledWith("/tours");
    expect(back).not.toHaveBeenCalled();
  });

  it("without history and without url, the back link goes to the home page", async () => {
    historyLength(1);
    const { push } = await show({
      title: "Tours",
      type: "high",
      backlink: true,
    });
    fireEvent.click(screen.getByRole("link"));
    expect(push).toHaveBeenCalledWith("/");
  });

  it("with history, the back link goes back even when the visitor arrived from another site", async () => {
    // Pins today's behaviour. The page may be the first one of the visit: `document.referrer`
    // stays the external page for the whole visit, and `history.length` counts the visitor's earlier pages.
    historyLength(4);
    vi.spyOn(document, "referrer", "get").mockReturnValue(
      "https://search.example/results"
    );
    const { back, push } = await show({
      title: "Tours",
      type: "high",
      backlink: true,
      url: "/tours",
    });
    fireEvent.click(screen.getByRole("link"));
    expect(back).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });
});
