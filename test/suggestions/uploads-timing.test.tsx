import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import axios, { type AxiosRequestConfig } from "axios";
import { renderApp } from "../support/renderApp";
import {
  callsOf,
  resetApolloCache,
  stubGraphql,
  type GqlCall,
} from "../map/graphqlStub";
import {
  PINNED,
  fileOfSize,
  installBrowserStubs,
  lastData,
  mutationSpy,
  type as typeInto,
} from "./helpers";

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

vi.mock("axios", () => {
  const request = vi.fn();
  const isCancel = (e: { isCancelError?: boolean } | null | undefined) =>
    e?.isCancelError === true;
  const CancelToken = {
    source: () => {
      const cancel = vi.fn();
      return { token: { cancel }, cancel };
    },
  };
  const api = { request, isCancel, CancelToken };
  return { default: api, ...api };
});

import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";
import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";
import { must } from "../support/must";
import { tr } from "../pages/locale";

// What the upload does over time (the timers of the page are fake): the message that goes away, the poll of the
// image status. Texts and the posted file are pinned in uploads.test.tsx.
const LocationForm = () => <ModuleComponentSuggestLocation />;
const EventForm = () => <ModuleComponentSuggestEvent />;

const request = vi.mocked(axios.request);
const pending: {
  resolve: (v: unknown) => void;
  reject: (e: unknown) => void;
  config: AxiosRequestConfig;
}[] = [];

const T = {
  rights: /Bildrechte bei Ihnen liegen, danach/,
  alt: /^Kurze Bildbeschreibung/,
  credits: /^Urheberrechtsinformation/,
  prompt:
    "Hier ein Bild hinziehen und fallen lassen oder klicken Sie um eine Bilddatei auszuwählen.",
  tooLarge: "Die ausgewählte Datei ist zu groß.",
  processing: "Bild wird auf dem Server verarbeitet",
  cancel: "Upload abbrechen",
  submit: "Vorschlag abschicken",
};

const dropzoneInput = () =>
  document.getElementById("heroImage_dropzone") as HTMLInputElement;
const openUploader = () => fireEvent.click(screen.getByLabelText(T.rights));
const choose = async (file: File) => {
  await act(async () => {
    fireEvent.input(dropzoneInput(), { target: { files: [file] } });
  });
};
const GOOD = () => fileOfSize("pic.jpg", 500 * 1024);
const uploaded = async (id: number) => {
  await vi.waitFor(() => expect(pending).toHaveLength(1));
  await act(async () => {
    pending[0].resolve({ data: { id, claimKey: `key-${id}` } });
  });
};

let calls: GqlCall[];

beforeEach(async () => {
  installBrowserStubs();
  pending.length = 0;
  request.mockReset();
  request.mockImplementation(
    (config) =>
      new Promise((resolve, reject) =>
        pending.push({ resolve, reject, config })
      ) as never
  );
  await resetApolloCache();
  // the status of an uploaded image: uploaded, processing, ready (and ready from there on)
  const sequence = [0, 1, 4];
  let asked = 0;
  calls = stubGraphql({
    imageStatus: (v) => ({
      imageStatus: {
        __typename: "ImageStatus",
        id: v.id,
        status: sequence[Math.min(asked++, 2)],
        meta: {},
      },
    }),
  });
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "Date",
    ],
  });
  vi.setSystemTime(PINNED);
});

