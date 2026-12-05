import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp, type Locale } from "../support/renderApp";
import {
  PINNED,
  errorOf,
  installBrowserStubs,
  lastData,
  mutationSpy,
  type as typeInto,
} from "./helpers";

// The address of the event suggestion: the four address fields of the venue form (street, house number, post code,
// city) are required and go to the API as `fullAddress`; the optional directions field takes 2000 characters and
// shows the counter of the description fields. The event input has no `address` any more.

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";

const Form = () => <ModuleComponentSuggestEvent />;

const T = {
  en: {
    description: /^Description/,
    street: /^Street/,
    houseNumber: /^House number/,
    postCode: /^Post code/,
    city: /^City/,
    directions: /^Directions/,
    oldAddress: /^Address/,
    free: /The event is free/,
    name: /^Your name/,
    email: /^Your email address/,
    tAndC: /I accept the terms and conditions/,
    submit: "Submit suggestion",
    required: "This field is required",
    postcodeMessage: "Please provide a valid postcode",
    counter: (n: number) => `${n}/2000 characters`,
    max2000: "This field must be at most 2000 characters long",
  },
  de: {
    description: /^Beschreibung/,
    street: /^Straße/,
    houseNumber: /^Hausnummer/,
    postCode: /^Postleitzahl/,
    city: /^Stadt/,
    directions: /^Anfahrt/,
    oldAddress: /^Veranstaltungsort/,
    free: /kostenfrei/,
    name: /^Ihr Name/,
    email: /^Ihre Emailadresse/,
    tAndC: /Datenverarbeitung/,
    submit: "Vorschlag abschicken",
    required: "Bitte füllen Sie dieses Feld aus",
    postcodeMessage: "Bitte geben Sie Ihre Postleitzahl an",
    counter: (n: number) => `${n}/2000 Zeichen`,
    max2000: "Dieses Feld darf maximal 2000 Zeichen lang sein",
  },
} as const;

const submit = (l: Locale) =>
  fireEvent.click(screen.getByRole("button", { name: T[l].submit }));
const title = () =>
  document.querySelector('input[name="title"]') as HTMLInputElement;

const fill = (
  l: Locale,
  o: {
    street?: string;
    houseNumber?: string;
    postCode?: string;
    directions?: string;
  } = {}
) => {
  const m = T[l];
  fireEvent.change(title(), { target: { value: "Sommerfest" } });
  typeInto(m.description, "Kurz");
  fireEvent.click(screen.getByLabelText(m.free));
  typeInto(m.street, o.street ?? "Siegfriedstr.");
  typeInto(m.houseNumber, o.houseNumber ?? "11");
  typeInto(m.postCode, o.postCode ?? "10365");
  if (o.directions !== undefined) typeInto(m.directions, o.directions);
  typeInto(m.name, "Ada Example");
  typeInto(m.email, "ada@example.com");
  fireEvent.click(screen.getByLabelText(m.tAndC));
};

beforeEach(() => {
  installBrowserStubs();
  mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(PINNED);
});
afterEach(() => {
  vi.useRealTimers();
});

