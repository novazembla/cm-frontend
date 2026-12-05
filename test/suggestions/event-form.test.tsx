import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp, type Locale } from "../support/renderApp";
import { frontendSettings } from "../fixtures/frontendSettings";
import {
  PINNED,
  errorOf,
  installBrowserStubs,
  lastData,
  mutationSpy,
  scrollSpy,
  type as typeInto,
} from "./helpers";

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";

const Form = () => <ModuleComponentSuggestEvent />;

const L = {
  en: {
    description: /^Description/,
    organiser: /^Organiser/,
    street: /^Street/,
    houseNumber: /^House number/,
    postCode: /^Post code/,
    directions: /^Directions/,
    free: /The event is free/,
    fee: /^Admission Cost/,
    website: /^Website/,
    facebook: /^Facebook/,
    name: /^Your name/,
    email: /^Your email address/,
    phone: /^Phone number/,
    tAndC: /I accept the terms and conditions/,
    submit: "Submit suggestion",
    clone: "Clone current line",
    remove: "Remove",
    required: "This field is required",
    feeRequired: "Please state the admission costs for the event",
    tAndCError: "Please confirm our terms and conditions",
    url: "This field must be a valid URL",
    email_: "This field must be a valid email address",
    max2000: "This field must be at most 2000 characters long",
    max100: "This field must be at most 100 characters long",
    success: "Thank you! Your suggestion has been successfully submitted",
    writeError:
      "We could unfortunately not save your suggestion at the moment. Please try again later.",
  },
  de: {
    description: /^Beschreibung/,
    organiser: /^Veranstalter/,
    street: /^Straße/,
    houseNumber: /^Hausnummer/,
    postCode: /^Postleitzahl/,
    directions: /^Anfahrt/,
    free: /kostenfrei/,
    fee: /^Veranstaltungskosten/,
    website: /^Webseite/,
    facebook: /^Facebook/,
    name: /^Ihr Name/,
    email: /^Ihre Emailadresse/,
    phone: /^Telefonnummer/,
    tAndC: /Datenverarbeitung/,
    submit: "Vorschlag abschicken",
    clone: "Zeile duplizieren",
    remove: "Löschen",
    required: "Bitte füllen Sie dieses Feld aus",
    feeRequired:
      "Bitte erläutern Sie die Kosten der Teilnahme an der Veranstaltung (Eintrittspreis, etc.)",
    tAndCError: "Bitte stimmen Sie zu",
    url: "Dieses Feld muss eine gültige URL sein",
    email_: "Dieses Feld muss eine gültige E-Mail-Adresse sein",
    max2000: "Dieses Feld darf maximal 2000 Zeichen lang sein",
    max100: "Dieses Feld darf maximal 100 Zeichen lang sein",
    success: "Vielen Dank! Ihr Veranstaltungsvorschlag wurde gespeichert",
    writeError:
      "Entschuldigung, wir konnten leider Ihren Veranstaltungsvorschlag nicht speichern. Bitte versuchen Sie es zu einem späteren Zeitpunkt noch einmal.",
  },
} as const;

const labelText = (el: HTMLInputElement) =>
  Array.from(el.labels ?? [])
    .map((l) => l.textContent)
    .join(" | ");
const title = () =>
  document.querySelector('input[name="title"]') as HTMLInputElement;
const setTitle = (v: string) =>
  fireEvent.change(title(), { target: { value: v } });
const submit = (l: Locale) =>
  fireEvent.click(screen.getByRole("button", { name: L[l].submit }));
const timeInputs = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[id^="dates"]'));
const dateInputs = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>("input[readonly]"));
const cloneButtons = (l: Locale) =>
  screen.getAllByRole("button", { name: L[l].clone });
const removeButtons = (l: Locale) =>
  screen.getAllByRole("button", { name: L[l].remove });

const fillRequired = (l: Locale) => {
  setTitle("Sommerfest Süd");
  typeInto(L[l].description, "Eins\n\nZwei");
  fireEvent.click(screen.getByLabelText(L[l].free));
  typeInto(L[l].street, "Marktplatz");
  typeInto(L[l].houseNumber, "1");
  typeInto(L[l].postCode, "10115");
  typeInto(L[l].name, "Ada Example");
  typeInto(L[l].email, "ada@example.com");
  fireEvent.click(screen.getByLabelText(L[l].tAndC));
};