afterEach(() => {
  vi.useRealTimers();
});

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe("image upload over time", () => {
  it("the refusal of a file stays for two seconds, then the zone shows its prompt again", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    openUploader();
    await choose(fileOfSize("big.jpg", 4 * 1024 * 1024));
    await vi.waitFor(() => expect(screen.getByText(T.tooLarge)).toBeTruthy());

    await advance(1900);
    expect(screen.getByText(T.tooLarge)).toBeTruthy();
    await advance(200);
    expect(screen.queryByText(T.tooLarge)).toBeNull();
    expect(screen.getByText(T.prompt)).toBeTruthy();
  });

  it("the same refused file chosen again after the message has gone is refused again with the message", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    openUploader();
    const big = fileOfSize("big.jpg", 4 * 1024 * 1024);
    await choose(big);
    await vi.waitFor(() => expect(screen.getByText(T.tooLarge)).toBeTruthy());
    await advance(2100);
    expect(screen.queryByText(T.tooLarge)).toBeNull();

    await choose(big);
    await vi.waitFor(() => expect(screen.getByText(T.tooLarge)).toBeTruthy());
  });

  it("asks for the status of the uploaded image every five seconds until it is ready, then no more", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    openUploader();
    await choose(GOOD());
    await uploaded(77);
    expect(screen.getByText(T.processing)).toBeTruthy();
    expect(callsOf(calls, "imageStatus")).toHaveLength(0);

    for (const n of [1, 2, 3]) {
      await advance(4900);
      expect(callsOf(calls, "imageStatus")).toHaveLength(n - 1);
      await advance(100);
      expect(callsOf(calls, "imageStatus")).toHaveLength(n);
    }
    expect(
      callsOf(calls, "imageStatus").every((c) => c.variables.id === 77)
    ).toBe(true);

    await advance(30000);
    expect(callsOf(calls, "imageStatus")).toHaveLength(3);
  });

  it("sends the claim key of the upload with every status poll of the preview", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    openUploader();
    await choose(GOOD());
    await uploaded(77);
    await advance(5000);
    expect(callsOf(calls, "imageStatus").map((c) => c.variables)).toEqual([
      { id: 77, claimKey: "key-77" },
    ]);
  });

  it("the preview of an image that has been submitted is gone with the form: no further poll and no error message", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
    await renderApp({ Component: EventForm, locale: "de" });
    fireEvent.change(must(document.querySelector('input[name="title"]')), {
      target: { value: "Fest" },
    });
    typeInto(/^Beschreibung/, "Text");
    fireEvent.click(screen.getByLabelText(/kostenfrei/));
    typeInto(/^Straße/, "Siegfriedstr.");
    typeInto(/^Hausnummer/, "11");
    typeInto(/^Postleitzahl/, "10365");
    typeInto(/^Ihr Name/, "Ada");
    typeInto(/^Ihre Emailadresse/, "a@example.com");
    fireEvent.click(screen.getByLabelText(/Datenverarbeitung/));
    openUploader();
    await choose(GOOD());
    await uploaded(77);
    typeInto(T.alt, "Ein Wandbild");
    typeInto(T.credits, "© Ada");
    expect(screen.getByText(T.processing)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: T.submit }));

    await vi.waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    await vi.waitFor(() =>
      expect(
        screen.getByText(tr("de", "eventSuggestion.successfullySubmittedEvent"))
      ).toBeTruthy()
    );
    expect(screen.queryByText(T.processing)).toBeNull();
    // the claimed image is no longer a suggestion image: the API would answer "not found", so nothing asks any more
    await advance(30000);
    expect(callsOf(calls, "imageStatus")).toHaveLength(0);
  });

  it("the event form connects the uploaded image and its claim key with its description and credits the same way", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
    await renderApp({ Component: EventForm, locale: "de" });
    fireEvent.change(must(document.querySelector('input[name="title"]')), {
      target: { value: "Fest" },
    });
    typeInto(/^Beschreibung/, "Text");
    fireEvent.click(screen.getByLabelText(/kostenfrei/));
    typeInto(/^Straße/, "Siegfriedstr.");
    typeInto(/^Hausnummer/, "11");
    typeInto(/^Postleitzahl/, "10365");
    typeInto(/^Ihr Name/, "Ada");
    typeInto(/^Ihre Emailadresse/, "a@example.com");
    fireEvent.click(screen.getByLabelText(/Datenverarbeitung/));
    openUploader();
    await choose(GOOD());
    await uploaded(77);
    typeInto(T.alt, "Ein Wandbild");
    typeInto(T.credits, "© Ada");
    fireEvent.click(screen.getByRole("button", { name: T.submit }));

    await vi.waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().heroImage).toEqual({
      connect: { id: 77, claimKey: "key-77" },
      update: {
        cropPosition: 0,
        alt_en: "Ein Wandbild",
        alt_de: "Ein Wandbild",
        credits_en: "© Ada",
        credits_de: "© Ada",
      },
    });
    expect(lastData().meta.suggestionImageRightsConfirmation).toBe(true);
  });
});
