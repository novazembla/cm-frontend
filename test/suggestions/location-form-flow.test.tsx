import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { world } from "../fixtures/world";
import {
  PINNED,
  installBrowserStubs,
  mutationSpy,
  type as typeInto,
} from "./helpers";

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";
import { must } from "../support/must";

const Form = () => <ModuleComponentSuggestLocation />;

// What the location form shows with the recorded settings, and what a second try does after a write error.
const settings: any = world.settings;
const termsOf = (
  kind:
    | "typeOfInstitution"
    | "targetAudience"
    | "typeOfOrganisation"
    | "accessibility"
) =>
  settings.taxonomies.find(
    (t: { id: number }) => t.id === Number(settings.taxMapping[kind])
  ).terms as {
    id: number;
    name: { de: string; en: string };
  }[];

beforeEach(() => {
  installBrowserStubs();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(PINNED);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("location form with the recorded settings", () => {
  it("comes with the intro text and one checkbox per term of the four taxonomies", async () => {
    await renderApp({ Component: Form, locale: "de" });
    expect(
      screen.getByText(/Sie kennen einen Kulturort in Lichtenberg/)
    ).toBeTruthy();
    for (const kind of [
      "typeOfInstitution",
      "targetAudience",
      "typeOfOrganisation",
      "accessibility",
    ] as const) {
      for (const term of termsOf(kind).filter(
        (t) => t.id !== settings.eventPlaceTermId
      )) {
        expect(
          screen.getByRole("checkbox", { name: term.name.de }),
          `${kind}: ${term.name.de}`
        ).toBeTruthy();
      }
    }
  });

  it("does not offer the event place term, which stands for events and not for a location", async () => {
    const eventPlace = termsOf("typeOfInstitution").find(
      (t) => t.id === settings.eventPlaceTermId
    );
    expect(eventPlace?.name.de).toBe("Veranstaltungsort");
    await renderApp({ Component: Form, locale: "de" });
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("checkbox", { name: "Veranstaltungsort" })
    ).toBeNull();
    expect(screen.queryByText("Veranstaltungsort")).toBeNull();
  });

  it("the intro text is in English on an English page", async () => {
    await renderApp({ Component: Form, locale: "en" });
    expect(
      screen.getByText(/Do you know a cultural venue in Lichtenberg/)
    ).toBeTruthy();
  });

  it("a second try after a write error sends again and shows the thank-you text", async () => {
    mutationSpy
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({ data: { suggestion: { id: "5" } } });
    await renderApp({ Component: Form, locale: "de" });
    fireEvent.change(must(document.querySelector('input[name="title"]')), {
      target: { value: "Café Mitte" },
    });
    typeInto(/^Deutsche Kurzbeschreibung/, "Text");
    typeInto(/^Straße/, "Weg");
    typeInto(/^Hausnummer/, "1");
    typeInto(/^Postleitzahl/, "10365");
    typeInto(/^Ihr Name/, "Ada");
    typeInto(/^Ihre Emailadresse/, "ada@example.com");
    fireEvent.click(screen.getByLabelText(/Datenverarbeitung/));
    const submit = () =>
      fireEvent.click(
        screen.getByRole("button", { name: "Vorschlag abschicken" })
      );

    submit();
    expect(
      await screen.findByText(
        /konnten leider Ihren Ortsvorschlag nicht speichern/
      )
    ).toBeTruthy();
    expect(
      (document.querySelector('input[name="title"]') as HTMLInputElement).value
    ).toBe("Café Mitte");

    submit();
    expect(
      await screen.findByText(
        "Vielen Dank! Ihr Ortsvorschlag wurde gespeichert"
      )
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.queryByText(/konnten leider Ihren Ortsvorschlag nicht speichern/)
      ).toBeNull()
    );
    expect(mutationSpy).toHaveBeenCalledTimes(2);
  });
});
