import type { ReactNode } from "react";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import type { NextRouter } from "next/router";
import {
  MainContentContextProvider,
  MenuButtonContextProvider,
  QuickSearchContextProvider,
  ScrollStateContextProvider,
  useMenuButtonContext,
  useQuickSearchContext,
} from "~/provider";
import { createTestRouter, type Locale } from "../support/renderApp";
import { must } from "../support/must";

type Handler = (...args: unknown[]) => void;

/** A stand-in router whose `events` really work, with `push` and `back` as spies. */
export function createEventRouter(
  locale: Locale,
  overrides: Partial<NextRouter> = {}
) {
  const handlers = new Map<string, Set<Handler>>();
  const on = vi.fn((name: string, fn: Handler) => {
    if (!handlers.has(name)) handlers.set(name, new Set());
    must(handlers.get(name)).add(fn);
  });
  const off = vi.fn((name: string, fn: Handler) => {
    handlers.get(name)?.delete(fn);
  });
  const emit = (name: string, ...args: unknown[]) =>
    act(() => {
      handlers.get(name)?.forEach((fn) => {
        fn(...args);
      });
    });
  const push = vi.fn(async () => true);
  const back = vi.fn();
  const router = createTestRouter(locale, {
    push,
    back,
    events: {
      on,
      off,
      emit: () => undefined,
    } as unknown as NextRouter["events"],
    ...overrides,
  });
  return {
    router,
    push,
    back,
    on,
    off,
    emit,
    listeners: (name: string) => handlers.get(name)?.size ?? 0,
  };
}

/** The providers that `LayoutFull` puts around the shell components. */
export function ShellProviders({ children }: { children: ReactNode }) {
  return (
    <ScrollStateContextProvider>
      <MainContentContextProvider>
        <QuickSearchContextProvider>
          <MenuButtonContextProvider>{children}</MenuButtonContextProvider>
        </QuickSearchContextProvider>
      </MainContentContextProvider>
    </ScrollStateContextProvider>
  );
}

/** Shows the open state of the menu and the quick search as text. */
export function StateProbe() {
  const { isMenuOpen } = useMenuButtonContext();
  const { isQuickSearchOpen } = useQuickSearchContext();
  return (
    <output>
      {`menu:${isMenuOpen ? "open" : "closed"} search:${isQuickSearchOpen ? "open" : "closed"}`}
    </output>
  );
}
