import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { MultiLangHtml } from "~/components/ui/MultiLangHtml";
import { renderApp, type Locale } from "../support/renderApp";
import { createEventRouter } from "./helpers";

type Props = Parameters<typeof MultiLangHtml>[0];

async function show(props: Props, locale: Locale = "de") {
  const events = createEventRouter(locale);
  const view = await renderApp({
    Component: () => (
      <div data-wrapper>
        <MultiLangHtml {...props} />
      </div>
    ),
    locale,
    router: events.router,
  });
  const wrapper = view.container.querySelector("[data-wrapper]") as HTMLElement;
  return { ...events, wrapper };
}

const open = () => vi.spyOn(window, "open").mockReturnValue({ focus: () => {} } as unknown as Window);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("MultiLangHtml content", () => {
  it("renders nothing without a value", async () => {
    const { wrapper } = await show({ json: undefined });
    expect(wrapper.innerHTML).toBe("");
  });

  it("renders a string as HTML", async () => {
    await show({ json: "<p>Hello <strong>world</strong></p>" });
    expect(screen.getByText("world").tagName).toBe("STRONG");
  });

  it("takes the text of the page language", async () => {
    await show({ json: { de: "<p>Hallo</p>", en: "<p>Hello</p>" } }, "en");
    expect(screen.getByText("Hello")).toBeTruthy();
    expect(screen.queryByText("Hallo")).toBeNull();
  });

  it("falls back to the default language when the translation is empty", async () => {
    await show({ json: { de: "<p>Hallo</p>", en: "<p></p>" } }, "en");
    expect(screen.getByText("Hallo")).toBeTruthy();
  });

  it("can put the missing-translation notice in front of the fallback", async () => {
    await show({ json: { de: "<p>Hallo</p>", en: "" }, addMissingTranslationInfo: true }, "en");
    expect(screen.getByText(/working on the English translation/)).toBeTruthy();
    expect(screen.getByText("Hallo")).toBeTruthy();
  });

  it("renders nothing when both languages are empty", async () => {
    const { wrapper } = await show({ json: { de: "", en: "" } }, "en");
    expect(wrapper.querySelector("p")).toBeNull();
  });

  it("replaces the given keys", async () => {
    await show({ json: "<p>Dear {{name}}, hi {{name}}</p>", replace: [{ key: "{{name}}", value: "Ana" }] });
    expect(screen.getByText("Dear Ana, hi Ana")).toBeTruthy();
  });
});

describe("MultiLangHtml links", () => {
  it("an internal link goes through the router in the page language and the browser does not follow it", async () => {
    const { push } = await show({ json: '<a href="/ort/museum">Museum</a>' }, "en");
    const notPrevented = fireEvent.click(screen.getByText("Museum"));
    expect(notPrevented).toBe(false);
    expect(push).toHaveBeenCalledWith("/ort/museum", undefined, { locale: "en" });
  });

  it("a click on an element inside the link counts as a click on the link", async () => {
    const { push } = await show({ json: '<a href="/ort/museum"><strong>Museum</strong></a>' });
    fireEvent.click(screen.getByText("Museum"));
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("an external link opens in a new tab and the browser does not follow it", async () => {
    const spy = open();
    const { push } = await show({ json: '<a href="https://other.example/x">Other</a>' });
    const notPrevented = fireEvent.click(screen.getByText("Other"));
    expect(notPrevented).toBe(false);
    expect(spy).toHaveBeenCalledWith("https://other.example/x", "_blank");
    expect(push).not.toHaveBeenCalled();
  });

  it("an external link that already opens in a new tab is left to the browser", async () => {
    const spy = open();
    await show({ json: '<a href="https://other.example/x" target="_blank">Other</a>' });
    const notPrevented = fireEvent.click(screen.getByText("Other"));
    expect(notPrevented).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });

  it("a click outside a link does nothing", async () => {
    const spy = open();
    const { push } = await show({ json: "<p>Plain</p>" });
    fireEvent.click(screen.getByText("Plain"));
    expect(push).not.toHaveBeenCalled();
    expect(spy).not.toHaveBeenCalled();
  });

  it("[BUG] FE-406 mailto and tel links are left to the browser, not opened as a new tab", async () => {
    const spy = open();
    await show({ json: '<a href="mailto:info@culturemap.test">Mail</a> <a href="tel:+4930123456">Call</a>' });
    const mail = fireEvent.click(screen.getByText("Mail"));
    const tel = fireEvent.click(screen.getByText("Call"));
    expect(spy).not.toHaveBeenCalled();
    expect([mail, tel]).toEqual([true, true]);
  });

  it("[BUG] FE-407 an internal link keeps its query and its hash", async () => {
    const { push } = await show({ json: '<a href="/ort/museum?tab=2#opening">Museum</a>' });
    fireEvent.click(screen.getByText("Museum"));
    expect(push).toHaveBeenCalledTimes(1);
    expect((push.mock.calls[0] as unknown[])[0]).toBe("/ort/museum?tab=2#opening");
  });

  it("[BUG] FE-408 typing a letter on a focused link does not follow it", async () => {
    const { push } = await show({ json: '<a href="/ort/museum">Museum</a>' });
    fireEvent.keyPress(screen.getByText("Museum"), { key: "a", charCode: 97 });
    expect(push).not.toHaveBeenCalled();
  });
});
