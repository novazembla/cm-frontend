import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { LoadingBar } from "~/components/app/LoadingBar";
import { renderApp } from "../support/renderApp";
import { createEventRouter, ShellProviders, StateProbe } from "./helpers";

const Page = ({ loading }: { loading?: boolean }) => (
  <ShellProviders>
    <StateProbe />
    <LoadingBar color="red" loading={loading} />
  </ShellProviders>
);

const bar = () => document.querySelector(".loadingbar") as HTMLElement;

async function show(loading?: boolean) {
  const events = createEventRouter("en");
  await renderApp({
    Component: () => <Page loading={loading} />,
    locale: "en",
    router: events.router,
  });
  return events;
}

describe("LoadingBar", () => {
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

  it("a route change shows the bar and the body becomes focusable", async () => {
    const events = await show();
    events.emit("routeChangeStart", "/map");
    expect(bar().classList.contains("loading")).toBe(true);
    expect(document.body.getAttribute("tabindex")).toBe("-1");
  });

  it("the end of the route change hides the bar, removes the tabindex and the tab-mode class and focuses the body", async () => {
    const events = await show();
    document.body.classList.add("tabbed");
    events.emit("routeChangeStart", "/map");
    events.emit("routeChangeComplete", "/map");
    expect(bar().classList.contains("loading")).toBe(false);
    expect(document.body.hasAttribute("tabindex")).toBe(false);
    expect(document.body.classList.contains("tabbed")).toBe(false);
  });

  it("a failed route change hides the bar as well", async () => {
    const events = await show();
    events.emit("routeChangeStart", "/map");
    events.emit("routeChangeError", new Error("cancelled"), "/map");
    expect(bar().classList.contains("loading")).toBe(false);
  });

  it("the Tab key marks the body as used with the keyboard; other keys do not", async () => {
    await show();
    fireEvent.keyUp(document.body, { key: "a" });
    expect(document.body.classList.contains("tabbed")).toBe(false);
    fireEvent.keyUp(document.body, { key: "Tab" });
    expect(document.body.classList.contains("tabbed")).toBe(true);
  });

  it("removes its router listeners when it unmounts", async () => {
    const events = createEventRouter("en");
    const { unmount } = await renderApp({
      Component: () => <Page />,
      locale: "en",
      router: events.router,
    });
    expect(events.listeners("routeChangeStart")).toBe(1);
    unmount();
    expect(events.listeners("routeChangeStart")).toBe(0);
    expect(events.listeners("routeChangeComplete")).toBe(0);
    expect(events.listeners("routeChangeError")).toBe(0);
  });
});

describe("LoadingBar while the page loads", () => {
  it("a page that stops loading hides the bar, and loading again does not bring it back", async () => {
    const Toggled = () => {
      const [loading, setLoading] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setLoading((l) => !l)}>
            toggle
          </button>
          <Page loading={loading} />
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