beforeEach(() => {
  installBrowserStubs();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(PINNED);
});
afterEach(() => {
  vi.useRealTimers();
});

describe.each(["de", "en"] as const)("event form validation (%s)", (l) => {
  const m = L[l];

  it("shows the required messages of an empty submit, including the admission cost", async () => {
    await renderApp({ Component: Form, locale: l });
    submit(l);

    await waitFor(() => expect(errorOf(title())).toBe(m.required));
    expect(errorOf(screen.getByLabelText(m.description))).toBe(m.required);
    expect(errorOf(screen.getByLabelText(m.fee))).toBe(m.feeRequired);
    expect(errorOf(screen.getByLabelText(m.name))).toBe(m.required);
    expect(errorOf(screen.getByLabelText(m.email))).toBe(m.required);
    expect(errorOf(screen.getByLabelText(m.tAndC))).toBe(m.tAndCError);
    expect(errorOf(screen.getByLabelText(m.organiser))).toBe("");
    expect(mutationSpy).not.toHaveBeenCalled();
  });

  it("does not ask for an admission cost once the event is free", async () => {
    await renderApp({ Component: Form, locale: l });
    fireEvent.click(screen.getByLabelText(m.free));
    expect(screen.queryByLabelText(m.fee)).toBeNull();
    submit(l);

    await waitFor(() => expect(errorOf(title())).toBe(m.required));
    expect(screen.queryByText(m.feeRequired)).toBeNull();
  });

  it("shows length and format messages", async () => {
    await renderApp({ Component: Form, locale: l });
    typeInto(m.description, "x".repeat(2001));
    typeInto(m.fee, "y".repeat(101));
    typeInto(m.website, "no url");
    typeInto(m.facebook, "no url");
    typeInto(m.email, "no email");
    submit(l);

    await waitFor(() =>
      expect(errorOf(screen.getByLabelText(m.website))).toBe(m.url)
    );
    expect(errorOf(screen.getByLabelText(m.description))).toBe(m.max2000);
    expect(errorOf(screen.getByLabelText(m.fee))).toBe(m.max100);
    expect(errorOf(screen.getByLabelText(m.facebook))).toBe(m.url);
    expect(errorOf(screen.getByLabelText(m.email))).toBe(m.email_);
  });

  it("scrolls the first invalid field into view after a failed submit", async () => {
    await renderApp({ Component: Form, locale: l });
    submit(l);

    await waitFor(() => expect(scrollSpy).toHaveBeenCalled());
    expect(scrollSpy.mock.contexts[scrollSpy.mock.contexts.length - 1]).toBe(
      title()
    );
  });
});

describe("event form: title label", () => {
  it.each(["de", "en"] as const)(
    "labels the title input with its own label (%s)",
    async (l) => {
      await renderApp({ Component: Form, locale: l });
      const label = l === "en" ? "Event Title" : "Titel";
      expect(labelText(title())).toContain(label);
    }
  );
});

