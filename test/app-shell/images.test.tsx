import { afterEach, describe, expect, it, vi } from "vitest";
import { Images } from "~/components/ui/Images";
import { ImageStatusEnum } from "~/components/ui/ApiImageEnums";
import type { ApiImageData } from "~/types/api";
import { renderApp } from "../support/renderApp";

// An image without an id cannot be shown. It leaves a gap in the list, not a React warning.

const imageWithoutId: ApiImageData = {
  id: 0,
  status: ImageStatusEnum.READY,
  meta: null,
  alt: { de: "Ohne Id", en: "Without id" },
  credits: null,
};

describe("Images", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("an image without an id renders nothing and causes no key warning", async () => {
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const { container } = await renderApp({
      Component: () => <Images images={[imageWithoutId]} />,
      locale: "de",
    });
    const keyWarnings = error.mock.calls.filter((call) =>
      call.some((arg) => String(arg).includes('unique "key" prop'))
    );
    expect(keyWarnings).toEqual([]);
    expect(container.querySelector("img")).toBeNull();
  });
});
