import { describe, expect, it } from "vitest";
import { SafeHtmlMultiLang } from "~/components/ui/SafeHtmlMultiLang";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import {
  useAppTranslations,
  type AppTranslationHelper,
} from "~/hooks/useAppTranslations";
import { renderApp, type Locale } from "../support/renderApp";
import { must } from "../support/must";

type Json = Record<string, string>;

async function helpers(locale: Locale): Promise<AppTranslationHelper> {
  let helper: AppTranslationHelper | undefined;
  const Probe = () => {
    helper = useAppTranslations();
    return null;
  };
  await renderApp({ Component: Probe, locale });
  return must(helper);
}

async function wrapper(node: React.JSX.Element, locale: Locale) {
  const view = await renderApp({
    Component: () => <div data-wrapper>{node}</div>,
    locale,
  });
  return view.container.querySelector("[data-wrapper]") as HTMLElement;
}

describe("a text missing in the page language", () => {
  it("getMultilangValue falls back to the language that has it", async () => {
    const { getMultilangValue } = await helpers("de");
    expect(getMultilangValue({ de: "", en: "Only English" })).toBe(
      "Only English"
    );
  });

  it("getMultilangHtml falls back to the language that has it", async () => {
    const { getMultilangHtml } = await helpers("de");
    expect(getMultilangHtml({ de: "<p></p>", en: "<p>Only English</p>" })).toBe(
      "<p>Only English</p>"
    );
  });

  it("MultiLangValue falls back to the language that has it", async () => {
    const el = await wrapper(
      <MultiLangValue json={{ de: "", en: "Only English" }} />,
      "de"
    );
    expect(el.textContent).toBe("Only English");
  });

  it("SafeHtmlMultiLang falls back to the language that has it", async () => {
    const el = await wrapper(
      <SafeHtmlMultiLang json={{ de: "", en: "<p>Only English</p>" }} />,
      "de"
    );
    expect(el.textContent).toBe("Only English");
  });

  it("uses the default language before any other language", async () => {
    const { getMultilangValue } = await helpers("en");
    expect(getMultilangValue({ en: "", de: "Deutsch", fr: "Français" })).toBe(
      "Deutsch"
    );
  });

  it("uses the first non-empty value of any other language when the default language has none", async () => {
    const { getMultilangValue, getMultilangHtml } = await helpers("en");
    const json: Json = { de: " ", en: "", fr: "Français" };
    expect(getMultilangValue(json)).toBe("Français");
    expect(
      getMultilangHtml({ de: "<p></p>", en: "", fr: "<p>Français</p>" })
    ).toBe("<p>Français</p>");
  });

  it("puts the coming-soon note before the fallback text", async () => {
    const { getMultilangHtml } = await helpers("de");
    const html = getMultilangHtml({ de: "", en: "<p>Only English</p>" }, true);
    expect(html).toContain("translationMissing");
    expect(html.endsWith("<p>Only English</p>")).toBe(true);
  });

  it("keeps today's result when no language has a value", async () => {
    const { getMultilangValue } = await helpers("de");
    expect(getMultilangValue({ de: "", en: "" })).toBe("");
    expect(getMultilangValue({ en: "" })).toBe("Übersetzung nicht gefunden");
    expect(getMultilangValue({ fr: "" })).toBe("Übersetzung nicht gefunden");
    expect(getMultilangValue({ de: " ", en: " " })).toBe(" ");
  });

  it("keeps today's result on an English page when no language has a text", async () => {
    const { getMultilangValue, getMultilangHtml } = await helpers("en");
    expect(getMultilangValue({ de: "  " })).toBe("  ");
    expect(getMultilangHtml({ de: "<p></p>", en: "<p></p>" })).toBe("<p></p>");
  });
});
