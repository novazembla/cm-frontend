import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { createTestRouter, renderApp, type Locale } from "../support/renderApp";
import { installBrowserStubs, mutationSpy, type as typeInto } from "./helpers";

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

import { FormNavigationBlock } from "~/components/forms/FormNavigationBlock";
import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";
import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";
import { must } from "../support/must";

/** A router whose events can be emitted by the test. */
const routerWithEvents = (locale: Locale) => {
  const handlers = new Map<string, Set<(...a: unknown[]) => void>>();
  const emit = vi.fn((name: string, ...args: unknown[]) => {
    handlers.get(name)?.forEach((h) => {
      h(...args);
    });
  });
  const router = createTestRouter(locale, {
    events: {
      on: (name: string, h: (...a: unknown[]) => void) => {
        if (!handlers.has(name)) handlers.set(name, new Set());
        must(handlers.get(name)).add(h);
      },
      off: (name: string, h: (...a: unknown[]) => void) => {
        handlers.get(name)?.delete(h);
      },
      emit,
    },
  });
  return { router, handlers, emit };
};

const MESSAGE = {
  en: "It looks like you've unsaved changes. Leave without saving?",
  de: "Offenbar haben Sie Änderungen nicht gespeichert. Verlassen ohne zu speichern?",
};

const closeTab = () => {
  const ev = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(ev);
  return ev;
};

beforeEach(() => {
  installBrowserStubs();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(["de", "en"] as const)("FormNavigationBlock (%s)", (locale) => {
  const Block = ({ block }: { block: boolean }) => (
    <FormNavigationBlock shouldBlock={block} />
  );

  it("lets the tab close and the route change when nothing is unsaved", async () => {
    const { router, handlers } = routerWithEvents(locale);
    const confirm = vi.spyOn(window, "confirm");
    await renderApp({
      Component: () => <Block block={false} />,
      locale,
      router,
    });

    expect(closeTab().defaultPrevented).toBe(false);
    expect(() =>
      must(handlers.get("routeChangeStart")).forEach((h) => {
        h();
      })
    ).not.toThrow();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("asks before the tab closes when something is unsaved", async () => {
    const { router } = routerWithEvents(locale);
    await renderApp({
      Component: () => <Block block={true} />,
      locale,
      router,
    });

    expect(closeTab().defaultPrevented).toBe(true);
  });

  it("asks in the page language and lets the route change when the visitor confirms", async () => {
    const { router, handlers, emit } = routerWithEvents(locale);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    await renderApp({
      Component: () => <Block block={true} />,
      locale,
      router,
    });

    expect(() =>
      must(handlers.get("routeChangeStart")).forEach((h) => {
        h();
      })
    ).not.toThrow();
    expect(confirm).toHaveBeenCalledWith(MESSAGE[locale]);
    expect(emit).not.toHaveBeenCalled();
  });

  it("aborts the route change and reports it when the visitor declines", async () => {
    const { router, handlers, emit } = routerWithEvents(locale);
    vi.spyOn(window, "confirm").mockReturnValue(false);
    await renderApp({
      Component: () => <Block block={true} />,
      locale,
      router,
    });

    let thrown: unknown;
    try {
      must(handlers.get("routeChangeStart")).forEach((h) => {
        h();
      });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBe("routeChange aborted.");
    expect(emit).toHaveBeenCalledWith("routeChangeError");
  });

  it("removes its listeners when it unmounts", async () => {
    const { router, handlers } = routerWithEvents(locale);
    const view = await renderApp({
      Component: () => <Block block={true} />,
      locale,
      router,
    });
    expect(must(handlers.get("routeChangeStart")).size).toBe(1);

    view.unmount();
    expect(must(handlers.get("routeChangeStart")).size).toBe(0);
    expect(closeTab().defaultPrevented).toBe(false);
  });
});

describe("FormNavigationBlock inside the forms", () => {
  it("blocks leaving the location form only after the visitor changed something", async () => {
    const { router } = routerWithEvents("en");
    await renderApp({
      Component: () => <ModuleComponentSuggestLocation />,
      locale: "en",
      router,
    });
    expect(closeTab().defaultPrevented).toBe(false);

    typeInto(/^Street/, "Weg");
    await screen.findByDisplayValue("Weg");
    await vi.waitFor(() => expect(closeTab().defaultPrevented).toBe(true));
  });

  it("blocks leaving the event form only after the visitor changed something", async () => {
    const { router } = routerWithEvents("de");
    await renderApp({
      Component: () => <ModuleComponentSuggestEvent />,
      locale: "de",
      router,
    });
    expect(closeTab().defaultPrevented).toBe(false);

    fireEvent.change(must(document.querySelector('input[name="title"]')), {
      target: { value: "Fest" },
    });
    await vi.waitFor(() => expect(closeTab().defaultPrevented).toBe(true));
  });

  it("stops blocking once the suggestion was sent", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: { id: "1" } } });
    const { router } = routerWithEvents("en");
    await renderApp({
      Component: () => <ModuleComponentSuggestLocation />,
      locale: "en",
      router,
    });
    fireEvent.change(must(document.querySelector('input[name="title"]')), {
      target: { value: "Ort" },
    });
    typeInto(/^Description in English/, "Text");
    typeInto(/^Street/, "Weg");
    typeInto(/^House number/, "1");
    typeInto(/^Post code/, "10365");
    typeInto(/^Your name/, "Ada");
    typeInto(/^Your email address/, "a@example.com");
    fireEvent.click(screen.getByLabelText(/I accept the terms/));
    fireEvent.click(screen.getByRole("button", { name: "Submit suggestion" }));

    await screen.findByText(
      "Thank you! Your suggestion has been successfully submitted"
    );
    // The block lets go in its effect cleanup, which React runs after the success text is drawn.
    await waitFor(() => expect(closeTab().defaultPrevented).toBe(false));
  });
});
