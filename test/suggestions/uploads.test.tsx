import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import axios, { type AxiosRequestConfig } from "axios";
import { renderApp, type Locale } from "../support/renderApp";
import {
  PINNED,
  errorOf,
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

// One cancel spy per token source, so a test can see which upload was cancelled.
const cancelSpies: ReturnType<typeof vi.fn>[] = [];
vi.mock("axios", () => {
  const request = vi.fn();
  const isCancel = (e: { isCancelError?: boolean } | null | undefined) =>
    e?.isCancelError === true;
  const CancelToken = {
    source: () => {
      const cancel = vi.fn();
      cancelSpies.push(cancel);
      return { token: { cancel }, cancel };
    },
  };
  const api = { request, isCancel, CancelToken };
  return { default: api, ...api };
});

import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";
import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";
import { must } from "../support/must";

const LocationForm = () => <ModuleComponentSuggestLocation />;
const EventForm = () => <ModuleComponentSuggestEvent />;

const request = vi.mocked(axios.request);

type Deferred = {
  resolve: (v: unknown) => void;
  reject: (e: unknown) => void;
  config: AxiosRequestConfig;
};
/** The upload progress the axios request config reports, as the uploader reads it. */
const reportProgress = (loaded: number, total: number) =>
  must(pending[0]?.config.onUploadProgress)({
    loaded,
    total,
    bytes: loaded,
    lengthComputable: true,
  });
const pending: Deferred[] = [];

const TEXT = {
  en: {
    rights: /I confirm that the uploaded image/,
    alt: /^Image description/,
    credits: /^Image credits/,
    prompt: "Drag & drop an image here, or click to select one",
    tooLarge: "Chosen file is too large",
    tooSmall: "Chosen file is too small",
    badType: "Type of chosen file is not accepted",
    uploading: "Uploading",
    cancel: "Cancel upload",
    failed:
      "Unfortunately, we could not finish you upload please try again later",
    confirm: "Please confirm that the image can be published on our website",
    required: "This field is required",
    submit: "Submit suggestion",
  },
  de: {
    rights: /Bildrechte bei Ihnen liegen, danach/,
    alt: /^Kurze Bildbeschreibung/,
    credits: /^Urheberrechtsinformation/,
    prompt:
      "Hier ein Bild hinziehen und fallen lassen oder klicken Sie um eine Bilddatei auszuwählen.",
    tooLarge: "Die ausgewählte Datei ist zu groß.",
    tooSmall: "Die ausgewählte Datei ist zu klein.",
    badType: "Dieses Dateiformat kann nicht verwendet werden.",
    uploading: "Hochladen",
    cancel: "Upload abbrechen",
    failed:
      "Leider konnten wir Ihren Upload nicht abschließen, bitte versuchen Sie es später noch einmal.",
    confirm:
      "Bitte bestätigen Sie, dass das Bild auf unserer Webseite publiziert werden darf",
    required: "Bitte füllen Sie dieses Feld aus",
    submit: "Vorschlag abschicken",
  },
} as const;

beforeEach(() => {
  installBrowserStubs();
  cancelSpies.length = 0;
  pending.length = 0;
  request.mockReset();
  request.mockImplementation(
    (config) =>
      new Promise((resolve, reject) => {
        pending.push({ resolve, reject, config });
      }) as never
  );
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(PINNED);
});

afterEach(() => {
  vi.useRealTimers();
});

const openUploader = (locale: Locale) =>
  fireEvent.click(screen.getByLabelText(TEXT[locale].rights));

const dropzoneInput = () =>
  document.getElementById("heroImage_dropzone") as HTMLInputElement;

const choose = async (file: File) => {
  await act(async () => {
    fireEvent.input(dropzoneInput(), { target: { files: [file] } });
  });
};

const GOOD = () => fileOfSize("pic.jpg", 500 * 1024);

describe.each(["de", "en"] as const)("image upload (%s)", (locale) => {
  const T = TEXT[locale];

  it("shows the upload zone only after the rights confirmation is switched on", async () => {
    await renderApp({ Component: LocationForm, locale });
    expect(dropzoneInput()).toBeNull();
    openUploader(locale);
    expect(dropzoneInput()).not.toBeNull();
    expect(screen.getByText(T.prompt)).toBeTruthy();
  });

  it.each([
    ["too large", () => fileOfSize("big.jpg", 4 * 1024 * 1024), T.tooLarge],
    ["too small", () => fileOfSize("tiny.jpg", 1024), T.tooSmall],
    [
      "not an image",
      () => fileOfSize("doc.pdf", 500 * 1024, "application/pdf"),
      T.badType,
    ],
  ])(
    "rejects a file that is %s with a message and sends nothing",
    async (_n, make, message) => {
      await renderApp({ Component: LocationForm, locale });
      openUploader(locale);
      await choose(make());

      await waitFor(() => expect(screen.getByText(message)).toBeTruthy());
      expect(request).not.toHaveBeenCalled();
    }
  );

  it("dragging a file that is not an image over the zone marks the field invalid; an image does not", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    const zone = document.querySelector(".dropzone") as HTMLElement;
    const field =
      dropzoneInput().closest("[data-scope='field'][data-part='root']") ??
      must(document.getElementById("heroImage"));
    const dragOver = async (type: string) => {
      const dataTransfer = {
        types: ["Files"],
        items: [{ kind: "file", type }],
        files: [],
      };
      await act(async () => {
        fireEvent.dragEnter(zone, { dataTransfer });
        fireEvent.dragOver(zone, { dataTransfer });
      });
    };

    await dragOver("image/png");
    expect(field.hasAttribute("data-invalid")).toBe(false);
    await act(async () => {
      fireEvent.dragLeave(zone, {
        dataTransfer: { types: ["Files"], items: [], files: [] },
      });
    });
    await dragOver("application/pdf");
    expect(field.hasAttribute("data-invalid")).toBe(true);
  });

  it("the upload zone is a button named by the label of the field", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    const name = locale === "de" ? /^Bild/ : /^Image/;
    const zone = screen.getByRole("button", { name });
    expect(zone.classList.contains("dropzone")).toBe(true);
  });

  it("Space on the upload zone does not scroll the page", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    const zone = screen.getByRole("button", {
      name: locale === "de" ? /^Bild/ : /^Image/,
    });
    const space = fireEvent.keyDown(zone, { key: " ", code: "Space" });
    expect(space).toBe(false);
    const enter = fireEvent.keyDown(zone, { key: "Enter", code: "Enter" });
    expect(enter).toBe(false);
  });

  it("the upload zone is described by its prompt", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    const zone = screen.getByRole("button", {
      name: locale === "de" ? /^Bild/ : /^Image/,
    });
    const ids = (zone.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .filter(Boolean);
    const description = ids
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    expect(description).toContain(T.prompt);
  });

  it("two dropped files are refused with a message, not with a silent red zone", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    const zone = document.querySelector(".dropzone") as HTMLElement;
    const files = [GOOD(), fileOfSize("pic2.jpg", 500 * 1024)];
    const items = files.map((f) => ({
      kind: "file",
      type: f.type,
      getAsFile: () => f,
      webkitGetAsEntry: () => ({ isFile: true, isDirectory: false }),
    }));
    const dataTransfer = { types: ["Files"], files, items };
    await act(async () => {
      fireEvent.dragEnter(zone, { dataTransfer });
      fireEvent.dragOver(zone, { dataTransfer });
      fireEvent.drop(zone, { dataTransfer });
    });

    expect(request).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText(T.prompt)).toBeNull());
    const lines = Array.from(zone.querySelectorAll("p"));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.map((p) => p.textContent?.trim())).not.toContain("");
  });

  it("posts the chosen file to the suggestion image route with credentials", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    const file = GOOD();
    await choose(file);

    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    const config = must(request.mock.calls[0])[0];
    expect(config.method).toBe("post");
    expect(config.url).toMatch(/\/suggestionImage$/);
    expect(config.withCredentials).toBe(true);
    expect((config.data as FormData).get("image")).toBe(file);
  });

  it("shows the progress as a percentage of loaded over total", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(1));

    act(() => reportProgress(250, 1000));
    expect(screen.getByText(T.uploading)).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();

    act(() => reportProgress(900, 1000));
    expect(screen.getByText("90%")).toBeTruthy();
  });

  it("cancels the running upload from the cancel button and shows the zone again without an error", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(1));
    act(() => reportProgress(100, 1000));

    fireEvent.click(screen.getByRole("button", { name: T.cancel }));
    expect(cancelSpies[0]).toHaveBeenCalledTimes(1);
    expect(screen.getByText(T.prompt)).toBeTruthy();

    await act(async () => {
      pending[0].reject({ isCancelError: true });
    });
    expect(screen.queryByText(T.failed)).toBeNull();
  });

  it("shows an error when the upload fails and lets the visitor try again", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(1));

    await act(async () => {
      pending[0].reject(new Error("network"));
    });
    expect(screen.getByText(T.failed)).toBeTruthy();
    expect(screen.getByText(T.prompt)).toBeTruthy();

    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(2));
    expect(screen.queryByText(T.failed)).toBeNull();
  });

  it("sends the uploaded image id and its claim key with alt and credits for both languages", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
    await renderApp({ Component: LocationForm, locale });
    fireEvent.change(must(document.querySelector('input[name="title"]')), {
      target: { value: "Ort" },
    });
    typeInto(
      locale === "en"
        ? /^Description in English/
        : /^Deutsche Kurzbeschreibung/,
      "Text"
    );
    typeInto(locale === "en" ? /^Street/ : /^Straße/, "Weg");
    typeInto(locale === "en" ? /^House number/ : /^Hausnummer/, "1");
    typeInto(locale === "en" ? /^Post code/ : /^Postleitzahl/, "10365");
    typeInto(locale === "en" ? /^Your name/ : /^Ihr Name/, "Ada");
    typeInto(
      locale === "en" ? /^Your email address/ : /^Ihre Emailadresse/,
      "a@example.com"
    );
    fireEvent.click(
      screen.getByLabelText(
        locale === "en" ? /I accept the terms/ : /Datenverarbeitung/
      )
    );
    openUploader(locale);
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(1));
    await act(async () => {
      pending[0].resolve({ data: { id: 77, claimKey: "key-77" } });
    });
    await waitFor(() => expect(dropzoneInput()).toBeNull());
    typeInto(T.alt, "A facade");
    typeInto(T.credits, "©Ada");
    fireEvent.click(screen.getByRole("button", { name: T.submit }));

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().heroImage).toEqual({
      connect: { id: 77, claimKey: "key-77" },
      update: {
        cropPosition: 0,
        alt_en: "A facade",
        alt_de: "A facade",
        credits_en: "©Ada",
        credits_de: "©Ada",
      },
    });
    expect(lastData().meta.suggestionImageRightsConfirmation).toBe(true);
  });

  it("sends the claim key of the latest upload, which replaces the key of the one before", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
    await renderApp({ Component: LocationForm, locale });
    fireEvent.change(must(document.querySelector('input[name="title"]')), {
      target: { value: "Ort" },
    });
    typeInto(
      locale === "en"
        ? /^Description in English/
        : /^Deutsche Kurzbeschreibung/,
      "Text"
    );
    typeInto(locale === "en" ? /^Street/ : /^Straße/, "Weg");
    typeInto(locale === "en" ? /^House number/ : /^Hausnummer/, "1");
    typeInto(locale === "en" ? /^Post code/ : /^Postleitzahl/, "10365");
    typeInto(locale === "en" ? /^Your name/ : /^Ihr Name/, "Ada");
    typeInto(
      locale === "en" ? /^Your email address/ : /^Ihre Emailadresse/,
      "a@example.com"
    );
    fireEvent.click(
      screen.getByLabelText(
        locale === "en" ? /I accept the terms/ : /Datenverarbeitung/
      )
    );
    openUploader(locale);
    // the second file is chosen while the first upload still runs; its answer comes last
    await choose(GOOD());
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(2));
    await act(async () => {
      pending[0].resolve({ data: { id: 77, claimKey: "key-77" } });
    });
    await act(async () => {
      pending[1].resolve({ data: { id: 78, claimKey: "key-78" } });
    });
    await waitFor(() => expect(dropzoneInput()).toBeNull());
    typeInto(T.alt, "A facade");
    typeInto(T.credits, "©Ada");
    fireEvent.click(screen.getByRole("button", { name: T.submit }));

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().heroImage.connect).toEqual({
      id: 78,
      claimKey: "key-78",
    });
  });

  it("asks for confirmation, alt and credits when an image is set but the confirmation is switched off", async () => {
    await renderApp({ Component: LocationForm, locale });
    openUploader(locale);
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(1));
    await act(async () => {
      pending[0].resolve({ data: { id: 77, claimKey: "key-77" } });
    });
    await waitFor(() => expect(dropzoneInput()).toBeNull());
    fireEvent.click(screen.getByLabelText(T.rights));
    fireEvent.click(screen.getByRole("button", { name: T.submit }));

    await waitFor(() =>
      expect(errorOf(screen.getByLabelText(T.rights))).toBe(T.confirm)
    );
    expect(errorOf(screen.getByLabelText(T.alt))).toBe(T.required);
    expect(errorOf(screen.getByLabelText(T.credits))).toBe(T.required);
    expect(mutationSpy).not.toHaveBeenCalled();
  });
});

