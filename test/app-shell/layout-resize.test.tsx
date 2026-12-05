import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup } from "@testing-library/react";
import LayoutFull from "~/components/app/LayoutFull";
import { renderApp } from "../support/renderApp";
import { resetViewport, setViewport } from "../support/viewport";

vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

// The layout's own resize handler is the debounced one: it carries `cancel`; the other resize listeners of the shell do not.
const isLayoutHandler = (fn: unknown) =>
  typeof fn === "function" &&
  typeof (fn as { cancel?: unknown }).cancel === "function";
const resizeCalls = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(
    ([type, fn]) => type === "resize" && isLayoutHandler(fn)
  );

const Page = () => <p>content</p>;
const Layout = (props: { children?: unknown }) => (
  <LayoutFull>{props.children as never}</LayoutFull>
);
Page.getLayout = (page: React.ReactElement) => <Layout>{page}</Layout>;

beforeEach(() => {
  setViewport("desktop");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  resetViewport();
});

describe("LayoutFull resize handler", () => {
  it("adds its resize listener once across re-renders and removes the same one on unmount", async () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const view = await renderApp({ Component: Page, locale: "de" });
    expect(resizeCalls(add)).toHaveLength(1);

    // A change of the breakpoint renders the layout again.
    act(() => setViewport("mobile"));
    act(() => setViewport("desktop"));
    expect(resizeCalls(add)).toHaveLength(1);
    expect(resizeCalls(remove)).toHaveLength(0);

    view.unmount();
    expect(resizeCalls(remove)).toHaveLength(1);
    expect(resizeCalls(remove)[0][1]).toBe(resizeCalls(add)[0][1]);
  });
});
