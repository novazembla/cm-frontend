import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { copyToClipboard } from "~/components/ui/copyToClipboard";
import { FieldRadioGroup } from "~/components/forms/FieldRadioGroup";
import { FieldSwitch } from "~/components/forms/FieldSwitch";
import {
  FilterAccordionBody,
  FilterAccordionContent,
  FilterAccordionItem,
  FilterAccordionRoot,
  FilterAccordionTrigger,
} from "~/components/ui/FilterAccordion";
import { SVG } from "~/components/ui/SVG";
import { renderApp } from "../support/renderApp";
import { must } from "../support/must";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  delete (document as { execCommand?: unknown }).execCommand;
});

describe("copyToClipboard without navigator.clipboard", () => {
  it("leaves the focus on the element that had it", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      writable: true,
      value: vi.fn(() => true),
    });
    // a browser puts the focus into the field it selects
    const select = HTMLTextAreaElement.prototype.select;
    vi.spyOn(HTMLTextAreaElement.prototype, "select").mockImplementation(
      function (this: HTMLTextAreaElement) {
        this.focus();
        select.call(this);
      }
    );
    await renderApp({
      Component: () => (
        <button type="button" onClick={() => copyToClipboard("code")}>
          Copy
        </button>
      ),
    });
    const button = screen.getByRole("button", { name: "Copy" });
    button.focus();
    fireEvent.click(button);
    expect(document.activeElement).toBe(button);
  });
});

function FormState({ children }: { children: React.ReactNode }) {
  const methods = useForm({ defaultValues: { choice: "", flag: false } });
  return (
    <FormProvider {...methods}>
      {children}
      <Probe />
    </FormProvider>
  );
}
function Probe() {
  const { watch, formState } = useFormContext();
  return (
    <output data-testid="state">
      {JSON.stringify({ values: watch(), touched: formState.touchedFields })}
    </output>
  );
}
const state = () => JSON.parse(must(screen.getByTestId("state").textContent));

describe("form fields", () => {
  it("a radio group marks the field touched when the focus leaves it", async () => {
    await renderApp({
      Component: () => (
        <FormState>
          <FieldRadioGroup
            id="choice"
            name="choice"
            label="Choice"
            options={[
              { id: "a", label: "Alpha" },
              { id: "b", label: "Beta" },
            ]}
          />
        </FormState>
      ),
    });
    const radio = screen.getByRole("radio", { name: "Alpha" });
    radio.focus();
    await act(async () => {
      radio.blur();
    });
    expect(state().touched.choice).toBe(true);
  });

  it("a read-only switch does not toggle", async () => {
    await renderApp({
      Component: () => (
        <FormState>
          <FieldSwitch name="flag" label="Flag" isReadOnly />
        </FormState>
      ),
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("checkbox", { name: "Flag" }));
    });
    expect(state().values.flag).toBe(false);
  });
});

describe("FilterAccordion", () => {
  it("clears its closing timer when it is removed", async () => {
    document.documentElement.setAttribute("data-animations", "");
    const view = await renderApp({
      Component: () => (
        <FilterAccordionRoot defaultValue={["a"]}>
          <FilterAccordionItem value="a">
            <FilterAccordionTrigger>Section</FilterAccordionTrigger>
            <FilterAccordionContent>
              <FilterAccordionBody>Body</FilterAccordionBody>
            </FilterAccordionContent>
          </FilterAccordionItem>
        </FilterAccordionRoot>
      ),
    });
    const pending = vi.spyOn(globalThis, "setTimeout");
    fireEvent.click(screen.getByRole("button", { name: "Section" }));
    const closing = pending.mock.results
      .filter((_, i) => pending.mock.calls[i][1] === 600)
      .map((r) => r.value);
    expect(closing.length).toBe(1);
    const cleared = vi.spyOn(globalThis, "clearTimeout");
    view.unmount();
    document.documentElement.removeAttribute("data-animations");
    expect(cleared.mock.calls.map((c) => c[0])).toContain(closing[0]);
  });
});

describe("SVG icon of a fixed size", () => {
  // The global `img { height: auto }` would derive the height from the drawing's proportions (the arrow is 27 by 14),
  // so a 40 by 22 arrow would be drawn 21 px high and next/image would warn that only one side changed.
  it("keeps the width and height it is given against the global image styles", async () => {
    const { container } = await renderApp({
      Component: () => <SVG type="arrow-right" width={40} height={22} />,
      locale: "de",
    });
    const img = container.querySelector("img") as HTMLImageElement;
    expect([img.style.width, img.style.height]).toEqual(["40px", "22px"]);
  });
});
