import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { PINNED, installBrowserStubs, mutationSpy } from "./helpers";

vi.mock("@apollo/client", async (orig) => ({
  ...(await orig<typeof import("@apollo/client")>()),
  useMutation: () => [mutationSpy],
}));

import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";

const Form = () => <ModuleComponentSuggestEvent />;

// Opening and closing the date picker of a date row (picking a day is pinned in event-dates-pick).
const dateInput = () => document.querySelector<HTMLInputElement>("input[readonly]")!;
const days = () => screen.queryAllByRole("button", { name: /^Tag auswählen/ });
const open = async () => {
  fireEvent.click(dateInput());
  await waitFor(() => expect(days().length).toBeGreaterThan(0));
  // the popover draws its calendar anew once it has its id
  await act(async () => {});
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
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    await waitFor(() => expect(days()).toHaveLength(0));
    // the focus manager hands the focus back a moment after the close
    await waitFor(() => expect(document.activeElement).toBe(dateInput()));
    expect(dateInput().value).toBe("28.3.2030");
  });
});