describe("event form submit payload", () => {
  it.each(["de", "en"] as const)(
    "sends the exact values on a %s page",
    async (l) => {
      mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
      await renderApp({ Component: Form, locale: l });
      fillRequired(l);
      typeInto(L[l].organiser, "Verein e.V.");
      typeInto(L[l].directions, "Hinterhof links");
      typeInto(L[l].website, "https://example.com");
      typeInto(L[l].phone, "030 123");
      submit(l);

      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      const now = PINNED.getTime();
      expect(lastData()).toEqual({
        title: { de: "Sommerfest Süd", en: "Sommerfest Süd" },
        slug: { de: `sommerfest-sued-${now}`, en: `sommerfest-sued-en-${now}` },
        description: { de: "<p>Eins</p><p>Zwei</p>", en: "" },
        fullAddress: {
          co: "",
          street1: "Marktplatz",
          houseNumber: "1",
          postCode: "10115",
          city: "Berlin",
        },
        directions: "Hinterhof links",
        organiser: "Verein e.V.",
        isFree: true,
        ticketFee: "",
        dates: {
          create: [
            {
              date: new Date("2030-03-27T23:00:00Z"),
              begin: new Date("2030-03-28T09:00:00Z"),
              end: new Date("2030-03-28T17:00:00Z"),
            },
          ],
        },
        socialMedia: {
          website: "https://example.com",
          facebook: "",
          instagram: "",
        },
        meta: {
          website: "https://example.com",
          facebook: "",
          instagram: "",
          suggestionSubmittersName: "Ada Example",
          suggestionSubmittersEmail: "ada@example.com",
          suggestionSubmittersPhone: "030 123",
          suggestionComments: "",
          isSuggestion: true,
          suggestionTandC: true,
          suggestionIsOwner: false,
          suggestionImageRightsConfirmation: false,
        },
        terms: { connect: [] },
      });
    }
  );

  it("sends the admission cost of a paid event", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
    await renderApp({ Component: Form, locale: "en" });
    setTitle("Konzert");
    typeInto(L.en.description, "Text");
    typeInto(L.en.fee, "8 EUR");
    typeInto(L.en.street, "Marktplatz");
    typeInto(L.en.houseNumber, "1");
    typeInto(L.en.postCode, "10115");
    typeInto(L.en.name, "Ada");
    typeInto(L.en.email, "a@example.com");
    fireEvent.click(screen.getByLabelText(L.en.tAndC));
    submit("en");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().isFree).toBe(false);
    expect(lastData().ticketFee).toBe("8 EUR");
  });

  it("sends the chosen event type and accessibility terms as numeric ids", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
    const settings = {
      ...frontendSettings,
      taxMapping: { typeOfInstitution: 1, eventType: 2, accessibility: 3 },
      taxonomies: [
        {
          id: 1,
          name: { de: "A", en: "A" },
          slug: "a",
          terms: [{ id: 11, name: { de: "x", en: "x" } }],
        },
        {
          id: 2,
          name: { de: "T", en: "T" },
          slug: "t",
          terms: [{ id: 21, name: { de: "Konzert", en: "Concert" } }],
        },
        {
          id: 3,
          name: { de: "B", en: "B" },
          slug: "b",
          terms: [{ id: 31, name: { de: "Rampe", en: "Ramp" } }],
        },
      ],
    };
    await renderApp({
      Component: Form,
      locale: "en",
      pageProps: { frontendSettings: settings },
    });
    fillRequired("en");
    fireEvent.click(screen.getByRole("checkbox", { name: "Concert" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Ramp" }));
    submit("en");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().terms).toEqual({ connect: [{ id: 21 }, { id: 31 }] });
  });

  it("sends the chosen event type when the settings carry no institution taxonomy", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
    const settings = {
      ...frontendSettings,
      taxMapping: { eventType: 2, accessibility: 3 },
      taxonomies: [
        {
          id: 2,
          name: { de: "T", en: "T" },
          slug: "t",
          terms: [{ id: 21, name: { de: "Konzert", en: "Concert" } }],
        },
        {
          id: 3,
          name: { de: "B", en: "B" },
          slug: "b",
          terms: [{ id: 31, name: { de: "Rampe", en: "Ramp" } }],
        },
      ],
    };
    await renderApp({
      Component: Form,
      locale: "en",
      pageProps: { frontendSettings: settings },
    });
    fillRequired("en");
    fireEvent.click(screen.getByRole("checkbox", { name: "Concert" }));
    submit("en");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().terms).toEqual({ connect: [{ id: 21 }] });
  });

  it("shows the thank-you text after a successful submit and the write error after a failure", async () => {
    mutationSpy.mockResolvedValueOnce({ data: { eventSuggestion: null } });
    await renderApp({ Component: Form, locale: "de" });
    fillRequired("de");
    submit("de");
    expect(await screen.findByText(L.de.writeError)).toBeTruthy();

    mutationSpy.mockResolvedValueOnce({
      data: { eventSuggestion: { id: "9" } },
    });
    submit("de");
    expect(await screen.findByText(L.de.success)).toBeTruthy();
    expect(screen.queryByText(L.de.writeError)).toBeNull();
  });
});

