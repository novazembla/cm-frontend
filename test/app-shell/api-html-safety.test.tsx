import { describe, expect, it } from "vitest";
import { MultiLangHtml } from "~/components/ui/MultiLangHtml";
import { renderApp, type Locale } from "../support/renderApp";
import { FORMATTED_HTML, HOSTILE_HTML, missingFormatting, unsafeFindings } from "./html-safety-helpers";

// The rule "HTML from the API is made safe before it is drawn" (docs/rules/site.md), for the shared rich-text
// component.

async function showHtml(json: string | Record<string, string>, locale: Locale = "de") {
  const view = await renderApp({
    Component: () => (
      <div data-wrapper>
        <MultiLangHtml json={json} />
      </div>
    ),
    locale,
  });
  return view.container.querySelector("[data-wrapper]") as HTMLElement;
}

describe("MultiLangHtml draws API HTML", () => {
  it("[BUG] FE-5501 rich text from the API is drawn without script, handlers, frames, objects and unsafe link addresses", async () => {
    const wrapper = await showHtml({ de: HOSTILE_HTML, en: HOSTILE_HTML });
    expect(unsafeFindings(wrapper)).toEqual([]);
  });

  it.each(["de", "en"] as const)("keeps the editors' formatting and a safe link (%s)", async (locale) => {
    const wrapper = await showHtml({ de: FORMATTED_HTML, en: FORMATTED_HTML }, locale);
    expect(missingFormatting(wrapper)).toEqual([]);
    expect(unsafeFindings(wrapper)).toEqual([]);
  });
});
