import { useEffect, useLayoutEffect, useRef } from "react";
import type React from "react";

export type PanInfo = { offset: { x: number; y: number } };

export type PanGestureHandlers = {
  onPanStart?: (event: PointerEvent, info: PanInfo) => void;
  onPan?: (event: PointerEvent, info: PanInfo) => void;
  onPanEnd?: (event: PointerEvent, info: PanInfo) => void;
  onTap?: (event: PointerEvent) => void;
};

// A pan starts once the pointer has moved this far from where it went down.
const panDistance = 3;

type Session = {
  pointerId: number;
  startX: number;
  startY: number;
  element: HTMLElement;
  panStarted: boolean;
  lastOffset: { x: number; y: number };
  stop: () => void;
};

/**
 * Pan and tap on one element, on Pointer Events. Spread the result on the element: `<Box {...usePanGesture(handlers)} />`.
 * The listeners for move and end sit on the window from the pointer going down until it goes up or is cancelled,
 * so a finger that leaves the element is still followed. The latest handlers are always the ones called.
 */
export function usePanGesture(handlers: PanGestureHandlers): {
  onPointerDown?: (event: React.PointerEvent<HTMLElement>) => void;
} {
  const handlersRef = useRef(handlers);
  // after each render, before any pointer event can come
  useLayoutEffect(() => {
    handlersRef.current = handlers;
  });
  const sessionRef = useRef<Session | null>(null);

  // The drawer is keyed by route: the listeners must go with the element.
  useEffect(() => () => sessionRef.current?.stop(), []);

  const { onPanStart, onPan, onPanEnd, onTap } = handlers;
  if (!onPanStart && !onPan && !onPanEnd && !onTap) return {};

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // a second finger does not start a gesture; a new first touch ends a session whose end event got lost (for
    // example after a long press opened the context menu), so the drawer never stops responding
    if (sessionRef.current) {
      if (!event.isPrimary) return;
      sessionRef.current.stop();
    }

    const current = handlersRef.current;
    const panArmed = Boolean(
      current.onPanStart || current.onPan || current.onPanEnd
    );
    const tapArmed = Boolean(current.onTap);
    if (!panArmed && !tapArmed) return;

    const pointerId = event.pointerId;
    const startX = event.pageX;
    const startY = event.pageY;
    const element = event.currentTarget;
    const infoOf = (e: PointerEvent): PanInfo => ({
      offset: { x: e.pageX - startX, y: e.pageY - startY },
    });

    const session: Session = {
      pointerId,
      startX,
      startY,
      element,
      panStarted: false,
      lastOffset: { x: 0, y: 0 },
      stop: () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        if (sessionRef.current === session) sessionRef.current = null;
      },
    };

    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const info = infoOf(e);
      session.lastOffset = info.offset;
      if (!session.panStarted) {
        if (Math.hypot(info.offset.x, info.offset.y) < panDistance) return;
        session.panStarted = true;
        handlersRef.current.onPanStart?.(e, info);
      }
      handlersRef.current.onPan?.(e, info);
    };

    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      session.stop();
      if (session.panStarted) handlersRef.current.onPanEnd?.(e, infoOf(e));
      if (tapArmed && e.target instanceof Node && element.contains(e.target)) {
        handlersRef.current.onTap?.(e);
      }
    };

    const cancel = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      session.stop();
      // The coordinates of a cancelled pointer are not reliable, so the last move stands for the end.
      if (session.panStarted)
        handlersRef.current.onPanEnd?.(e, { offset: session.lastOffset });
    };

    sessionRef.current = session;
    window.addEventListener("pointermove", move, { passive: true });
    // not passive when a tap is armed: the tap handler may call preventDefault()
    window.addEventListener("pointerup", up, { passive: !tapArmed });
    window.addEventListener("pointercancel", cancel, { passive: true });
  };

  return { onPointerDown };
}
