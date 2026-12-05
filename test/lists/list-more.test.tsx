import { ChakraProvider } from "@chakra-ui/react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ListMore } from "~/components/ui/ListMore";
import { system } from "~/theme";

// The words come from the translation files in the tests of the lists; here the German defaults are enough.
vi.mock("~/hooks/useAppTranslations", () => ({
  useAppTranslations: () => ({
    t: (_key: string, fallback: string, values?: Record<string, unknown>) =>
      fallback.replace(/\{\{(\w+)\}\}/g, (_m, name) => String(values?.[name])),
  }),
}));

const observers: unknown[] = [];

const show = (props: Partial<Parameters<typeof ListMore>[0]> = {}) => {
  const onLoadMore = vi.fn(() => Promise.resolve());
  render(
    <ChakraProvider value={system}>
      <ListMore
        count={50}
        totalCount={120}
        loading={false}
        loadingMore={false}
        error={false}
        holding={false}
        queryKey="q"
        label="Load more"
        showSpinner={false}
        onLoadMore={onLoadMore}
        {...props}
      />
    </ChakraProvider>
  );
  return onLoadMore;
};
const wrapperOfButton = () =>
  screen.getByRole("button", { name: "Load more" }).parentElement as Element;

beforeEach(() => {
  observers.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

describe("the button without IntersectionObserver", () => {
  beforeEach(() => vi.stubGlobal("IntersectionObserver", undefined));

  it("is shown, makes no observer, and loads the next page when it is pressed", () => {
    const onLoadMore = show();
    expect(getComputedStyle(wrapperOfButton()).position).not.toBe("absolute");
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});

describe("the button with IntersectionObserver", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor() {
          observers.push(this);
        }
        observe() {
          // the test does not move the marker
        }
        disconnect() {
          // nothing is kept
        }
      }
    );
  });

  it("is hidden from the screen and still there for assistive technology", () => {
    show();
    expect(observers).toHaveLength(1);
    expect(getComputedStyle(wrapperOfButton()).position).toBe("absolute");
    expect(screen.getByRole("button", { name: "Load more" })).toBeTruthy();
  });

  it("is shown from the limit on, with no observer", () => {
    show({ count: 500, totalCount: 700 });
    expect(observers).toHaveLength(0);
    expect(getComputedStyle(wrapperOfButton()).position).not.toBe("absolute");
  });

  it("stays while its page loads, and a press then sends nothing", () => {
    const onLoadMore = show({ loading: true, loadingMore: true });
    const button = screen.getByRole("button", { name: "Load more" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(button);
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("is not there during the first load, a restore, an error or when everything is loaded", () => {
    for (const props of [
      { loading: true },
      { holding: true },
      { error: true },
      { count: 120 },
    ]) {
      const { unmount } = render(
        <ChakraProvider value={system}>
          <ListMore
            count={50}
            totalCount={120}
            loading={false}
            loadingMore={false}
            error={false}
            holding={false}
            queryKey="q"
            label="Load more"
            showSpinner={false}
            onLoadMore={() => undefined}
            {...props}
          />
        </ChakraProvider>
      );
      expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
      unmount();
    }
  });
});

describe("the message of pages added", () => {
  const list = (props: Partial<Parameters<typeof ListMore>[0]>) => (
    <ChakraProvider value={system}>
      <ListMore
        count={50}
        totalCount={120}
        loading={false}
        loadingMore={false}
        error={false}
        holding={false}
        queryKey="q"
        label="Load more"
        showSpinner={false}
        onLoadMore={() => undefined}
        {...props}
      />
    </ChakraProvider>
  );

  it("says nothing for the first page of another filter, and counts from it afterwards", () => {
    const { rerender } = render(list({}));
    expect(screen.getByRole("status").textContent).toBe("");
    rerender(list({ count: 100 }));
    expect(screen.getByRole("status").textContent).toBe("100 of 120 shown");

    // another filter: its answer is on the way, then its first page of 80 stands
    rerender(list({ count: 100, queryKey: "other", loading: true }));
    rerender(list({ count: 80, totalCount: 300, queryKey: "other" }));
    expect(screen.getByRole("status").textContent).toBe("");
    rerender(list({ count: 130, totalCount: 300, queryKey: "other" }));
    expect(screen.getByRole("status").textContent).toBe("130 of 300 shown");
  });
});

describe("a load by itself that failed", () => {
  const callbacks: ((entries: { isIntersecting: boolean }[]) => void)[] = [];
  beforeEach(() => {
    callbacks.length = 0;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          callback: (entries: { isIntersecting: boolean }[]) => void
        ) {
          callbacks.push(callback);
        }
        observe() {
          // the test reports the marker itself
        }
        disconnect() {
          // nothing is kept
        }
      }
    );
  });
  const list = (
    queryKey: string,
    onLoadMore: () => Promise<unknown>,
    count = 50
  ) => (
    <ChakraProvider value={system}>
      <ListMore
        count={count}
        totalCount={120}
        loading={false}
        loadingMore={false}
        error={false}
        holding={false}
        queryKey={queryKey}
        label="Load more"
        showSpinner={false}
        onLoadMore={onLoadMore}
      />
    </ChakraProvider>
  );

  it("holds for the filter it failed under, and a new filter loads by itself again", async () => {
    const onLoadMore = vi.fn(() => Promise.reject(new Error("failed")));
    const { rerender } = render(list("a", onLoadMore));
    await act(async () => callbacks.at(-1)?.([{ isIntersecting: true }]));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    // the same list reports the marker near again: nothing is sent, and the button is drawn
    await act(async () => callbacks.at(-1)?.([{ isIntersecting: true }]));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    expect(getComputedStyle(wrapperOfButton()).position).not.toBe("absolute");

    // another filter with the very same counts
    rerender(list("b", onLoadMore));
    await act(async () => callbacks.at(-1)?.([{ isIntersecting: true }]));
    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });

  it("a list that has grown before the request settles is not silenced for the observer made for it", async () => {
    let settle: () => void = () => undefined;
    const pending = new Promise<void>((resolve) => {
      settle = resolve;
    });
    const onLoadMore = vi
      .fn<() => Promise<unknown>>()
      .mockReturnValueOnce(pending)
      .mockResolvedValue(undefined);
    const { rerender } = render(list("a", onLoadMore));
    await act(async () => callbacks.at(-1)?.([{ isIntersecting: true }]));
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // the answer is drawn (100 items) before the promise of the request settles; the observer made for it ...
    rerender(list("a", onLoadMore, 100));
    // ... reports the marker near right after the promise has settled, before the list renders again
    void pending.then(() => callbacks.at(-1)?.([{ isIntersecting: true }]));
    await act(async () => settle());
    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });
});
