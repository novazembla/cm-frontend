import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import {
  PINNED,
  installBrowserStubs,
  lastData,
  mutationSpy,
  type as typeInto,
} from "./helpers";

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";
import { must } from "../support/must";

const Form = () => <ModuleComponentSuggestEvent />;

// Picking another day of a date row in the calendar (the pinned day is Thursday 28 March 2030, Berlin on winter time).
const dateInput = () =>
  must(document.querySelector<HTMLInputElement>("input[readonly]"));

const day30 = () =>
  screen.getByRole("button", { name: /^Tag auswählen .*\b30\b/ });

const pickThe30th = async () => {
  fireEvent.click(dateInput());
  await screen.findByRole("button", { name: /^Tag auswählen .*\b30\b/ });
  // the picker moves the focus into its calendar a moment after it has opened
  await act(async () => undefined);
  fireEvent.click(day30());
};

const fillAndSubmit = () => {
  fireEvent.change(must(document.querySelector('input[name="title"]')), {
    target: { value: "Sommerfest Süd" },
  });
  typeInto(/^Beschreibung/, "Eins");
  fireEvent.click(screen.getByLabelText(/kostenfrei/));
  typeInto(/^Straße/, "Siegfriedstr.");
  typeInto(/^Hausnummer/, "11");
  typeInto(/^Postleitzahl/, "10365");
  typeInto(/^Ihr Name/, "Ada Example");
  typeInto(/^Ihre Emailadresse/, "ada@example.com");
  fireEvent.click(screen.getByLabelText(/Datenverarbeitung/));
  fireEvent.click(screen.getByRole("button", { name: "Vorschlag abschicken" }));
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

describe("event dates: the calendar", () => {
  it("picks another day, the input shows it and the row's date is that day", async () => {
    await renderApp({ Component: Form, locale: "de" });
    await pickThe30th();
    await waitFor(() => expect(dateInput().value).toBe("30.3.2030"));
    fillAndSubmit();

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    expect(lastData().dates.create[0].date).toEqual(
      new Date("2030-03-29T23:00:00Z")
    );
  });

  it("after another day is picked, the begin and end are on that day", async () => {
    await renderApp({ Component: Form, locale: "de" });
    await pickThe30th();
    await waitFor(() => expect(dateInput().value).toBe("30.3.2030"));
    fillAndSubmit();

    await waitFor(() => expect(mutationSpy).toHaveBeenCalledTimes(1));
    const row = lastData().dates.create[0];
    expect(row.begin).toEqual(new Date("2030-03-30T09:00:00Z"));
    expect(row.end).toEqual(new Date("2030-03-30T17:00:00Z"));
  });
});
