import { describe, expect, it } from "vitest";
import { string, type ValidationError } from "yup";
import { renderApp, type Locale } from "../support/renderApp";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { SuggestionSchema } from "~/components/modules/suggest-location.schema";
import { EventSuggestionSchema } from "~/components/modules/suggest-event.schema";
import { SearchFormSchema } from "~/components/app/QuickSearchForm.schema";

// The default messages of the validation library are set once in config/index.ts (setLocale, texts in
// config/translations.ts); the forms translate the message object the way TextErrorMessage does. This pins what a
// visitor reads for each default the forms use: required, email, url, max and min, in both languages.
// The forms must have loaded the config: the schemas come from the forms' schema files, which import it.
import "~/config";

let translate: (key: string, values?: object) => string = () => "";
const Probe = () => {
  translate = useAppTranslations().t as typeof translate;
  return null;
};

/** The text a visitor reads under a field whose schema refuses `value`. */
async function messageOf(
  locale: Locale,
  schema: { validate: (v: unknown) => Promise<unknown> },
  value: unknown
) {
  await renderApp({ Component: Probe, locale });
  try {
    await schema.validate(value);
  } catch (error) {
    const message = (error as ValidationError).message as unknown as
      | { key: string; values: object }
      | string;
    return typeof message === "string"
      ? message
      : translate(message.key, message.values);
  }
  return "(accepted)";
}

const TEXTS = {
  de: {
    required: "Bitte füllen Sie dieses Feld aus",
    email: "Dieses Feld muss eine gültige E-Mail-Adresse sein",
    url: "Dieses Feld muss eine gültige URL sein",
    max: "Dieses Feld darf maximal 5 Zeichen lang sein",
    min: "Dieses Feld muss mindestens 3 Zeichen lang sein",
  },
  en: {
    required: "This field is required",
    email: "This field must be a valid email address",
    url: "This field must be a valid URL",
    max: "This field must be at most 5 characters long",
    min: "This field must be at least 3 characters long",
  },
} as const;

describe.each(["de", "en"] as const)(
  "default validation messages (%s)",
  (locale) => {
    const m = TEXTS[locale];

    it("required", async () => {
      expect(await messageOf(locale, string().required(), "")).toBe(m.required);
    });

    it("email", async () => {
      expect(await messageOf(locale, string().email(), "no email")).toBe(
        m.email
      );
    });

    it("url", async () => {
      expect(await messageOf(locale, string().url(), "no url")).toBe(m.url);
    });

    it("max", async () => {
      expect(await messageOf(locale, string().max(5), "123456")).toBe(m.max);
    });

    it("min", async () => {
      expect(await messageOf(locale, string().min(3), "ab")).toBe(m.min);
    });

    it("the quick search keyword of two letters gets the min message", async () => {
      expect(await messageOf(locale, SearchFormSchema, { search: "ab" })).toBe(
        m.min
      );
    });
  }
);

describe("the form schemas carry the defaults", () => {
  it("the location schema refuses a bad email and URL with the default texts", async () => {
    const result = await Promise.allSettled([
      SuggestionSchema.validateAt("email1", { email1: "x" }),
      SuggestionSchema.validateAt("website", { website: "x" }),
    ]);
    expect(result.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect((result[0] as PromiseRejectedResult).reason.message).toMatchObject({
      key: "validation.string.email",
      values: { path: "email1" },
    });
    expect((result[1] as PromiseRejectedResult).reason.message).toMatchObject({
      key: "validation.string.url",
    });
  });

  it("the event schema has a longest description of 2000 characters", async () => {
    await expect(
      EventSuggestionSchema.validateAt("description", {
        description: "x".repeat(2000),
      })
    ).resolves.toBeDefined();
    await expect(
      EventSuggestionSchema.validateAt("description", {
        description: "x".repeat(2001),
      })
    ).rejects.toBeDefined();
  });
});
