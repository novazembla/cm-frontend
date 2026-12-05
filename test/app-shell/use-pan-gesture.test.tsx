import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { usePanGesture, type PanGestureHandlers } from "~/hooks/usePanGesture";

const Probe = ({ handlers }: { handlers: PanGestureHandlers }) => {
  const pan = usePanGesture(handlers);
  return (
    <div data-testid="surface" {...pan}>
      surface
    </div>
  );
};

// jsdom has no PointerEvent: the events are plain events with the fields the hook reads.
function pointer(target: Element | Window, type: string, x: number, y: number) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, {
    pointerId: 1,
    pointerType: "touch",
    isPrimary: true,
    button: 0,
    pageX: x,
    pageY: y,
  });
  fireEvent(target, event);
}

describe("usePanGesture", () => {
  it("reports the start and the moves of a pan, and its end with the offset", () => {
    const onPanStart = vi.fn();
    const onPan = vi.fn();
    const onPanEnd = vi.fn();
    render(<Probe handlers={{ onPanStart, onPan, onPanEnd }} />);
    pointer(screen.getByTestId("surface"), "pointerdown", 10, 10);
    pointer(window, "pointermove", 11, 10);
    expect(onPanStart).not.toHaveBeenCalled();
    pointer(window, "pointermove", 30, 15);
    expect(onPanStart).toHaveBeenCalledTimes(1);
    expect(onPan).toHaveBeenLastCalledWith(expect.anything(), {
      offset: { x: 20, y: 5 },
    });
    pointer(window, "pointerup", 40, 15);
    expect(onPanEnd).toHaveBeenCalledWith(expect.anything(), {
      offset: { x: 30, y: 5 },
    });
  });

  it("calls the handlers of the latest render, also for a gesture that began before it", () => {
    const first = vi.fn();
    const second = vi.fn();
    const view = render(<Probe handlers={{ onPan: first }} />);
    pointer(screen.getByTestId("surface"), "pointerdown", 0, 0);
    view.rerender(<Probe handlers={{ onPan: second }} />);
    pointer(window, "pointermove", 20, 0);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("a tap is a press and release on the element without a pan", () => {
    const onTap = vi.fn();
    render(<Probe handlers={{ onTap }} />);
    const surface = screen.getByTestId("surface");
    pointer(surface, "pointerdown", 5, 5);
    pointer(surface, "pointerup", 5, 5);
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it("without handlers the element gets no pointer handler", () => {
    render(<Probe handlers={{}} />);
    expect(screen.getByTestId("surface").getAttributeNames()).toEqual([
      "data-testid",
    ]);
  });

  it("stops following the pointer when the element goes while a gesture runs", () => {
    const onPan = vi.fn();
    const view = render(<Probe handlers={{ onPan }} />);
    pointer(screen.getByTestId("surface"), "pointerdown", 0, 0);
    view.unmount();
    pointer(window, "pointermove", 50, 0);
    expect(onPan).not.toHaveBeenCalled();
  });
});
