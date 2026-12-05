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

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";
import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";

// Edge values of the two suggestion forms that the validation library decides: the post code (digits, kept as
// typed), empty optional fields, and the verdict on a few email addresses. The field messages in general are in
// location-form.test.tsx and event-form.test.tsx; the texts of the default messages are in validation-defaults.test.tsx.
const LocationForm = () => <ModuleComponentSuggestLocation />;
const EventForm = () => <ModuleComponentSuggestEvent />;

const LOC = {
  de: {
    description: /^Deutsche Kurzbeschreibung/,
    street: /^Straße/,
    houseNumber: /^Hausnummer/,
    postCode: /^Postleitzahl/,
    email1: /^Emailadresse/,
    website: /^Webseite/,
    name: /^Ihr Name/,
    email: /^Ihre Emailadresse/,
    tAndC: /Datenverarbeitung/,
    submit: "Vorschlag abschicken",
    postcodeMessage: "Bitte geben Sie Ihre Postleitzahl an",
    emailMessage: "Dieses Feld muss eine gültige E-Mail-Adresse sein",
  },
  en: {
    description: /^Description in English/,
    street: /^Street/,
    houseNumber: /^House number/,
    postCode: /^Post code/,
    email1: /^Email address/,
    website: /^Website/,
    name: /^Your name/,
    email: /^Your email address/,
    tAndC: /I accept the terms and conditions/,
    submit: "Submit suggestion",
    postcodeMessage: "Please provide a valid postcode",
    emailMessage: "This field must be a valid email address",
  },
} as const;

const EV = {
  de: {
    description: /^Beschreibung/,
    free: /kostenfrei/,
    street: /^Straße/,
    houseNumber: /^Hausnummer/,
    postCode: /^Postleitzahl/,
    website: /^Webseite/,
    facebook: /^Facebook/,
    name: /^Ihr Name/,
    email: /^Ihre Emailadresse/,
    tAndC: /Datenverarbeitung/,
    submit: "Vorschlag abschicken",
    emailMessage: "Dieses Feld muss eine gültige E-Mail-Adresse sein",
  },
  en: {
    description: /^Description/,
    free: /The event is free/,
    street: /^Street/,
    houseNumber: /^House number/,
    postCode: /^Post code/,
    website: /^Website/,
    facebook: /^Facebook/,
    name: /^Your name/,
    email: /^Your email address/,
    tAndC: /I accept the terms and conditions/,
    submit: "Submit suggestion",
    emailMessage: "This field must be a valid email address",
  },
} as const;

const titleInput = () =>
  document.querySelector('input[name="title"]') as HTMLElement;
const by = (label: RegExp) => screen.getByLabelText(label);

const fillLocation = (
  l: Locale,
  overrides: Partial<
    Record<"postCode" | "email" | "email1" | "website", string>
  > = {}
) => {
  const m = LOC[l];
  fireEvent.change(titleInput(), { target: { value: "Café Mitte" } });
  typeInto(m.description, "Eine Zeile");
  typeInto(m.street, "Siegfriedstr.");
  typeInto(m.houseNumber, "11");
  typeInto(m.postCode, overrides.postCode ?? "10365");
  typeInto(m.name, "Ada Example");
  typeInto(m.email, overrides.email ?? "ada@example.com");
  if (overrides.email1 !== undefined) typeInto(m.email1, overrides.email1);
  if (overrides.website !== undefined) typeInto(m.website, overrides.website);
  fireEvent.click(by(m.tAndC));
};
const fillEvent = (
  l: Locale,
  overrides: Partial<Record<"email" | "website" | "facebook", string>> = {}
) => {
  const m = EV[l];
  fireEvent.change(titleInput(), { target: { value: "Sommerfest" } });
  typeInto(m.description, "Text");
  fireEvent.click(by(m.free));
  typeInto(m.street, "Siegfriedstr.");
  typeInto(m.houseNumber, "11");
  typeInto(m.postCode, "10365");
  typeInto(m.name, "Ada Example");
  typeInto(m.email, overrides.email ?? "ada@example.com");
  if (overrides.website !== undefined) typeInto(m.website, overrides.website);
  if (overrides.facebook !== undefined)
    typeInto(m.facebook, overrides.facebook);
  fireEvent.click(by(m.tAndC));
};
const submit = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  installBrowserStubs();
  mutationSpy.mockResolvedValue({
    data: { suggestion: { id: "5" }, eventSuggestion: { id: "9" } },
  });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(PINNED);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("location form: post code", () => {
  it.each([
    ["de", ""],
    ["en", ""],
  ] as const)(
    "(%s) an empty post code is refused with the post code message and nothing is sent",
    async (l, value) => {
      await renderApp({ Component: LocationForm, locale: l });
      fillLocation(l, { postCode: value });
      submit(LOC[l].submit);

      await waitFor(() =>
        expect(errorOf(by(LOC[l].postCode))).toBe(LOC[l].postcodeMessage)
      );
      expect(mutationSpy).not.toHaveBeenCalled();
    }
  );

  it("a five-digit post code goes to the API as the same text", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    fillLocation("de", { postCode: "10365" });
    submit(LOC.de.submit);

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().address.postCode).toBe("10365");
  });

  it.each(["0123", "12 345"])(
    "the value %j is accepted, and the post code is sent as a text",
    async (value) => {
      await renderApp({ Component: LocationForm, locale: "de" });
      fillLocation("de", { postCode: value });
      submit(LOC.de.submit);

      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      expect(typeof lastData().address.postCode).toBe("string");
    }
  );

  it("the blank inside a post code is dropped before it is sent", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    fillLocation("de", { postCode: "12 345" });
    submit(LOC.de.submit);

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().address.postCode).toBe("12345");
  });

  it("sends a post code with a leading zero as typed", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    fillLocation("de", { postCode: "01067" });
    submit(LOC.de.submit);

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().address.postCode).toBe("01067");
  });
});

