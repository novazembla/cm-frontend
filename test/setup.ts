import { afterEach, beforeEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { matchMedia, resetViewport } from "./support/viewport";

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
