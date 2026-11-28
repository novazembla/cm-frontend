import { describe, expect, it } from "vitest";

// test/setup.ts adds the browser APIs Ark UI needs and jsdom lacks.
describe("jsdom setup: stubs for Ark UI", () => {
  it("provides ResizeObserver and IntersectionObserver that can be constructed and used", () => {
    for (const Observer of [
      window.ResizeObserver,
      window.IntersectionObserver,
    ]) {
      const observer = new (
        Observer as unknown as new (
          callback: () => void
        ) => {
          observe: (el: Element) => void;
          unobserve: (el: Element) => void;
          disconnect: () => void;
        }
      )(() => undefined);
      const el = document.createElement("div");
      expect(() => {
        observer.observe(el);
        observer.unobserve(el);
        observer.disconnect();
      }).not.toThrow();
    }
  });

  it("provides scrollIntoView and scrollTo on elements", () => {
    const el = document.createElement("div");
    expect(() => {
      el.scrollIntoView();
      el.scrollTo({ top: 0 });
    }).not.toThrow();
  });

  it("provides window.scrollTo", () => {
    expect(typeof window.scrollTo).toBe("function");
  });

  it("provides CSS.escape, which escapes what a selector cannot hold", () => {
    expect(CSS.escape("date-picker::r1:")).toBe("date-picker\\:\\:r1\\:");
    expect(document.querySelector(`#${CSS.escape(":r1:")}`)).toBeNull();
  });
});