describe("submit while an upload is running", () => {
  const fillLocation = () => {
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
  };

  it("does not send the location suggestion while an image upload is running", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
    await renderApp({ Component: LocationForm, locale: "en" });
    fillLocation();
    openUploader("en");
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(1));

    fireEvent.click(screen.getByRole("button", { name: "Submit suggestion" }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(mutationSpy).not.toHaveBeenCalled();
  });

  it("does not send the event suggestion while an image upload is running", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "5" } } });
    await renderApp({ Component: EventForm, locale: "en" });
    fireEvent.change(must(document.querySelector('input[name="title"]')), {
      target: { value: "Fest" },
    });
    typeInto(/^Description/, "Text");
    fireEvent.click(screen.getByLabelText(/The event is free/));
    typeInto(/^Your name/, "Ada");
    typeInto(/^Your email address/, "a@example.com");
    fireEvent.click(screen.getByLabelText(/I accept the terms/));
    openUploader("en");
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(1));

    fireEvent.click(screen.getByRole("button", { name: "Submit suggestion" }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(mutationSpy).not.toHaveBeenCalled();
  });

  it("disables the location submit button while an image upload runs and enables it again when the upload finishes", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    const submit = () =>
      screen.getByRole("button", { name: TEXT.de.submit }) as HTMLButtonElement;
    expect(submit().disabled).toBe(false);
    openUploader("de");
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(1));
    expect(submit().disabled).toBe(true);

    await act(async () => {
      pending[0].resolve({ data: { id: 77, claimKey: "key-77" } });
    });
    await waitFor(() => expect(submit().disabled).toBe(false));
  });

  it("disables the event submit button while an image upload runs and enables it again when the upload fails", async () => {
    await renderApp({ Component: EventForm, locale: "de" });
    const submit = () =>
      screen.getByRole("button", { name: TEXT.de.submit }) as HTMLButtonElement;
    expect(submit().disabled).toBe(false);
    openUploader("de");
    await choose(GOOD());
    await waitFor(() => expect(pending).toHaveLength(1));
    expect(submit().disabled).toBe(true);

    await act(async () => {
      pending[0].reject(new Error("network"));
    });
    await waitFor(() => expect(submit().disabled).toBe(false));
  });
});