describe("suggestion forms: optional email and URL fields", () => {
  it("the location form accepts an empty optional email and URL and sends them empty", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    fillLocation("de", { email1: "", website: "" });
    submit(LOC.de.submit);

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().contactInfo.email1).toBe("");
    expect(lastData().socialMedia.website).toBe("");
  });

  it("the event form accepts an empty optional URL and sends it empty", async () => {
    await renderApp({ Component: EventForm, locale: "de" });
    fillEvent("de", { website: "", facebook: "" });
    submit(EV.de.submit);

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().socialMedia.website).toBe("");
    expect(lastData().socialMedia.facebook).toBe("");
  });

  it("an optional field that was filled and is emptied again is accepted", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    fillLocation("de", { email1: "not-an-email", website: "no url" });
    typeInto(LOC.de.email1, "");
    typeInto(LOC.de.website, "");
    submit(LOC.de.submit);

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().contactInfo.email1).toBe("");
    expect(lastData().socialMedia.website).toBe("");
  });
});

describe("suggestion forms: the verdict on email addresses", () => {
  it("an address with a plus tag is accepted in both forms", async () => {
    await renderApp({ Component: LocationForm, locale: "de" });
    fillLocation("de", {
      email: "ada+tag@example.com",
      email1: "info+tag@example.com",
    });
    submit(LOC.de.submit);
    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().meta.suggestionSubmittersEmail).toBe(
      "ada+tag@example.com"
    );
    expect(lastData().contactInfo.email1).toBe("info+tag@example.com");
  });

  it("the event form accepts an address with a plus tag", async () => {
    await renderApp({ Component: EventForm, locale: "de" });
    fillEvent("de", { email: "ada+tag@example.com" });
    submit(EV.de.submit);
    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().meta.suggestionSubmittersEmail).toBe(
      "ada+tag@example.com"
    );
  });

  it.each([
    ".ada@example.com",
    "ada.@example.com",
    "a..b@example.com",
    "ada@localhost",
  ])(
    "the location form accepts %s as typed, in both address fields",
    async (address) => {
      await renderApp({ Component: LocationForm, locale: "de" });
      fillLocation("de", { email: address, email1: address });
      submit(LOC.de.submit);
      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      expect(lastData().meta.suggestionSubmittersEmail).toBe(address);
      expect(lastData().contactInfo.email1).toBe(address);
    }
  );

  it.each([
    ".ada@example.com",
    "ada.@example.com",
    "a..b@example.com",
    "ada@localhost",
  ])("the event form accepts %s as typed", async (address) => {
    await renderApp({ Component: EventForm, locale: "de" });
    fillEvent("de", { email: address });
    submit(EV.de.submit);
    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().meta.suggestionSubmittersEmail).toBe(address);
  });

  it.each([
    "abc",
    "ada@",
    "@example.com",
    "a b@example.com",
    "ada@exa mple.com",
    "äda@example.com",
    "ada@exa_mple.com",
  ])(
    "the location form refuses %s in both address fields, in both languages",
    async (address) => {
      for (const l of ["de", "en"] as const) {
        mutationSpy.mockClear();
        const view = await renderApp({ Component: LocationForm, locale: l });
        fillLocation(l, { email: address, email1: address });
        submit(LOC[l].submit);
        await waitFor(() =>
          expect(errorOf(by(LOC[l].email))).toBe(LOC[l].emailMessage)
        );
        expect(errorOf(by(LOC[l].email1))).toBe(LOC[l].emailMessage);
        expect(mutationSpy).not.toHaveBeenCalled();
        view.unmount();
      }
    }
  );

  it.each([
    "abc",
    "ada@",
    "@example.com",
    "a b@example.com",
    "ada@exa mple.com",
    "äda@example.com",
    "ada@exa_mple.com",
  ])("the event form refuses %s, in both languages", async (address) => {
    for (const l of ["de", "en"] as const) {
      mutationSpy.mockClear();
      const view = await renderApp({ Component: EventForm, locale: l });
      fillEvent(l, { email: address });
      submit(EV[l].submit);
      await waitFor(() =>
        expect(errorOf(by(EV[l].email))).toBe(EV[l].emailMessage)
      );
      expect(mutationSpy).not.toHaveBeenCalled();
      view.unmount();
    }
  });
});
