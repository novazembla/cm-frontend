import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp, type Locale } from "../support/renderApp";
import { PINNED, errorOf, installBrowserStubs, mutationSpy } from "./helpers";

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";
import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";
import { must } from "../support/must";

// The form controls of both suggestion forms as assistive technology and the visitor meet them: the invalid state and its
// message, the required mark, and the checkbox and the switch that toggle through their label (the radio group of the
// filters is in test/events/filter-controls.test.tsx; the forms have none).
// The title input is found by name.

const EventForm = () => <ModuleComponentSuggestEvent />;
const LocationForm = () => <ModuleComponentSuggestLocation />;

const T = {
  de: {
    submit: "Vorschlag abschicken",
    eventDescription: /^Beschreibung/,
    eventName: /^Ihr Name/,
    eventEmail: /^Ihre Emailadresse/,
    eventFee: /^Veranstaltungskosten/,
    organiser: /^Veranstalter/,
    free: /kostenfrei/,
    tAndC: /Datenverarbeitung/,
    required: "Bitte füllen Sie dieses Feld aus",
    tAndCError: "Bitte stimmen Sie zu",
    street: /^Straße/,
    locationDescription: /^Deutsche Kurzbeschreibung/,
    website: /^Webseite/,
  },
  en: {
    submit: "Submit suggestion",
    eventDescription: /^Description/,
    eventName: /^Your name/,
    eventEmail: /^Your email address/,
    eventFee: /^Admission Cost/,
    organiser: /^Organiser/,
    free: /The event is free/,
    tAndC: /I accept the terms and conditions/,
    required: "This field is required",
    tAndCError: "Please confirm our terms and conditions",
    street: /^Street/,
    locationDescription: /^Description in English/,
    website: /^Website/,
  },
} as const;

const titleInput = () =>
  document.querySelector('input[name="title"]') as HTMLInputElement;
const submit = (l: Locale) =>
  fireEvent.click(screen.getByRole("button", { name: T[l].submit }));
const invalid = (el: HTMLElement) => el.getAttribute("aria-invalid");
/** The `for` target of a label, clicked as a visitor clicks the label text. */
const clickLabelOf = (input: HTMLInputElement) =>
  fireEvent.click(must(input.labels)[0]);

beforeEach(() => {
  installBrowserStubs();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(PINNED);
});
afterEach(() => {
  vi.useRealTimers();
});

