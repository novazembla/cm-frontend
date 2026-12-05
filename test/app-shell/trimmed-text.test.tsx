import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { TrimmedTextWithBottomEdge } from "~/components/ui/TrimmedTextWithBottomEdge";
import { renderApp } from "../support/renderApp";

// jsdom has no layout: a line is taken to hold 50 characters, so the text of 300 characters takes six lines. What the
// real browser measures (the width of the last line, the edge) is not covered here.
const long = "abcdefghij".repeat(30);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(
    function (this: HTMLElement) {
      const length = (
        (this as unknown as { innerText?: string }).innerText ??
        this.textContent ??
        ""
      ).length;
      return Array.from({ length: Math.ceil(length / 50) }, () => ({
        width: 10,
      })) as unknown as DOMRectList;
    }
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(200);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const settle = (ms: number) =>
  act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const shown = () => document.body.textContent ?? "";

async function show(text: string, numLines?: number) {
  return renderApp({
    Component: () => (
      <TrimmedTextWithBottomEdge text={text} numLines={numLines} />
    ),
    locale: "de",
  });
}

describe("TrimmedTextWithBottomEdge", () => {
  it("shows a short text as it is, with no ellipsis", async () => {
    await show("Ein kurzer Text");
    await settle(500);
    expect(shown()).toContain("Ein kurzer Text");
    expect(shown()).not.toContain("…");
  });

  it("cuts a long text to the lines allowed after the pause of 350 ms, and marks the cut", async () => {
    await show(long, 3);
    expect(shown()).toContain(long);
    await settle(340);
    expect(shown()).toContain(long);
    await settle(20);
    expect(shown()).not.toContain(long);
    expect(shown()).toContain(long.slice(0, 150));
    expect(shown()).toContain("…");
  });

  it("cuts again when the window is resized", async () => {
    await show(long, 3);
    await settle(500);
    expect(shown()).toContain("…");
    window.dispatchEvent(new Event("resize"));
    await settle(400);
    expect(shown()).toContain(long.slice(0, 150));
    expect(shown()).toContain("…");
  });

  it("a text that fits the lines stays whole", async () => {
    await show(long, 7);
    await settle(500);
    expect(shown()).toContain(long);
    expect(shown()).not.toContain("…");
  });

  it("stops listening to the window when it unmounts, and a short text never listens", async () => {
    const on = vi.spyOn(window, "addEventListener");
    const off = vi.spyOn(window, "removeEventListener");
    const view = await show("kurz");
    expect(on.mock.calls.filter(([name]) => name === "resize")).toHaveLength(0);
    view.unmount();
    const longView = await show(long);
    expect(on.mock.calls.filter(([name]) => name === "resize")).toHaveLength(1);
    longView.unmount();
    expect(off.mock.calls.filter(([name]) => name === "resize")).toHaveLength(
      1
    );
  });

  it("a resize measures the text the component shows now, not the one it had at the start", async () => {
    const other = "klmnopqrst".repeat(30);
    const Swap = () => {
      const [text, setText] = useState(long);
      return (
        <>
          <button type="button" onClick={() => setText(other)}>
            swap
          </button>
          <TrimmedTextWithBottomEdge text={text} numLines={3} />
        </>
      );
    };
    await renderApp({ Component: Swap, locale: "de" });
    await settle(500);
    fireEvent.click(screen.getByRole("button", { name: "swap" }));
    window.dispatchEvent(new Event("resize"));
    await settle(400);
    expect(shown()).toContain(other.slice(0, 150));
    expect(shown()).not.toContain(long.slice(0, 150));
  });
});
