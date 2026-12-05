import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { ShareIcons } from "~/components/ui/ShareIcons";
import { renderApp, type Locale } from "../support/renderApp";

const input = vi.hoisted(() => ({ primary: "mouse" as "mouse" | "touch" }));
vi.mock("detect-it", () => ({
  get primaryInput() {
    return input.primary;
  },
}));

const execCommand = vi.fn(() => true);

beforeEach(() => {
  input.primary = "mouse";
  execCommand.mockClear();
  Object.defineProperty(document, "execCommand", {
    value: execCommand,
    configurable: true,
    writable: true,
  });
});
afterEach(() => {
  delete (document as { execCommand?: unknown }).execCommand;
});

async function show(title: string, url: string, locale: Locale = "en") {
  await renderApp({
    Component: () => <ShareIcons title={title} url={url} />,
    locale,
  });
}

const links = () => screen.getAllByRole("link");
// the copy control is a button: it copies and goes nowhere
const copyButton = (name: RegExp) => screen.getByRole("button", { name });

describe("ShareIcons", () => {
  it("with a mouse: Facebook, Bluesky and copy only", async () => {
    await show("Museum", "https://culturemap.test/ort/museum");
    expect(links().map((a) => a.getAttribute("title"))).toEqual([
      "Share on Facebook",
      "Share on Bluesky",
    ]);
    expect(copyButton(/Copy url to clipboard/).getAttribute("title")).toBe(
      "Copy url to clipboard"
    );
  });

  it("with touch as the primary input: Whatsapp and Messenger as well", async () => {
    input.primary = "touch";
    await show("Museum", "https://culturemap.test/ort/museum");
    expect(links().map((a) => a.getAttribute("title"))).toEqual([
      "Share on Facebook",
      "Share on Bluesky",
      "Share with Whatsapp",
      "Share with facebook messenger",
    ]);
    expect(copyButton(/Copy url to clipboard/).getAttribute("title")).toBe(
      "Copy url to clipboard"
    );
    expect(screen.getByTitle("Share with Whatsapp").getAttribute("href")).toBe(
      "whatsapp://send?text=https%3A%2F%2Fculturemap.test%2Fort%2Fmuseum"
    );
    expect(
      screen.getByTitle("Share with facebook messenger").getAttribute("href")
    ).toBe(
      "fb-messenger://share?link=https%3A%2F%2Fculturemap.test%2Fort%2Fmuseum"
    );
  });

  it("any other primary input counts as no touch", async () => {
    input.primary = "hybrid" as never;
    await show("Museum", "https://culturemap.test/");
    expect(screen.queryByTitle("Share with Whatsapp")).toBeNull();
  });

  it("the texts follow the language", async () => {
    await show("Museum", "https://culturemap.test/", "de");
    expect(links().map((a) => a.getAttribute("title"))).toEqual([
      "Auf Facebook teilen",
      "Auf Bluesky teilen",
    ]);
    expect(
      copyButton(/In die Zwischenablage kopieren/).getAttribute("title")
    ).toBe("In die Zwischenablage kopieren");
  });

  it("encodes the url and decodes HTML entities of the title for Facebook", async () => {
    await show(
      "Tom &amp; Jerry: Café",
      "https://culturemap.test/ort/a b?x=1&y=2"
    );
    expect(screen.getByTitle("Share on Facebook").getAttribute("href")).toBe(
      "http://www.facebook.com/sharer.php?u=https%3A%2F%2Fculturemap.test%2Fort%2Fa%20b%3Fx%3D1%26y%3D2&t=Tom%20%26%20Jerry%3A%20Caf%C3%A9"
    );
  });

  it("Bluesky gets the title and the address in one text, without a handle", async () => {
    await show("Museum", "https://culturemap.test/x");
    expect(screen.getByTitle("Share on Bluesky").getAttribute("href")).toBe(
      "https://bsky.app/intent/compose?text=Museum%20https%3A%2F%2Fculturemap.test%2Fx"
    );
  });

  it("no link goes to Twitter or X", async () => {
    await show("Museum", "https://culturemap.test/x");
    expect(
      links().filter((a) =>
        /twitter\.com|x\.com/.test(a.getAttribute("href") ?? "")
      )
    ).toEqual([]);
  });

  it("the external share links open in a new tab without referrer", async () => {
    await show("Museum", "https://culturemap.test/x");
    for (const title of ["Share on Facebook", "Share on Bluesky"]) {
      const a = screen.getByTitle(title);
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("nofollow noreferrer");
    }
  });

  it("the copy link copies and does not navigate", async () => {
    await show("Museum", "https://culturemap.test/x");
    // a button of type "button" has no address to go to
    const copy = copyButton(/Copy url to clipboard/);
    expect(copy.tagName).toBe("BUTTON");
    expect(copy.getAttribute("type")).toBe("button");
    fireEvent.click(copy);
    expect(execCommand).toHaveBeenCalledWith("copy");
  });

  it("the copy link keeps its focus style class and gains active once copied", async () => {
    await show("Museum", "https://culturemap.test/x");
    const copy = screen.getByTitle("Copy url to clipboard");
    expect(copy.classList.contains("tabbedFocus")).toBe(true);
    expect(copy.classList.contains("active")).toBe(false);
    fireEvent.click(copy);
    expect(copy.classList.contains("tabbedFocus")).toBe(true);
    expect(copy.classList.contains("active")).toBe(true);
  });
});
