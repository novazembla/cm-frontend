import { afterEach, beforeEach, vi } from "vitest";
import { cleanup, configure } from "@testing-library/react";
import { matchMedia, resetViewport } from "./support/viewport";

// `waitFor` and `findBy…` give up after one second by default, which a loaded machine can exceed for a large page.
// A longer limit changes no result: a condition that never comes true still fails, only later.
configure({ asyncUtilTimeout: 5000 });

// jsdom has no matchMedia; the app's breakpoint hooks and layout code call it.
// The band helper answers it from the window size; every test starts in the
// default band (mobile) and calls setViewport(...) to change it.
// (the guard keeps node-environment test files working)
if (typeof window !== "undefined") {
  Object.defineProperty(window, "matchMedia", {
    value: matchMedia,
    writable: true,
    configurable: true,
  });

  beforeEach(resetViewport);

  // jsdom lacks the browser APIs Ark UI components use (observers, scrolling). Each stub is added
  // only where the API is missing, so it never shadows a real implementation, and it is a plain
  // writable property: a test file that assigns its own mock (`window.scrollTo = vi.fn()`) wins.
  // They are not set through vi.stubGlobal, so the cleanup below leaves them alone.
  const noop = () => undefined;
  const define = (target: object, name: string, value: unknown) => {
    if (typeof (target as Record<string, unknown>)[name] === "function") return;
    Object.defineProperty(target, name, {
      value,
      writable: true,
      configurable: true,
    });
  };
  class ObserverStub {
    observe = noop;
    unobserve = noop;
    disconnect = noop;
    takeRecords = () => [];
  }
  define(window, "ResizeObserver", ObserverStub);
  define(window, "IntersectionObserver", ObserverStub);
  define(window, "scrollTo", noop);
  define(Element.prototype, "scrollIntoView", noop);
  define(Element.prototype, "scrollTo", noop);
  // the date picker's dismiss layer builds selectors from element ids; jsdom has no CSS.escape. This one escapes what a
  // selector cannot hold as it is (the ids in use are letters, digits, colons and dashes).
  if (
    typeof (globalThis as { CSS?: { escape?: unknown } }).CSS?.escape !==
    "function"
  ) {
    const escapeSelector = (value: unknown) =>
      String(value).replace(/[^\w-]/g, (char) => `\\${char}`);
    const css = (globalThis as { CSS?: object }).CSS ?? {};
    Object.defineProperty(css, "escape", {
      value: escapeSelector,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(globalThis, "CSS", {
      value: css,
      writable: true,
      configurable: true,
    });
  }
}

// No network in tests: a request the app makes fails the test loudly instead of
// reaching a server. A test that needs data stubs fetch (or Apollo) itself.
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn((input: unknown) => {
      throw new Error(`network request in a test: ${String(input)}`);
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
