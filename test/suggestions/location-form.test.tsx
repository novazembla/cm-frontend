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

import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";

const Form = () => <ModuleComponentSuggestLocation />;

type Labels = Record<string, RegExp | string>;

const LABELS: Record<Locale, Labels> = {
  en: {
    title: /^Name of location/,
    description: /^Description in English/,
    descriptionOther: /^Description in German/,
    street: /^Street/,
    houseNumber: /^House number/,
    postCode: /^Post code/,
    city: /^City/,
    phone: /^Phone number/,
    email1: /^Email address/,
    website: /^Website/,
    facebook: /^Facebook/,
    bluesky: /^Bluesky/,
    name: /^Your name/,
    email: /^Your email address/,
    comments: /^Further comments/,
    tAndC: /I accept the terms and conditions/,
    owner: /legally responsible/,
    submit: "Submit suggestion",
  },
  de: {
    title: /^Name des Ortes/,
    description: /^Deutsche Kurzbeschreibung/,
    descriptionOther: /^Englische Kurzbeschreibung/,
    street: /^Straße/,
    houseNumber: /^Hausnummer/,
    postCode: /^Postleitzahl/,
    city: /^Stadt/,
    phone: /^Telefonnummer/,
    email1: /^Emailadresse/,
    website: /^Webseite/,
    facebook: /^Facebook/,
    bluesky: /^Bluesky/,
    name: /^Ihr Name/,
    email: /^Ihre Emailadresse/,
    comments: /^Weitere Anmerkungen/,
    tAndC: /Datenverarbeitung/,
    owner: /Richtigkeit/,
    submit: "Vorschlag abschicken",
  },
};

const MESSAGES = {
  en: {
    required: "This field is required",
    postcode: "Please provide a valid postcode",
    url: "This field must be a valid URL",
    email: "This field must be a valid email address",
    tAndC: "Please confirm our terms and conditions",
    writeError:
      "We could unfortunately not save your suggestion at the moment. Please try again later.",
    success: "Thank you! Your suggestion has been successfully submitted",
  },
  de: {
    required: "Bitte füllen Sie dieses Feld aus",
    postcode: "Bitte geben Sie Ihre Postleitzahl an",
    url: "Dieses Feld muss eine gültige URL sein",
    email: "Dieses Feld muss eine gültige E-Mail-Adresse sein",
    tAndC: "Bitte stimmen Sie zu",
  },
} as const;

const label = (locale: Locale, key: string) => LABELS[locale][key];
// The title input is found by name.
const field = (locale: Locale, key: string): HTMLElement =>
  key === "title"
    ? (document.querySelector('input[name="title"]') as HTMLElement)
    : screen.getByLabelText(label(locale, key));
const submit = (locale: Locale) =>
  fireEvent.click(
    screen.getByRole("button", { name: LABELS[locale].submit as string })
  );

const fillRequired = (locale: Locale) => {
  fireEvent.change(field(locale, "title"), {
    target: { value: "Café Mitte & Co" },
  });
  typeInto(label(locale, "description"), "Line one\n\nLine two\nline three");
  typeInto(label(locale, "street"), "Siegfriedstr.");
  typeInto(label(locale, "houseNumber"), "11");
  typeInto(label(locale, "postCode"), "10365");
  typeInto(label(locale, "name"), "Ada Example");
  typeInto(label(locale, "email"), "ada@example.com");
  fireEvent.click(field(locale, "tAndC"));
};

