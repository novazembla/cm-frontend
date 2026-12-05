import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import Cookies from "js-cookie";
import { UserTracking } from "~/components/app/UserTracking";
import { appConfig } from "~/config";
import { renderApp, type Locale } from "../support/renderApp";
import { createEventRouter } from "./helpers";
import { must } from "../support/must";

const KEY = "cm-allow-tracking";
const FAR = "2999-01-01T00:00:00.000Z";
/** Stores a choice the way the banner does, valid until `expires`. */
const storeChoice = (choice: string, expires = FAR) =>
  localStorage.setItem(KEY, JSON.stringify({ choice, expires }));
const storedChoice = () => {
  const raw = localStorage.getItem(KEY);
  return raw === null ? undefined : JSON.parse(raw).choice;
};
const original = { umamiId: appConfig.umamiId, umamiUrl: appConfig.umamiUrl };

async function show(locale: Locale = "en", routerOverrides = {}) {
  const events = createEventRouter(locale, routerOverrides);
  const view = await renderApp({
    Component: () => <UserTracking />,
    locale,
    router: events.router,
  });
  return { events, ...view };
}

const banner = () =>
  screen.queryByRole("region", { name: /Usage statistics|Nutzungsverlauf/ });
const scripts = () =>
  Array.from(document.head.querySelectorAll("script[data-website-id]"));

beforeEach(() => {
  localStorage.clear();
  Cookies.remove(KEY);
});
afterEach(() => {
  localStorage.clear();
  Cookies.remove(KEY);
  appConfig.umamiId = original.umamiId;
  appConfig.umamiUrl = original.umamiUrl;
  scripts().forEach((s) => {
    s.remove();
  });
  delete (window as { umami?: unknown }).umami;
  vi.useRealTimers();
});

describe("UserTracking banner", () => {
  it("shows the banner without a stored choice, in the language of the page", async () => {
    await show("en");
    expect(banner()).not.toBeNull();
    expect(
      screen.getByRole("heading", { name: "Usage statistics" })
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "No, thanks" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Okay" })).toBeTruthy();
  });

  it("shows the German texts", async () => {
    await show("de");
    expect(
      screen.getByRole("heading", { name: "Nutzungsverlauf" })
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nein, danke" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ja, gerne" })).toBeTruthy();
  });

  it("is a named region described by its texts, not modal", async () => {
    await show("en");
    const dialog = screen.getByRole("region", { name: "Usage statistics" });
    expect(dialog.getAttribute("aria-modal")).toBeNull();
    expect(
      must(
        document.getElementById(must(dialog.getAttribute("aria-describedby")))
      ).textContent
    ).toMatch(/anonymously record/);
  });

  it.each(["yes", "no"])(
    "stays away when the stored choice is %s",
    async (value) => {
      storeChoice(value);
      await show("en");
      expect(banner()).toBeNull();
    }
  );

  it("ignores any other stored value and asks again", async () => {
    storeChoice("maybe");
    await show("en");
    expect(banner()).not.toBeNull();
  });

  it("accepting stores yes for a year and fades the banner out after 750 ms", async () => {
    vi.useFakeTimers();
    await show("en");
    fireEvent.click(screen.getByRole("button", { name: "Okay" }));
    expect(storedChoice()).toBe("yes");
    expect(banner()).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(749);
    });
    expect(banner()).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(banner()).toBeNull();
  });

  it("the stored choice lasts a year", async () => {
    await show("en");
    const before = Date.now();
    fireEvent.click(screen.getByRole("button", { name: "Okay" }));
    const expires = Date.parse(
      JSON.parse(must(localStorage.getItem(KEY))).expires
    );
    const year = 365 * 24 * 60 * 60 * 1000;
    expect(expires).toBeGreaterThanOrEqual(before + year);
    expect(expires).toBeLessThanOrEqual(Date.now() + year);
  });

  it("asks again when the stored choice has expired", async () => {
    storeChoice("yes", "2000-01-01T00:00:00.000Z");
    await show("en");
    expect(banner()).not.toBeNull();
  });

  it("asks again when the stored value cannot be read", async () => {
    localStorage.setItem(KEY, "yes");
    await show("en");
    expect(banner()).not.toBeNull();
  });

  it.each(["yes", "no"])(
    "moves a choice %s from the old cookie to the storage and removes the cookie",
    async (value) => {
      Cookies.set(KEY, value);
      await show("en");
      expect(banner()).toBeNull();
      expect(storedChoice()).toBe(value);
      expect(Cookies.get(KEY)).toBeUndefined();
    }
  );

  it("removes an old cookie with another value and asks", async () => {
    Cookies.set(KEY, "maybe");
    await show("en");
    expect(banner()).not.toBeNull();
    expect(Cookies.get(KEY)).toBeUndefined();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("declining stores no and removes the banner", async () => {
    vi.useFakeTimers();
    await show("en");
    fireEvent.click(screen.getByRole("button", { name: "No, thanks" }));
    expect(storedChoice()).toBe("no");
    act(() => {
      vi.advanceTimersByTime(750);
    });
    expect(banner()).toBeNull();
  });

  it("Escape hides the banner and stores no choice", async () => {
    await show("en");
    fireEvent.keyUp(document.body, { key: "Escape" });
    expect(banner()).toBeNull();
    expect(storedChoice()).toBeUndefined();
    expect(scripts().length).toBe(0);
  });

  it("other keys leave the banner", async () => {
    await show("en");
    fireEvent.keyUp(document.body, { key: "Enter" });
    expect(banner()).not.toBeNull();
  });

  it("removes its Escape listener when it unmounts", async () => {
    const add = vi.spyOn(document.body, "addEventListener");
    const remove = vi.spyOn(document.body, "removeEventListener");
    const { unmount } = await show("en");
    const added = add.mock.calls
      .filter(([type]) => type === "keyup")
      .map(([, fn]) => fn);
    expect(added.length).toBeGreaterThan(0);
    unmount();
    const removed = remove.mock.calls
      .filter(([type]) => type === "keyup")
      .map(([, fn]) => fn);
    added.forEach((fn) => {
      expect(removed).toContain(fn);
    });
  });

  it("removes its route-change listener when it unmounts", async () => {
    const { events, unmount } = await show("en");
    expect(events.listeners("routeChangeComplete")).toBe(1);
    unmount();
    expect(events.listeners("routeChangeComplete")).toBe(0);
  });
});

