import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { QuickSearchContextProvider } from "~/provider";
import { QuickSearchForm } from "~/components/app/QuickSearchForm";
import { callsOf, resetApolloCache, stubGraphql } from "./graphqlStub";
import { must } from "../support/must";

vi.mock("~/services/CultureMap", () => ({ CultureMap: class {} }));

// The keyword schema is `string().min(3).required()`. The search field marks itself invalid and the form sends nothing.
// What is sent after three letters is in quick-search.test.tsx; the text of the min message is in
// test/suggestions/validation-defaults.test.tsx.
const Harness = () => (
  <QuickSearchContextProvider>
    <QuickSearchForm />
  </QuickSearchContextProvider>
);

const input = () =>
  screen.getByPlaceholderText(/Stichwort|Keyword/) as HTMLInputElement;

beforeEach(async () => {
  await resetApolloCache();
});

describe.each([
  ["de", "Stichwort"],
  ["en", "Keyword"],
] as const)(
  "quick search keyword of two letters (%s)",
  (locale, placeholder) => {
    it("is marked invalid on submit, and nothing is sent", async () => {
      const calls = stubGraphql({ quickSearch: () => ({ quickSearch: [] }) });
      await renderApp({ Component: Harness, locale });
      const field = screen.getByPlaceholderText(
        placeholder
      ) as HTMLInputElement;
      fireEvent.change(field, { target: { value: "ab" } });
      fireEvent.submit(must(field.closest("form")));

      await waitFor(() =>
        expect(field.getAttribute("aria-invalid")).toBe("true")
      );
      expect(callsOf(calls, "quickSearch")).toHaveLength(0);
    });
  }
);

describe("quick search keyword of three letters", () => {
  it("is not marked invalid", async () => {
    stubGraphql({ quickSearch: () => ({ quickSearch: [] }) });
    await renderApp({ Component: Harness, locale: "de" });
    fireEvent.change(input(), { target: { value: "abc" } });
    fireEvent.submit(must(input().closest("form")));

    await waitFor(() => expect(input().value).toBe("abc"));
    expect(input().getAttribute("aria-invalid")).not.toBe("true");
  });
});
