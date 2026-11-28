import type { Page } from "@playwright/test";
import { expect } from "../fixtures";

export { declineTracking } from "../shell/helpers";
export { bandOf } from "../fixtures/bands";

// What the two suggestion forms share in the page tests: routes, the few texts of both languages, and the upload field.

export type Lang = "de" | "en";
export type Form = "location" | "event";

export const PATH: Record<Form, Record<Lang, string>> = {
  location: { de: "/ort-vorschlagen", en: "/en/suggest-a-location" },
  event: {
    de: "/veranstaltung-vorschlagen",
    en: "/en/veranstaltung-vorschlagen",
  }, // the event form has no English route name
};

export const TEXT = {
  de: {
    submit: "Vorschlag abschicken",
    unsaved:
      "Offenbar haben Sie Änderungen nicht gespeichert. Verlassen ohne zu speichern?",
    prompt:
      "Hier ein Bild hinziehen und fallen lassen oder klicken Sie um eine Bilddatei auszuwählen.",
    processing: "Bild wird auf dem Server verarbeitet",
  },
  en: {
    submit: "Submit suggestion",
    unsaved: "It looks like you've unsaved changes. Leave without saving?",
    prompt: "Drag & drop an image here, or click to select one",
    processing: "Processing image",
  },
} as const;

/** Label texts as patterns (a required field adds a marker to its label). */
export const LABEL = {
  de: {
    alt: /^Kurze Bildbeschreibung/,
    credits: /^Urheberrechtsinformation/,
    rights: /Bildrechte bei Ihnen liegen,/,
  },
  en: {
    alt: /^Image description/,
    credits: /^Image credits/,
    rights: /uploaded image can be used freely/,
  },
} as const;

/** The title input shares its id with the page heading, so its label does not reach it: found by name. */
export const titleInput = (page: Page) => page.locator('input[name="title"]');

/** A switch is a label around a visually hidden checkbox: click the label, then check the box. */
export async function turnOn(page: Page, label: RegExp) {
  await page.locator("label").filter({ hasText: label }).click();
  await expect(page.getByRole("checkbox", { name: label })).toBeChecked();
}

/** The form is there once its submit button is (the layout draws its children after the fonts are ready). */
export async function openForm(page: Page, form: Form, lang: Lang) {
  await page.goto(PATH[form][lang]);
  await expect(
    page.getByRole("button", { name: TEXT[lang].submit, exact: true })
  ).toBeVisible();
}

/** A generated file the upload field accepts: `bytes` long, PNG by type. */
export const imageFile = (
  bytes = 120 * 1024,
  name = "mural.png",
  mimeType = "image/png"
) => ({
  name,
  mimeType,
  buffer: Buffer.alloc(bytes, 7),
});

/** The file input of the image field (a hidden input the dropzone owns). */
export const fileInput = (page: Page) => page.locator('input[type="file"]');

export const UPLOAD = "POST /suggestionImage";
