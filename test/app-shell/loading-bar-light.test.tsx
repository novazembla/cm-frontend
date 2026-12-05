import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { LoadingBarLight } from "~/components/app/LoadingBarLight";
import { renderApp } from "../support/renderApp";
import { createEventRouter } from "./helpers";

const bar = () => document.querySelector(".loadingbar") as HTMLElement;

async function show(loading?: boolean) {
  const events = createEventRouter("en");
  const view = await renderApp({
    Component: ({ loading }: { loading?: boolean }) => (
      <LoadingBarLight color="red" loading={loading} />
    ),
    pageProps: { loading },
    locale: "en",
    router: events.router,
  });
  return { events, ...view };
}

describe("LoadingBarLight", () => {
  it("is idle after the first render and leaves the body without a tabindex", async () => {
    await show();
    expect(bar().classList.contains("loading")).toBe(false);
    expect(document.body.hasAttribute("tabindex")).toBe(false);
  });

  it("shows itself while the page is still loading at the first render", async () => {
    await show(true);
    expect(bar().classList.contains("loading")).toBe(true);
    expect(document.body.getAttribute("tabindex")).toBe("-1");
  });

  it("a route change shows the bar, its end hides it and clears the tab-mode class", async () => {
    const { events } = await show();
    document.body.classList.add("tabbed");
    events.emit("routeChangeStart", "/map");
    expect(bar().classList.contains("loading")).toBe(true);
    events.emit("routeChangeComplete", "/map");
    expect(bar().classList.contains("loading")).toBe(false);
    expect(document.body.hasAttribute("tabindex")).toBe(false);
    expect(document.body.classList.contains("tabbed")).toBe(false);
  });

  it("a failed route change hides the bar as well", async () => {
    const { events } = await show();
    events.emit("routeChangeStart", "/map");
    events.emit("routeChangeError", new Error("cancelled"), "/map");
    expect(bar().classList.contains("loading")).toBe(false);
  });

  it("removes its router listeners when it unmounts", async () => {
    const { events, unmount } = await show();
    expect(events.listeners("routeChangeStart")).toBe(1);
    unmount();
    expect(events.listeners("routeChangeStart")).toBe(0);
    expect(events.listeners("routeChangeComplete")).toBe(0);
    expect(events.listeners("routeChangeError")).toBe(0);
  });

  it("stops loading, then loading again does not bring the bar back", async () => {
    const Toggled = () => {
      const [loading, setLoading] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setLoading((l) => !l)}>
            toggle
          </button>
          <LoadingBarLight color="red" loading={loading} />
        </>
      );
    };
    await renderApp({
      Component: Toggled,
      locale: "en",
      router: createEventRouter("en").router,
    });
    expect(bar().classList.contains("loading")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "toggle" }));
    expect(bar().classList.contains("loading")).toBe(false);
    expect(document.body.hasAttribute("tabindex")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "toggle" }));
    expect(bar().classList.contains("loading")).toBe(false);
  });
});
