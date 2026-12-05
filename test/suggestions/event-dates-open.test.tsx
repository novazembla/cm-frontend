import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { PINNED, installBrowserStubs, mutationSpy } from "./helpers";

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [mutationSpy],
}));

import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";
import { must } from "../support/must";

const Form = () => <ModuleComponentSuggestEvent />;

// Opening and closing the date picker of a date row (picking a day is pinned in event-dates-pick).
const dateInput = () =>
  must(document.querySelector<HTMLInputElement>("input[readonly]"));
const days = () => screen.queryAllByRole("button", { name: /^Tag auswählen/ });
const open = async () => {
  fireEvent.click(dateInput());
  await waitFor(() => expect(days().length).toBeGreaterThan(0));
  // the picker moves the focus into its calendar a moment after it has opened
  await act(async () => undefined);
};

beforeEach(() => {
  installBrowserStubs();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(PINNED);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("event dates: opening the date picker", () => {
  it("shows no calendar until the date field is clicked, then shows the month of the row's day", async () => {
    await renderApp({ Component: Form, locale: "de" });
    expect(days()).toHaveLength(0);
    expect(dateInput().value).toBe("28.3.2030");
    await open();
    expect(screen.getByText("März 2030")).toBeTruthy();
  });

  it("Escape closes the picker and the focus is back on the date field", async () => {
    await renderApp({ Component: Form, locale: "de" });
    await open();
    expect(document.activeElement).not.toBe(dateInput());
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    await waitFor(() => expect(days()).toHaveLength(0));
    // the picker hands the focus back a moment after the close
    await waitFor(() => expect(document.activeElement).toBe(dateInput()));
    expect(dateInput().value).toBe("28.3.2030");
  });

  it("Enter on the date field opens the picker", async () => {
    await renderApp({ Component: Form, locale: "de" });
    expect(days()).toHaveLength(0);
    dateInput().focus();
    fireEvent.keyDown(dateInput(), { key: "Enter" });
    await waitFor(() => expect(days().length).toBeGreaterThan(0));
    expect(screen.getByText("März 2030")).toBeTruthy();
  });

  it("the date field is named after its column, and the English page writes the day the British way, also after a pick", async () => {
    await renderApp({ Component: Form, locale: "en" });
    expect(screen.getByRole("textbox", { name: "Date" })).toBe(dateInput());
    expect(dateInput().value).toBe("28/03/2030");
    fireEvent.click(dateInput());
    const day30 = await screen.findByRole("button", {
      name: /^Select day .*\b30\b/,
    });
    await act(async () => undefined);
    fireEvent.click(day30);
    await waitFor(() => expect(dateInput().value).toBe("30/03/2030"));
  });
});
