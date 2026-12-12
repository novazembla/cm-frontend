import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { Images } from "~/components/ui/Images";
import { ImageStatusEnum } from "~/components/ui/ApiImageEnums";
import type { ApiImageData } from "~/types/api";
import { renderApp } from "../support/renderApp";
import { resetApolloCache } from "../map/graphqlStub";

// An image without an id cannot be shown. It leaves a gap in the list, not a React warning.
// A gallery image's credit line follows its picture: no picture (failed or not ready yet), no credit.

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

const sizes = {
  original: {
    width: 800,
    height: 600,
    url: "https://img.test/original.jpg",
    isJpg: true,
    isWebP: false,
  },
};

const baseMeta = {
  uploadFolder: "f",
  originalFileName: "o.jpg",
  originalFileUrl: "https://img.test/original.jpg",
  originalFilePath: "f/o.jpg",
  imageType: "normal" as const,
  mimeType: "image/jpeg",
  encoding: "7bit",
  size: 1,
};

const imageOf = (
  status: ImageStatusEnum,
  withSizes: boolean
): ApiImageData => ({
  id: 7,
  status,
  meta: withSizes ? { ...baseMeta, availableSizes: sizes } : null,
  alt: { de: "Bild", en: "Image" },
  credits: { de: "Die Autorin", en: "The author" },
});

const creditLine = () => screen.queryByText(/Die Autorin/);

describe("Images: the credit follows the picture", () => {
  beforeEach(async () => {
    await resetApolloCache();
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "Date",
      ],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const stubPollAnswer = (status: ImageStatusEnum) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init: { body: string }) => {
        const body = JSON.parse(init.body);
        return new Response(
          JSON.stringify({
            data: {
              imageStatus: {
                __typename: "ImageStatus",
                id: body.variables.id,
                status,
                meta: { availableSizes: sizes },
              },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      })
    );

  it("an image in ERROR shows no credit line", async () => {
    await renderApp({
      Component: () => (
        <Images images={[imageOf(ImageStatusEnum.ERROR, true)]} />
      ),
      locale: "de",
    });
    expect(document.querySelector("img")).toBeNull();
    expect(creditLine()).toBeNull();
    expect(screen.queryByText(/^©/)).toBeNull();
  });

  it("a processing image shows its credit once the poll answers READY", async () => {
    stubPollAnswer(ImageStatusEnum.READY);
    await renderApp({
      Component: () => (
        <Images images={[imageOf(ImageStatusEnum.PROCESSING, false)]} />
      ),
      locale: "de",
    });
    expect(document.querySelector("img")).toBeNull();
    expect(creditLine()).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(document.querySelector("img")).not.toBeNull();
    expect(creditLine()).not.toBeNull();
  });

  it("a processing image whose poll answers ERROR never shows a credit", async () => {
    stubPollAnswer(ImageStatusEnum.ERROR);
    await renderApp({
      Component: () => (
        <Images images={[imageOf(ImageStatusEnum.PROCESSING, false)]} />
      ),
      locale: "de",
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(document.querySelector("img")).toBeNull();
    expect(creditLine()).toBeNull();
  });

  it("a READY image keeps its credit", async () => {
    await renderApp({
      Component: () => (
        <Images images={[imageOf(ImageStatusEnum.READY, true)]} />
      ),
      locale: "de",
    });
    expect(document.querySelector("img")).not.toBeNull();
    expect(creditLine()?.textContent).toBe("© Die Autorin");
  });
});