describe.each(["de", "en"] as const)(
  "event suggestion: address fields (%s)",
  (l) => {
    const m = T[l];

    it("shows street, house number, post code, city and directions, and no free-text address", async () => {
      await renderApp({ Component: Form, locale: l });
      for (const re of [
        m.street,
        m.houseNumber,
        m.postCode,
        m.city,
        m.directions,
      ]) {
        expect(screen.getByLabelText(re)).toBeTruthy();
      }
      expect(screen.queryByLabelText(m.oldAddress)).toBeNull();
      expect(document.querySelector('[name="address"]')).toBeNull();
    });

    it("pre-fills the city with Berlin, like the venue form", async () => {
      await renderApp({ Component: Form, locale: l });
      expect((screen.getByLabelText(m.city) as HTMLInputElement).value).toBe(
        "Berlin"
      );
    });

    it("requires street, house number and post code, and nothing else of the address", async () => {
      await renderApp({ Component: Form, locale: l });
      submit(l);
      await waitFor(() =>
        expect(errorOf(screen.getByLabelText(m.street))).toBe(m.required)
      );
      expect(errorOf(screen.getByLabelText(m.houseNumber))).toBe(m.required);
      expect(errorOf(screen.getByLabelText(m.postCode))).toBe(
        m.postcodeMessage
      );
      expect(errorOf(screen.getByLabelText(m.city))).toBe("");
      expect(errorOf(screen.getByLabelText(m.directions))).toBe("");
      expect(mutationSpy).not.toHaveBeenCalled();
    });

    it("requires the city once it is emptied", async () => {
      await renderApp({ Component: Form, locale: l });
      fill(l);
      typeInto(m.city, "");
      submit(l);
      await waitFor(() =>
        expect(errorOf(screen.getByLabelText(m.city))).toBe(m.required)
      );
      expect(mutationSpy).not.toHaveBeenCalled();
    });

    it("refuses a post code that is not made of digits", async () => {
      await renderApp({ Component: Form, locale: l });
      fill(l, { postCode: "10A65" });
      submit(l);
      await waitFor(() =>
        expect(errorOf(screen.getByLabelText(m.postCode))).toBe(
          m.postcodeMessage
        )
      );
      expect(mutationSpy).not.toHaveBeenCalled();
    });

    it.each([
      ["10365", "10365"],
      ["01067", "01067"],
      ["12 345", "12345"],
    ])("sends the post code %j as the text %j", async (typed, sent) => {
      await renderApp({ Component: Form, locale: l });
      fill(l, { postCode: typed });
      submit(l);
      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      expect(lastData().fullAddress.postCode).toBe(sent);
      expect(typeof lastData().fullAddress.postCode).toBe("string");
    });

    it("sends fullAddress with the four fields and an empty co, empty directions as a text, and no address", async () => {
      await renderApp({ Component: Form, locale: l });
      fill(l);
      submit(l);
      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      expect(lastData().fullAddress).toEqual({
        co: "",
        street1: "Siegfriedstr.",
        houseNumber: "11",
        postCode: "10365",
        city: "Berlin",
      });
      expect(lastData().directions).toBe("");
      expect("address" in lastData()).toBe(false);
    });

    it("sends the directions as typed", async () => {
      await renderApp({ Component: Form, locale: l });
      fill(l, { directions: "U2 bis Alexanderplatz,\nHinterhof links" });
      submit(l);
      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      expect(lastData().directions).toBe(
        "U2 bis Alexanderplatz,\nHinterhof links"
      );
    });
  }
);

describe.each(["de", "en"] as const)(
  "event suggestion: directions limit and counter (%s)",
  (l) => {
    const m = T[l];

    it("shows the counter, with no native cap", async () => {
      await renderApp({ Component: Form, locale: l });
      const field = screen.getByLabelText(m.directions) as HTMLTextAreaElement;
      const ids = (field.getAttribute("aria-describedby") ?? "")
        .split(/\s+/)
        .filter(Boolean);
      const counter = ids
        .map((id) => document.getElementById(id))
        .find((n) => n && n.getAttribute("data-part") !== "error-text");
      expect(counter?.textContent).toBe(m.counter(0));
      expect(field.hasAttribute("maxlength")).toBe(false);
      typeInto(m.directions, "Hallo");
      expect(counter?.textContent).toBe(m.counter(5));
    });

    it("refuses 2001 characters on submit with the message, 2000 pass", async () => {
      await renderApp({ Component: Form, locale: l });
      fill(l, { directions: "x".repeat(2001) });
      submit(l);
      await waitFor(() =>
        expect(errorOf(screen.getByLabelText(m.directions))).toBe(m.max2000)
      );
      expect(mutationSpy).not.toHaveBeenCalled();

      typeInto(m.directions, "x".repeat(2000));
      submit(l);
      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      expect(lastData().directions).toBe("x".repeat(2000));
    });
  }
);