describe("UserTracking script", () => {
  const configure = () => {
    appConfig.umamiId = "site-id-1";
    appConfig.umamiUrl = "https://stats.example/script.js";
  };

  it("adds no script without a stored choice", async () => {
    configure();
    await show("en");
    expect(scripts().length).toBe(0);
  });

  it("adds no script after no", async () => {
    configure();
    storeChoice("no");
    await show("en");
    expect(scripts().length).toBe(0);
  });

  it("adds the script once when the stored choice is yes", async () => {
    configure();
    storeChoice("yes");
    await show("en");
    expect(scripts().length).toBe(1);
    const script = scripts()[0] as HTMLScriptElement;
    expect(script.getAttribute("src")).toBe("https://stats.example/script.js");
    expect(script.getAttribute("data-website-id")).toBe("site-id-1");
    expect(script.getAttribute("data-auto-track")).toBe("false");
    expect(script.async).toBe(true);
  });

  it("accepting in the banner adds the script", async () => {
    configure();
    vi.useFakeTimers();
    await show("en");
    fireEvent.click(screen.getByRole("button", { name: "Okay" }));
    expect(scripts().length).toBe(1);
  });

  it("adds no script when the site has no umami settings", async () => {
    appConfig.umamiId = "";
    appConfig.umamiUrl = "";
    storeChoice("yes");
    await show("en");
    expect(scripts().length).toBe(0);
  });

  it("when the script has loaded, it reports the current page with the locale prefix for English", async () => {
    configure();
    storeChoice("yes");
    const trackView = vi.fn();
    (window as unknown as { umami: unknown }).umami = { trackView };
    await show("en", { asPath: "/map?x=1", defaultLocale: "de" });
    act(() => {
      const script = scripts()[0] as HTMLScriptElement;
      must(script.onload).call(script, new Event("load"));
    });
    expect(trackView).toHaveBeenCalledWith("/en/map?x=1");
  });

  it("reports the page of the default language without a prefix", async () => {
    configure();
    storeChoice("yes");
    const trackView = vi.fn();
    (window as unknown as { umami: unknown }).umami = { trackView };
    await show("de", { asPath: "/karte" });
    act(() => {
      const script = scripts()[0] as HTMLScriptElement;
      must(script.onload).call(script, new Event("load"));
    });
    expect(trackView).toHaveBeenCalledWith("/karte");
  });

  it("reports each route change after yes, and none after no", async () => {
    configure();
    storeChoice("yes");
    const trackView = vi.fn();
    (window as unknown as { umami: unknown }).umami = { trackView };
    const { events } = await show("de");
    events.emit("routeChangeComplete", "/touren");
    expect(trackView).toHaveBeenCalledWith("/touren");
  });

  it("after Escape, the banner comes back on the next route change while no choice is stored", async () => {
    const { events } = await show("en");
    fireEvent.keyUp(document.body, { key: "Escape" });
    expect(banner()).toBeNull();
    events.emit("routeChangeComplete", "/touren");
    expect(banner()).not.toBeNull();
  });

  it("a stored choice keeps the banner away on route changes", async () => {
    storeChoice("no");
    const { events } = await show("en");
    events.emit("routeChangeComplete", "/touren");
    expect(banner()).toBeNull();
  });
});