const taxonomySettings = {
  ...frontendSettings,
  taxMapping: {
    typeOfInstitution: 1,
    targetAudience: 2,
    typeOfOrganisation: 3,
    accessibility: 4,
  },
  taxonomies: [
    {
      id: 1,
      name: { de: "Art", en: "Kind" },
      slug: "k",
      terms: [{ id: 11, name: { de: "Museum", en: "Museum" } }],
    },
    {
      id: 2,
      name: { de: "Z", en: "Audience" },
      slug: "a",
      terms: [{ id: 21, name: { de: "Kinder", en: "Kids" } }],
    },
    {
      id: 3,
      name: { de: "O", en: "Org" },
      slug: "o",
      terms: [{ id: 31, name: { de: "Verein", en: "Club" } }],
    },
    {
      id: 4,
      name: { de: "B", en: "Access" },
      slug: "b",
      terms: [{ id: 41, name: { de: "Rampe", en: "Ramp" } }],
    },
  ],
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
  "location form validation (%s)",
  (locale) => {
    const m = MESSAGES[locale];

    it("shows the required messages of an empty submit under each field", async () => {
      await renderApp({ Component: Form, locale });
      submit(locale);

      await waitFor(() =>
        expect(errorOf(field(locale, "title"))).toBe(m.required)
      );
      for (const key of [
        "title",
        "description",
        "street",
        "houseNumber",
        "name",
      ]) {
        expect(errorOf(field(locale, key)), key).toBe(m.required);
      }
      expect(errorOf(field(locale, "postCode"))).toBe(m.postcode);
      expect(errorOf(field(locale, "email"))).toBe(m.required);
      expect(errorOf(field(locale, "tAndC"))).toBe(m.tAndC);
      // optional fields and the pre-filled city stay quiet
      for (const key of [
        "descriptionOther",
        "city",
        "phone",
        "email1",
        "website",
        "comments",
      ]) {
        expect(errorOf(field(locale, key)), key).toBe("");
      }
      expect(mutationSpy).not.toHaveBeenCalled();
    });

    it("shows format messages for email and URL fields, not the required message", async () => {
      await renderApp({ Component: Form, locale });
      typeInto(label(locale, "email1"), "not-an-email");
      typeInto(label(locale, "website"), "not a url");
      typeInto(label(locale, "email"), "also-not");
      typeInto(label(locale, "postCode"), "12a45");
      submit(locale);

      await waitFor(() =>
        expect(errorOf(field(locale, "website"))).toBe(m.url)
      );
      expect(errorOf(field(locale, "email1"))).toBe(m.email);
      expect(errorOf(field(locale, "email"))).toBe(m.email);
      expect(errorOf(field(locale, "postCode"))).toBe(m.postcode);
    });

    it("scrolls the first invalid field into view after a failed submit", async () => {
      await renderApp({ Component: Form, locale });
      submit(locale);

      await waitFor(() => expect(scrollSpy).toHaveBeenCalled());
      const target = scrollSpy.mock.contexts[
        scrollSpy.mock.contexts.length - 1
      ] as HTMLElement;
      expect(target).toBe(field(locale, "title"));
    });

    it("clears the message of a field once it is corrected", async () => {
      await renderApp({ Component: Form, locale });
      submit(locale);
      await waitFor(() =>
        expect(errorOf(field(locale, "title"))).toBe(m.required)
      );

      fireEvent.change(field(locale, "title"), { target: { value: "Café" } });
      await waitFor(() => expect(errorOf(field(locale, "title"))).toBe(""));
    });
  }
);

describe.each(["de", "en"] as const)(
  "location form: the Bluesky link (%s)",
  (locale) => {
    it("asks for a Bluesky link and not for a Twitter link", async () => {
      await renderApp({ Component: Form, locale });
      const input = field(locale, "bluesky") as HTMLInputElement;
      expect(input.name).toBe("bluesky");
      expect(input.id).toBe("bluesky");
      expect(screen.queryByLabelText(/Twitter/)).toBeNull();
      expect(document.querySelector('[name="twitter"]')).toBeNull();
    });

    it("refuses a Bluesky value that is not a URL, and accepts any URL", async () => {
      await renderApp({ Component: Form, locale });
      typeInto(label(locale, "bluesky"), "not a url");
      submit(locale);
      await waitFor(() =>
        expect(errorOf(field(locale, "bluesky"))).toBe(MESSAGES[locale].url)
      );
      expect(mutationSpy).not.toHaveBeenCalled();

      typeInto(
        label(locale, "bluesky"),
        "https://bsky.app/profile/venue.example.org"
      );
      await waitFor(() => expect(errorOf(field(locale, "bluesky"))).toBe(""));
    });

    it("sends the value as socialMedia.bluesky and no twitter key", async () => {
      mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
      await renderApp({ Component: Form, locale });
      fillRequired(locale);
      typeInto(
        label(locale, "bluesky"),
        "https://bsky.app/profile/venue.example.org"
      );
      submit(locale);

      await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
      expect(lastData().socialMedia.bluesky).toBe(
        "https://bsky.app/profile/venue.example.org"
      );
      expect(Object.keys(lastData().socialMedia).sort()).toEqual([
        "bluesky",
        "facebook",
        "instagram",
        "website",
        "youtube",
      ]);
    });
  }
);

describe("location form: title label", () => {
  it.each([
    ["de", "Name des Ortes"],
    ["en", "Name of location"],
  ] as const)(
    "labels the title input with its own label (%s)",
    async (locale, text) => {
      await renderApp({ Component: Form, locale });
      const input = field(locale, "title") as HTMLInputElement;
      const labels = Array.from(input.labels ?? [])
        .map((l) => l.textContent)
        .join(" | ");
      expect(labels).toContain(text);
    }
  );
});

