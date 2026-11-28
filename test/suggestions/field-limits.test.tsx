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

// The length rules of the suggestion forms: the descriptions take 2000 characters and show a counter and the event's
// directions the same, the event's organiser is capped at 500 characters by the field and shows none. (That the browser really stops
// typing and pasting at the cap is the browser's own work: here the cap is read from the field.)

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";
import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";
import { must } from "../support/must";

const EventForm = () => <ModuleComponentSuggestEvent />;
const LocationForm = () => <ModuleComponentSuggestLocation />;

const T = {
  en: {
    counter: (n: number, max: number) => `${n}/${max} characters`,
    max: (n: number) => `This field must be at most ${n} characters long`,
    submit: "Submit suggestion",
    locDescription: /^Description in English/,
    locDescriptionOther: /^Description in German/,
    locComments: /^Further comments/,
    eventDescription: /^Description/,
    organiser: /^Organiser/,
    street: /^Street/,
    houseNumber: /^House number/,
    postCode: /^Post code/,
    comments: /^Further comments/,
  },
  de: {
    counter: (n: number, max: number) => `${n}/${max} Zeichen`,
    max: (n: number) => `Dieses Feld darf maximal ${n} Zeichen lang sein`,
    submit: "Vorschlag abschicken",
    locDescription: /^Deutsche Kurzbeschreibung/,
    locDescriptionOther: /^Englische Kurzbeschreibung/,
    locComments: /^Weitere Anmerkungen/,
    eventDescription: /^Beschreibung/,
    organiser: /^Veranstalter/,
    street: /^Straße/,
    houseNumber: /^Hausnummer/,
    postCode: /^Postleitzahl/,
    comments: /^Weitere Anmerkungen/,
  },
} as const;

const submit = (l: Locale) =>
  fireEvent.click(screen.getByRole("button", { name: T[l].submit }));

