import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { MainContent } from "~/components/app/MainContent";
import { useMainContentContext } from "~/provider";
import { renderApp } from "../support/renderApp";
import { setViewport, type BandName } from "../support/viewport";
import { ShellProviders } from "./helpers";

// The calls of `controls.start` of the drawer are recorded; the real controls still run.
const started = vi.hoisted(() => ({ calls: [] as Record<string, unknown>[] }));
vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return {
    ...actual,
    useAnimation: () => {
      const controls = actual.useAnimation();
      const start = controls.start.bind(controls);
      controls.start = ((definition: Record<string, unknown>) => {
        started.calls.push(definition);
        return start(definition as never);
      }) as typeof controls.start;
      return controls;
    },
  };
});

function Closer() {
  const { setIsMainContentActive, mainContentClose } = useMainContentContext();
  useEffect(() => {
    setIsMainContentActive(true);
  }, [setIsMainContentActive]);
  return <button onClick={() => mainContentClose()}>close drawer</button>;
}

const Page = () => (
  <ShellProviders>
    <Closer />
    <MainContent>
      <p>content</p>
    </MainContent>
  </ShellProviders>
);

// How far the drawer slides to the left when it closes
async function closeDistance(size: BandName | { width: number; height: number }) {
  setViewport(size);
  await renderApp({ Component: Page, locale: "en" });
  started.calls.length = 0;
  fireEvent.click(screen.getByRole("button", { name: "close drawer" }));
  const close = started.calls.find((c) => typeof c.translateX === "number" && c.translateX !== 0);
  return close ? -(close.translateX as number) : undefined;
}

beforeEach(() => {
  started.calls.length = 0;
});

describe("MainContent drawer distance on close", () => {
  it.each([
    [{ width: 336, height: 700 }, 336 * 0.9 - 60],
    [{ width: 390, height: 844 }, 390 * 0.9 - 60],
    [{ width: 719, height: 900 }, 719 * 0.9 - 60],
    [{ width: 768, height: 1024 }, 768 * 0.8 - 80],
    [{ width: 992, height: 768 }, 992 * 0.666 - 992 * 0.1],
    [{ width: 1280, height: 800 }, 655],
    [{ width: 1920, height: 1080 }, 695 + (1920 * 0.08 - 55) - 100],
  ])("at %j the drawer slides %d px", async (size, expected) => {
    expect(await closeDistance(size)).toBeCloseTo(expected, 5);
  });

  it("[BUG] FE-412 below 336 px the drawer slides by the phone formula, not the one for 1920 px and up", async () => {
    const width = 320;
    expect(await closeDistance({ width, height: 640 })).toBeCloseTo(width * 0.9 - 60, 5);
  });
});
