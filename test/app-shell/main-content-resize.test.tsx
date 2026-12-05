import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { MainContent } from "~/components/app/MainContent";
import { useMainContentContext } from "~/provider";
import { renderApp } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import { ShellProviders } from "./helpers";
import { must } from "../support/must";

// How the drawer reacts to the window size and to a page that asks for vertical content.
function Controls() {
  const { setIsMainContentActive, mainContentClose } = useMainContentContext();
  useEffect(() => {
    setIsMainContentActive(true);
  }, [setIsMainContentActive]);
  return (
    <button type="button" onClick={() => mainContentClose()}>
      close drawer
    </button>
  );
}

const Page = () => {
  const [vertical, setVertical] = useState(false);
  return (
    <ShellProviders>
      <Controls />
      <button type="button" onClick={() => setVertical((v) => !v)}>
        toggle vertical
      </button>
      <MainContent isVerticalContent={vertical}>
        <p>content</p>
      </MainContent>
    </ShellProviders>
  );
};

const box = () =>
  must(document.querySelector<HTMLElement>(".motionDragContainer"));
const drawerX = () =>
  Number(box().style.transform.match(/translateX\((-?[\d.e+-]+)px\)/)?.[1]);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

async function show(size: { width: number; height: number }) {
  setViewport(size);
  await renderApp({ Component: Page, locale: "en" });
  // the resize event of setViewport has gone by without effect: the layout was computed on mount
  await act(async () => void (await vi.advanceTimersByTimeAsync(400)));
}
const settle = (ms: number) =>
  act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

describe("MainContent resize", () => {
  it("a new width brings a closed drawer back after the pause of 350 ms, and not before", async () => {
    await show({ width: 1280, height: 800 });
    fireEvent.click(screen.getByRole("button", { name: "close drawer" }));
    expect(drawerX()).toBe(-655);
    setViewport({ width: 1300, height: 800 });
    await settle(340);
    expect(drawerX()).toBe(-655);
    await settle(20);
    expect(drawerX()).toBe(0);
  });

  it("a change of the height alone leaves a closed drawer closed", async () => {
    await show({ width: 1280, height: 800 });
    fireEvent.click(screen.getByRole("button", { name: "close drawer" }));
    setViewport({ width: 1280, height: 700 });
    await settle(500);
    expect(drawerX()).toBe(-655);
  });

  it("stops listening to the window when it unmounts", async () => {
    setViewport({ width: 1280, height: 800 });
    const { unmount } = await renderApp({ Component: Page, locale: "en" });
    const off = vi.spyOn(window, "removeEventListener");
    unmount();
    expect(off.mock.calls.filter(([name]) => name === "resize")).toHaveLength(
      1
    );
  });
});

describe("MainContent vertical content", () => {
  it("sits at the top, and low on the screen once the page asks for vertical content, and back", async () => {
    await show({ width: 1280, height: 800 });
    expect(box().style.top).toBe("0px");
    fireEvent.click(screen.getByRole("button", { name: "toggle vertical" }));
    await settle(0);
    expect(box().style.top).toBe(`${800 - 250}px`);
    fireEvent.click(screen.getByRole("button", { name: "toggle vertical" }));
    await settle(0);
    expect(box().style.top).toBe("0px");
  });
});