describe("location form submit payload", () => {
  it("sends the exact values for an English page", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
    await renderApp({ Component: Form, locale: "en" });
    fillRequired("en");
    typeInto(label("en", "descriptionOther"), "Deutsche Zeile");
    typeInto(label("en", "email1"), "info@example.com");
    typeInto(label("en", "website"), "https://example.com");
    typeInto(label("en", "facebook"), "https://facebook.com/x");
    typeInto(label("en", "comments"), "Hello");
    fireEvent.click(field("en", "owner"));
    submit("en");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    const now = PINNED.getTime();
    expect(lastData()).toEqual({
      title: { en: "Café Mitte & Co", de: "Café Mitte & Co" },
      slug: {
        en: `cafe-mitte-co-${now}`,
        de: `cafe-mitte-co-de-${now}`,
      },
      description: {
        en: "<p>Line one</p><p>Line two<br>line three</p>",
        de: "<p>Deutsche Zeile</p>",
      },
      terms: { connect: [] },
      address: {
        co: "",
        street2: "",
        postCode: "10365",
        street1: "Siegfriedstr.",
        houseNumber: "11",
        city: "Berlin",
      },
      contactInfo: { email2: "", phone2: "", email1: "info@example.com" },
      socialMedia: {
        facebook: "https://facebook.com/x",
        website: "https://example.com",
        bluesky: "",
        instagram: "",
        youtube: "",
      },
      meta: {
        suggestionSubmittersName: "Ada Example",
        suggestionSubmittersEmail: "ada@example.com",
        suggestionComments: "Hello",
        suggestionTandC: true,
        suggestionIsOwner: true,
        suggestionImageRightsConfirmation: false,
      },
    });
  });

  it("sends the German text under de and the other language under en on a German page", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
    await renderApp({ Component: Form, locale: "de" });
    fillRequired("de");
    typeInto(label("de", "descriptionOther"), "English line");
    submit("de");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    const now = PINNED.getTime();
    const data = lastData();
    expect(data.title).toEqual({
      de: "Café Mitte & Co",
      en: "Café Mitte & Co",
    });
    expect(data.slug).toEqual({
      de: `cafe-mitte-co-${now}`,
      en: `cafe-mitte-co-en-${now}`,
    });
    expect(data.description).toEqual({
      de: "<p>Line one</p><p>Line two<br>line three</p>",
      en: "<p>English line</p>",
    });
    expect(data.meta.suggestionIsOwner).toBe(false);
  });

  it("sends the selected taxonomy terms as numeric ids", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
    await renderApp({
      Component: Form,
      locale: "en",
      pageProps: { frontendSettings: taxonomySettings },
    });
    fillRequired("en");
    fireEvent.click(screen.getByRole("checkbox", { name: "Museum" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Ramp" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Kids" }));
    submit("en");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().terms).toEqual({
      connect: [{ id: 11 }, { id: 21 }, { id: 41 }],
    });
  });

  it("sends the phone number the visitor typed", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
    await renderApp({ Component: Form, locale: "en" });
    fillRequired("en");
    typeInto(label("en", "phone"), "030/1234567");
    submit("en");

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().contactInfo.phone1).toBe("030/1234567");
  });
});

describe("location form after submit", () => {
  it("shows the thank-you text and removes the form when the API returns an id", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: { id: "5" } } });
    await renderApp({ Component: Form, locale: "en" });
    fillRequired("en");
    submit("en");

    expect(await screen.findByText(MESSAGES.en.success)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Submit suggestion" })
    ).toBeNull();
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: "smooth",
    });
  });

  it("shows the write error and keeps the entered values when the mutation rejects", async () => {
    mutationSpy.mockRejectedValue(new Error("boom"));
    await renderApp({ Component: Form, locale: "en" });
    fillRequired("en");
    submit("en");

    expect(await screen.findByText(MESSAGES.en.writeError)).toBeTruthy();
    expect((field("en", "title") as HTMLInputElement).value).toBe(
      "Café Mitte & Co"
    );
    expect(screen.queryByText(MESSAGES.en.success)).toBeNull();
  });

  it("shows the write error when the answer carries no id", async () => {
    mutationSpy.mockResolvedValue({ data: { suggestion: null } });
    await renderApp({ Component: Form, locale: "de" });
    fillRequired("de");
    submit("de");

    expect(
      await screen.findByText(
        "Entschuldigung, wir konnten leider Ihren Ortsvorschlag nicht speichern. Bitte versuchen Sie es zu einem späteren Zeitpunkt noch einmal."
      )
    ).toBeTruthy();
  });
});