describe("event dates", () => {
  const rows = () => dateInputs().length;

  it("starts with one row for today, 10:00 to 18:00, and cannot remove the only row", async () => {
    await renderApp({ Component: Form, locale: "de" });
    expect(rows()).toBe(1);
    expect(dateInputs()[0].value).toBe("28.3.2030");
    expect(timeInputs().map((i) => i.value)).toEqual(["10:00", "18:00"]);
    expect((removeButtons("de")[0] as HTMLButtonElement).disabled).toBe(true);
  });

  it("clones a row onto the next day with the same times and removes a row again", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
    await renderApp({ Component: Form, locale: "de" });
    fireEvent.click(cloneButtons("de")[0]);
    fireEvent.click(cloneButtons("de")[1]);

    await waitFor(() => expect(rows()).toBe(3));
    expect(dateInputs().map((i) => i.value)).toEqual([
      "28.3.2030",
      "29.3.2030",
      "30.3.2030",
    ]);
    expect(timeInputs().map((i) => i.value)).toEqual([
      "10:00",
      "18:00",
      "10:00",
      "18:00",
      "10:00",
      "18:00",
    ]);
    expect((removeButtons("de")[0] as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(removeButtons("de")[1]);
    await waitFor(() => expect(rows()).toBe(2));
    expect(dateInputs().map((i) => i.value)).toEqual([
      "28.3.2030",
      "30.3.2030",
    ]);

    fillRequired("de");
    submit("de");
    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().dates.create).toEqual([
      {
        date: new Date("2030-03-27T23:00:00Z"),
        begin: new Date("2030-03-28T09:00:00Z"),
        end: new Date("2030-03-28T17:00:00Z"),
      },
      {
        date: new Date("2030-03-29T23:00:00Z"),
        begin: new Date("2030-03-30T09:00:00Z"),
        end: new Date("2030-03-30T17:00:00Z"),
      },
    ]);
  });

  it("sends a changed begin and end time on the row's date", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
    await renderApp({ Component: Form, locale: "de" });
    fireEvent.change(timeInputs()[0], { target: { value: "09:30" } });
    fireEvent.change(timeInputs()[1], { target: { value: "20:15" } });
    await waitFor(() =>
      expect(timeInputs().map((i) => i.value)).toEqual(["09:30", "20:15"])
    );
    fillRequired("de");
    submit("de");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    const row = lastData().dates.create[0];
    expect(row.begin).toEqual(new Date("2030-03-28T08:30:00Z"));
    expect(row.end).toEqual(new Date("2030-03-28T19:15:00Z"));
  });

  it("keeps the date of a row at midnight after its times were edited", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
    await renderApp({ Component: Form, locale: "de" });
    fireEvent.change(timeInputs()[0], { target: { value: "09:30" } });
    fireEvent.change(timeInputs()[1], { target: { value: "20:15" } });
    fillRequired("de");
    submit("de");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().dates.create[0].date).toEqual(
      new Date("2030-03-27T23:00:00Z")
    );
  });

  it("keeps the wall-clock times when a cloned row crosses the change to summer time", async () => {
    mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
    await renderApp({ Component: Form, locale: "de" });
    for (let i = 0; i < 3; i++) {
      const buttons = cloneButtons("de");
      fireEvent.click(buttons[buttons.length - 1]);
      await waitFor(() => expect(rows()).toBe(i + 2));
    }
    fillRequired("de");
    submit("de");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    const last = lastData().dates.create[3];
    // 2030-03-31 is the day Berlin switches to summer time: 10:00 and 18:00 local are 08:00Z and 16:00Z
    expect(last.begin).toEqual(new Date("2030-03-31T08:00:00Z"));
    expect(last.end).toEqual(new Date("2030-03-31T16:00:00Z"));
  });

  it("labels the begin time input as Begin and the end time input as End", async () => {
    await renderApp({ Component: Form, locale: "en" });
    const [begin, end] = timeInputs();
    expect(labelText(begin)).toContain("Begin");
    expect(labelText(end)).toContain("End");
    expect(new Set(timeInputs().map((i) => i.id)).size).toBe(2);
  });

  it("shows the date in the format of the page language", async () => {
    await renderApp({ Component: Form, locale: "en" });
    expect(dateInputs()[0].value).toBe("28/03/2030");
  });
});