/** The counter a field points to through aria-describedby (a text that is not the error text). */
const counterOf = (el: HTMLElement): HTMLElement | null => {
  const ids = (el.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const nodes = ids
    .map((id) => document.getElementById(id))
    .filter((n): n is HTMLElement => !!n);
  return (
    nodes.find((n) => n.getAttribute("data-part") !== "error-text") ?? null
  );
};

const fillLocation = (l: Locale) => {
  fireEvent.change(
    document.querySelector('input[name="title"]') as HTMLElement,
    { target: { value: "Café Mitte" } }
  );
  const byLabel = (re: RegExp) => screen.getByLabelText(re);
  const text: Record<Locale, Record<string, RegExp>> = {
    en: {
      street: /^Street/,
      nr: /^House number/,
      plz: /^Post code/,
      name: /^Your name/,
      email: /^Your email address/,
      tc: /I accept the terms and conditions/,
    },
    de: {
      street: /^Straße/,
      nr: /^Hausnummer/,
      plz: /^Postleitzahl/,
      name: /^Ihr Name/,
      email: /^Ihre Emailadresse/,
      tc: /Datenverarbeitung/,
    },
  };
  typeInto(T[l].locDescription, "Kurz");
  typeInto(text[l].street, "Siegfriedstr.");
  typeInto(text[l].nr, "11");
  typeInto(text[l].plz, "10365");
  typeInto(text[l].name, "Ada Example");
  typeInto(text[l].email, "ada@example.com");
  fireEvent.click(byLabel(text[l].tc));
};

const fillEvent = (l: Locale) => {
  fireEvent.change(
    document.querySelector('input[name="title"]') as HTMLElement,
    { target: { value: "Sommerfest" } }
  );
  const text: Record<Locale, Record<string, RegExp>> = {
    en: {
      free: /The event is free/,
      name: /^Your name/,
      email: /^Your email address/,
      tc: /I accept the terms and conditions/,
    },
    de: {
      free: /kostenfrei/,
      name: /^Ihr Name/,
      email: /^Ihre Emailadresse/,
      tc: /Datenverarbeitung/,
    },
  };
  typeInto(T[l].eventDescription, "Kurz");
  fireEvent.click(screen.getByLabelText(text[l].free));
  typeInto(T[l].street, "Siegfriedstr.");
  typeInto(T[l].houseNumber, "11");
  typeInto(T[l].postCode, "10365");
  typeInto(text[l].name, "Ada Example");
  typeInto(text[l].email, "ada@example.com");
  fireEvent.click(screen.getByLabelText(text[l].tc));
};

beforeEach(() => {
  installBrowserStubs();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(PINNED);
});
afterEach(() => {
  vi.useRealTimers();
});

describe.each(["de", "en"] as const)(
  "suggestion forms: description limit and counter (%s)",
  (l) => {
    const t = T[l];
    const cases = [
      ["venue description", LocationForm, t.locDescription],
      [
        "venue second-language description",
        LocationForm,
        t.locDescriptionOther,
      ],
      ["event description", EventForm, t.eventDescription],
    ] as const;

    it.each(cases)(
      "%s: shows 0/2000, counts as one types, has no native cap",
      async (_name, Component, label) => {
        await renderApp({ Component, locale: l });
        const field = screen.getByLabelText(label) as HTMLTextAreaElement;
        expect(counterOf(field)?.textContent).toBe(t.counter(0, 2000));
        expect(field.hasAttribute("maxlength")).toBe(false);

        typeInto(label, "Hallo Welt");
        expect(counterOf(field)?.textContent).toBe(t.counter(10, 2000));
      }
    );

    it.each(cases)(
      "%s: the counter turns red above the limit and is no live region",
      async (_name, Component, label) => {
        await renderApp({ Component, locale: l });
        const field = screen.getByLabelText(label) as HTMLTextAreaElement;

        typeInto(label, "x".repeat(2000));
        const within = must(counterOf(field));
        expect(
          within
            .querySelector("[data-over-limit]")
            ?.getAttribute("data-over-limit")
        ).toBe("false");

        typeInto(label, "x".repeat(2001));
        const over = must(counterOf(field));
        expect(over.textContent).toBe(t.counter(2001, 2000));
        expect(
          over
            .querySelector("[data-over-limit]")
            ?.getAttribute("data-over-limit")
        ).toBe("true");
        expect(over.closest("[aria-live]")).toBeNull();
        expect(over.hasAttribute("aria-live")).toBe(false);
      }
    );

    it.each(cases)(
      "%s: the counter is plain text inside the field's frame, with no background",
      async (_name, Component, label) => {
        await renderApp({ Component, locale: l });
        const field = screen.getByLabelText(label) as HTMLTextAreaElement;
        const counter = must(counterOf(field));
        // the counter and the textarea share one wrapper (the frame the counter sits in), and no click is caught by it
        const frame = must(field.parentElement);
        expect(frame.contains(counter)).toBe(true);
        expect(getComputedStyle(counter).position).toBe("absolute");
        expect(getComputedStyle(counter).pointerEvents).toBe("none");
        const text = counter.querySelector("[data-over-limit]") as HTMLElement;
        for (const el of [counter, text]) {
          const background = getComputedStyle(el).backgroundColor;
          expect(["", "transparent", "rgba(0, 0, 0, 0)"]).toContain(background);
        }
      }
    );

    it("the venue description of 2001 characters is refused on submit with the message, 2000 pass", async () => {
      mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
      await renderApp({ Component: LocationForm, locale: l });
      fillLocation(l);
      typeInto(t.locDescription, "x".repeat(2001));
      submit(l);
      await waitFor(() =>
        expect(errorOf(screen.getByLabelText(t.locDescription))).toBe(
          t.max(2000)
        )
      );
      expect(mutationSpy).not.toHaveBeenCalled();

      typeInto(t.locDescription, "x".repeat(2000));
      submit(l);
      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    });

    it("the venue second-language description of 2001 characters is refused on submit, 2000 pass", async () => {
      mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
      await renderApp({ Component: LocationForm, locale: l });
      fillLocation(l);
      typeInto(t.locDescriptionOther, "y".repeat(2001));
      submit(l);
      await waitFor(() =>
        expect(errorOf(screen.getByLabelText(t.locDescriptionOther))).toBe(
          t.max(2000)
        )
      );
      expect(mutationSpy).not.toHaveBeenCalled();

      typeInto(t.locDescriptionOther, "y".repeat(2000));
      submit(l);
      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    });

    it("the event description of 2001 characters is refused on submit with the message, 2000 pass", async () => {
      mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
      await renderApp({ Component: EventForm, locale: l });
      fillEvent(l);
      typeInto(t.eventDescription, "x".repeat(2001));
      submit(l);
      await waitFor(() =>
        expect(errorOf(screen.getByLabelText(t.eventDescription))).toBe(
          t.max(2000)
        )
      );
      expect(mutationSpy).not.toHaveBeenCalled();

      typeInto(t.eventDescription, "x".repeat(2000));
      submit(l);
      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    });

    it("an invalid field keeps both: the error text and the counter describe it", async () => {
      await renderApp({ Component: EventForm, locale: l });
      typeInto(t.eventDescription, "x".repeat(2001));
      submit(l);
      const field = screen.getByLabelText(t.eventDescription);
      await waitFor(() => expect(errorOf(field)).toBe(t.max(2000)));
      expect(counterOf(field)?.textContent).toBe(t.counter(2001, 2000));
      // the error text is named first, the counter last
      const ids = (field.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .filter(Boolean);
      expect(document.getElementById(ids[0])?.textContent).toBe(t.max(2000));
      expect(ids[ids.length - 1]).toMatch(/-counter$/);
    });

    it("a valid description is sent as before", async () => {
      mutationSpy.mockResolvedValue({ data: { eventSuggestion: { id: "9" } } });
      await renderApp({ Component: EventForm, locale: l });
      fillEvent(l);
      typeInto(t.eventDescription, "Eins\n\nZwei");
      submit(l);
      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      expect(lastData().description).toEqual({
        de: "<p>Eins</p><p>Zwei</p>",
        en: "",
      });
    });
  }
);

describe.each(["de", "en"] as const)(
  "event suggestion: organiser (%s)",
  (l) => {
    const t = T[l];

    it.each([["organiser", t.organiser]] as const)(
      "%s: the field itself stops at 500 characters and shows no counter",
      async (_name, label) => {
        await renderApp({ Component: EventForm, locale: l });
        const field = screen.getByLabelText(label) as HTMLTextAreaElement;
        expect(field.maxLength).toBe(500);
        expect(counterOf(field)).toBeNull();
        typeInto(label, "abc");
        expect(
          screen.queryAllByText(/\d+\/\d+ (Zeichen|characters)/)
        ).toHaveLength(2); // only the description and directions counters
        expect(counterOf(field)).toBeNull();
      }
    );

    it.each([["organiser", t.organiser]] as const)(
      "%s: 501 characters set past the cap are refused on submit (the guard behind the cap), 500 pass",
      async (_name, label) => {
        mutationSpy.mockResolvedValue({
          data: { eventSuggestion: { id: "9" } },
        });
        await renderApp({ Component: EventForm, locale: l });
        fillEvent(l);
        typeInto(label, "o".repeat(501));
        submit(l);
        await waitFor(() =>
          expect(errorOf(screen.getByLabelText(label))).toBe(t.max(500))
        );
        expect(mutationSpy).not.toHaveBeenCalled();

        typeInto(label, "o".repeat(500));
        submit(l);
        await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      }
    );

    it("the comment fields keep their behaviour: no counter, no cap", async () => {
      await renderApp({ Component: EventForm, locale: l });
      const field = screen.getByLabelText(t.comments) as HTMLTextAreaElement;
      expect(field.hasAttribute("maxlength")).toBe(false);
      expect(counterOf(field)).toBeNull();
    });
  }
);

describe("venue suggestion: the comment field", () => {
  it("keeps its behaviour: no counter, no cap", async () => {
    await renderApp({ Component: LocationForm, locale: "en" });
    const field = screen.getByLabelText(
      T.en.locComments
    ) as HTMLTextAreaElement;
    expect(field.hasAttribute("maxlength")).toBe(false);
    expect(counterOf(field)).toBeNull();
  });
});
