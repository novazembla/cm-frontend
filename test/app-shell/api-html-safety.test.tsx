import { describe, expect, it } from "vitest";
import { SafeHtmlMultiLang } from "~/components/ui/SafeHtmlMultiLang";
import { renderApp, type Locale } from "../support/renderApp";
import {
  FORMATTED_HTML,
  HOSTILE_HTML,
  missingFormatting,
  unsafeFindings,
} from "./html-safety-helpers";

// The rule "Values from the API are drawn safely" (docs/rules/site.md), for the shared rich-text
// component.

async function showHtml(
  json: string | Record<string, string>,
  locale: Locale = "de"
) {
  const view = await renderApp({
    Component: () => (
      <div data-wrapper>
        <SafeHtmlMultiLang json={json} />
      </div>
    ),
    locale,
  });
  return view.container.querySelector("[data-wrapper]") as HTMLElement;
}

describe("SafeHtmlMultiLang draws API HTML", () => {
  it("rich text from the API is drawn without script, handlers, frames, objects and unsafe link addresses", async () => {
    const wrapper = await showHtml({ de: HOSTILE_HTML, en: HOSTILE_HTML });
    expect(unsafeFindings(wrapper)).toEqual([]);
  });

  it.each(["de", "en"] as const)(
    "keeps the editors' formatting and a safe link (%s)",
    async (locale) => {
      const wrapper = await showHtml(
        { de: FORMATTED_HTML, en: FORMATTED_HTML },
        locale
      );
      expect(missingFormatting(wrapper)).toEqual([]);
      expect(unsafeFindings(wrapper)).toEqual([]);
    }
  );
});
