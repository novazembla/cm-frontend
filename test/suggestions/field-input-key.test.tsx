import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "../support/renderApp";
import { installBrowserStubs } from "./helpers";

vi.mock("@apollo/client/react", async (orig) => ({
  ...(await orig<typeof import("@apollo/client/react")>()),
  useMutation: () => [vi.fn()],
}));

import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";

beforeEach(() => installBrowserStubs());

// React reports it in development builds only (which is why page tests on a production build do not see it), and once
// per component in a process: this is the only test of its file, so no earlier render has used the warning up.
describe("text input field", () => {
  it("spreads no props object that carries a key into JSX", async () => {
    const errors = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    try {
      await renderApp({
        Component: () => <ModuleComponentSuggestLocation />,
        locale: "en",
      });
      const keyWarnings = errors.mock.calls
        .map((call) => call.map(String).join(" "))
        .filter((text) =>
          /A props object containing a "key" prop is being spread into JSX/.test(
            text
          )
        );
      expect(keyWarnings).toEqual([]);
    } finally {
      errors.mockRestore();
    }
  });
});