describe.each(["de", "en"] as const)("event form controls (%s)", (l) => {
  const t = T[l];

  it("a field with an error is invalid and its message is linked; a field without one is not invalid", async () => {
    await renderApp({ Component: EventForm, locale: l });
    expect(invalid(titleInput())).not.toBe("true");
    submit(l);
    await waitFor(() => expect(invalid(titleInput())).toBe("true"));
    for (const field of [
      titleInput(),
      screen.getByLabelText(t.eventDescription),
      screen.getByLabelText(t.eventName),
      screen.getByLabelText(t.eventEmail),
    ]) {
      expect(invalid(field)).toBe("true");
      await waitFor(() => expect(errorOf(field)).toBe(t.required));
    }
    const organiser = screen.getByLabelText(t.organiser);
    expect(invalid(organiser)).not.toBe("true");
    expect(organiser.getAttribute("aria-describedby")).toBeNull();
  });

  it("the invalid state goes when the field is corrected", async () => {
    await renderApp({ Component: EventForm, locale: l });
    submit(l);
    await waitFor(() => expect(invalid(titleInput())).toBe("true"));
    fireEvent.change(titleInput(), { target: { value: "Sommerfest" } });
    await waitFor(() => expect(invalid(titleInput())).not.toBe("true"));
    expect(errorOf(titleInput())).toBe("");
  });

  it("required fields are marked required, optional ones are not", async () => {
    // today a required field carries both the `required` attribute and aria-required
    await renderApp({ Component: EventForm, locale: l });
    for (const field of [
      titleInput(),
      screen.getByLabelText(t.eventDescription),
      screen.getByLabelText(t.eventName),
      screen.getByLabelText(t.eventEmail),
    ] as HTMLInputElement[]) {
      expect(field.required).toBe(true);
      expect(field.getAttribute("aria-required")).toBe("true");
    }
    const organiser = screen.getByLabelText(t.organiser) as HTMLInputElement;
    expect(organiser.required).toBe(false);
    expect(organiser.getAttribute("aria-required")).not.toBe("true");
  });

  it("the switch toggles through its label, and the admission cost is asked for only while it is off", async () => {
    await renderApp({ Component: EventForm, locale: l });
    const free = screen.getByLabelText(t.free) as HTMLInputElement;
    expect(free.checked).toBe(false);
    expect(
      (screen.getByLabelText(t.eventFee) as HTMLInputElement).required
    ).toBe(true);
    clickLabelOf(free);
    expect(free.checked).toBe(true);
    expect(screen.queryByLabelText(t.eventFee)).toBeNull();
    clickLabelOf(free);
    expect(free.checked).toBe(false);
    expect(
      (screen.getByLabelText(t.eventFee) as HTMLInputElement).required
    ).toBe(true);
  });

  it("the terms checkbox is invalid with its message after an empty submit, toggles through its label and is valid once ticked", async () => {
    await renderApp({ Component: EventForm, locale: l });
    const terms = screen.getByLabelText(t.tAndC) as HTMLInputElement;
    expect(terms.required).toBe(true);
    submit(l);
    await waitFor(() => expect(invalid(terms)).toBe("true"));
    // the field links its message in a render after it turns invalid
    await waitFor(() => expect(errorOf(terms)).toBe(t.tAndCError));
    clickLabelOf(terms);
    expect(terms.checked).toBe(true);
    await waitFor(() => expect(invalid(terms)).not.toBe("true"));
    clickLabelOf(terms);
    expect(terms.checked).toBe(false);
  });
});

describe("event form controls: checkbox group", () => {
  it("a term toggles through its label and the others stay as they were", async () => {
    await renderApp({ Component: EventForm, locale: "de" });
    const a = screen.getByLabelText("Ausstellungen") as HTMLInputElement;
    const b = screen.getByLabelText("Bibliotheken") as HTMLInputElement;
    clickLabelOf(a);
    expect([a.checked, b.checked]).toEqual([true, false]);
    clickLabelOf(b);
    expect([a.checked, b.checked]).toEqual([true, true]);
    clickLabelOf(a);
    expect([a.checked, b.checked]).toEqual([false, true]);
  });
});

describe.each(["de", "en"] as const)("location form controls (%s)", (l) => {
  const t = T[l];

  it("required fields are marked required, an empty submit makes them invalid with a linked message", async () => {
    await renderApp({ Component: LocationForm, locale: l });
    const street = screen.getByLabelText(t.street) as HTMLInputElement;
    const website = screen.getByLabelText(t.website) as HTMLInputElement;
    expect(street.required).toBe(true);
    expect(street.getAttribute("aria-required")).toBe("true");
    expect(website.required).toBe(false);
    expect(invalid(street)).not.toBe("true");
    submit(l);
    await waitFor(() => expect(invalid(street)).toBe("true"));
    // the field links its message in a render after it turns invalid
    await waitFor(() => expect(errorOf(street)).toBe(t.required));
    await waitFor(() =>
      expect(errorOf(screen.getByLabelText(t.locationDescription))).toBe(
        t.required
      )
    );
    expect(invalid(titleInput())).toBe("true");
    await waitFor(() => expect(errorOf(titleInput())).toBe(t.required));
    expect(invalid(website)).not.toBe("true");
  });

  it("the terms checkbox toggles through its label", async () => {
    await renderApp({ Component: LocationForm, locale: l });
    const terms = screen.getByLabelText(t.tAndC) as HTMLInputElement;
    expect(terms.required).toBe(true);
    clickLabelOf(terms);
    expect(terms.checked).toBe(true);
    clickLabelOf(terms);
    expect(terms.checked).toBe(false);
  });
});
