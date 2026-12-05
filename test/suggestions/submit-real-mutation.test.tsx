import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { ComponentType } from "react";
import { fireEvent, screen } from "@testing-library/react";
import { renderApp, type Locale } from "../support/renderApp";
import { resetApolloCache } from "../map/graphqlStub";
import { PINNED, installBrowserStubs, type as typeInto } from "./helpers";
import OrtVorschlagen from "~/pages/ort-vorschlagen";
import SuggestALocation from "~/pages/suggest-a-location";
import VeranstaltungVorschlagen from "~/pages/veranstaltung-vorschlagen";

// The page components are rendered without their layout (the layout draws the map and waits for the fonts); what a
// route pair changes is the page component. One submit per suggestion form through the real `useMutation` and the real Apollo client; only `fetch` is replaced.
// What the visitor reads after the answer (thank-you text, write error after an HTTP 500) and what goes over the wire:
// the operation, the variables and the headers. The form fields and the payload with a mocked mutation are pinned in
// location-form.test.tsx and event-form.test.tsx. An HTTP 500 is retried 3 times by the client's retry link
// (about 1 to 3 seconds with real timers), so those tests wait for the answer with a longer timeout.
const RETRY_WAIT = { timeout: 12_000 };
const SLOW = 20_000;

type Sent = {
  operationName: string;
  variables: Record<string, unknown>;
  headers: Record<string, string>;
};
let sent: Sent[];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

/** Answers the mutation of a form: with its id, or with HTTP 500. Records what was sent. */
function stubApi(
  answer: "ok" | "http500",
  operation: "suggestion" | "eventSuggestion"
) {
  sent = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (
        _url: unknown,
        init: { body: string; headers: Record<string, string> }
      ) => {
        lastFetchAt = performance.now();
        // the app's own request
        const body: {
          operationName: string;
          variables: Record<string, unknown>;
        } = JSON.parse(init.body);
        sent.push({
          operationName: body.operationName,
          variables: body.variables,
          headers: init.headers,
        });
        if (answer === "http500") return json({ error: "boom" }, 500);
        return json({
          data: { [operation]: { __typename: "Suggestion", id: "5" } },
        });
      }
    )
  );
}

// A mutation that fails over HTTP rejects its promise; the form catches it. The retries of the last test still run
// when it ends, so this file waits until the client has asked nothing for longer than its longest retry delay.
let lastFetchAt = 0;
afterAll(async () => {
  await vi.waitFor(
    () => expect(performance.now() - lastFetchAt).toBeGreaterThan(2500),
    { timeout: 20_000, interval: 250 }
  );
}, SLOW + 5000);

beforeEach(async () => {
  installBrowserStubs();
  await resetApolloCache();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
});

const L = {
  de: {
    location: {
      description: /^Deutsche Kurzbeschreibung/,
      street: /^Straße/,
      houseNumber: /^Hausnummer/,
      postCode: /^Postleitzahl/,
      name: /^Ihr Name/,
      email: /^Ihre Emailadresse/,
      tAndC: /Datenverarbeitung/,
      submit: "Vorschlag abschicken",
      success: "Vielen Dank! Ihr Ortsvorschlag wurde gespeichert",
      writeError:
        "Entschuldigung, wir konnten leider Ihren Ortsvorschlag nicht speichern. Bitte versuchen Sie es zu einem späteren Zeitpunkt noch einmal.",
    },
    event: {
      description: /^Beschreibung/,
      street: /^Straße/,
      houseNumber: /^Hausnummer/,
      postCode: /^Postleitzahl/,
      free: /kostenfrei/,
      name: /^Ihr Name/,
      email: /^Ihre Emailadresse/,
      tAndC: /Datenverarbeitung/,
      submit: "Vorschlag abschicken",
      success: "Vielen Dank! Ihr Veranstaltungsvorschlag wurde gespeichert",
      writeError:
        "Entschuldigung, wir konnten leider Ihren Veranstaltungsvorschlag nicht speichern. Bitte versuchen Sie es zu einem späteren Zeitpunkt noch einmal.",
    },
  },
  en: {
    location: {
      description: /^Description in English/,
      street: /^Street/,
      houseNumber: /^House number/,
      postCode: /^Post code/,
      name: /^Your name/,
      email: /^Your email address/,
      tAndC: /I accept the terms and conditions/,
      submit: "Submit suggestion",
      success: "Thank you! Your suggestion has been successfully submitted",
      writeError:
        "We could unfortunately not save your suggestion at the moment. Please try again later.",
    },
    event: {
      description: /^Description/,
      street: /^Street/,
      houseNumber: /^House number/,
      postCode: /^Post code/,
      free: /The event is free/,
      name: /^Your name/,
      email: /^Your email address/,
      tAndC: /I accept the terms and conditions/,
      submit: "Submit suggestion",
      success: "Thank you! Your suggestion has been successfully submitted",
      writeError:
        "We could unfortunately not save your suggestion at the moment. Please try again later.",
    },
  },
} as const;

const bare = (Page: ComponentType) => () => <Page />;
const titleInput = () =>
  document.querySelector('input[name="title"]') as HTMLElement;

function fillLocation(l: Locale) {
  const m = L[l].location;
  fireEvent.change(titleInput(), { target: { value: "Café Mitte" } });
  typeInto(m.description, "Eine Zeile");
  typeInto(m.street, "Siegfriedstr.");
  typeInto(m.houseNumber, "11");
  typeInto(m.postCode, "10365");
  typeInto(m.name, "Ada Example");
  typeInto(m.email, "ada@example.com");
  fireEvent.click(screen.getByLabelText(m.tAndC));
  fireEvent.click(screen.getByRole("button", { name: m.submit }));
}
function fillEvent(l: Locale) {
  const m = L[l].event;
  fireEvent.change(titleInput(), { target: { value: "Sommerfest" } });
  typeInto(m.description, "Text");
  fireEvent.click(screen.getByLabelText(m.free));
  typeInto(m.street, "Siegfriedstr.");
  typeInto(m.houseNumber, "11");
  typeInto(m.postCode, "10365");
  typeInto(m.name, "Ada Example");
  typeInto(m.email, "ada@example.com");
  fireEvent.click(screen.getByLabelText(m.tAndC));
  fireEvent.click(screen.getByRole("button", { name: m.submit }));
}

const FORMS = [
  {
    name: "ort-vorschlagen (de)",
    Page: OrtVorschlagen,
    locale: "de",
    kind: "location",
    operation: "suggestion",
    fill: fillLocation,
  },
  {
    name: "suggest-a-location (en)",
    Page: SuggestALocation,
    locale: "en",
    kind: "location",
    operation: "suggestion",
    fill: fillLocation,
  },
  {
    name: "veranstaltung-vorschlagen (de)",
    Page: VeranstaltungVorschlagen,
    locale: "de",
    kind: "event",
    operation: "eventSuggestion",
    fill: fillEvent,
  },
  {
    name: "veranstaltung-vorschlagen (en)",
    Page: VeranstaltungVorschlagen,
    locale: "en",
    kind: "event",
    operation: "eventSuggestion",
    fill: fillEvent,
  },
] as const;

describe.each(FORMS)(
  "suggestion form $name with the real mutation",
  ({ Page, locale, kind, operation, fill }) => {
    const m = L[locale][kind];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(PINNED);
    });

    it("sends the mutation once, and shows the thank-you text", async () => {
      stubApi("ok", operation);
      await renderApp({ Component: bare(Page), locale });
      fill(locale);

      expect(await screen.findByText(m.success)).toBeTruthy();
      expect(sent).toHaveLength(1);
      expect(sent[0].operationName).toBe(operation);
      expect(screen.queryByRole("button", { name: m.submit })).toBeNull();
    });

    it("sends the headers of a plain POST and no authorization", async () => {
      stubApi("ok", operation);
      await renderApp({ Component: bare(Page), locale });
      fill(locale);

      await screen.findByText(m.success);
      const headers = Object.fromEntries(
        Object.entries(sent[0].headers).map(([k, v]) => [k.toLowerCase(), v])
      );
      expect(headers["content-type"]).toBe("application/json");
      expect(headers.accept).toBe("*/*");
      expect(headers.authorization).toBeUndefined();
    });

    it(
      "shows the write error and keeps the form after an HTTP 500",
      async () => {
        stubApi("http500", operation);
        await renderApp({ Component: bare(Page), locale });
        fill(locale);

        expect(
          await screen.findByText(m.writeError, undefined, RETRY_WAIT)
        ).toBeTruthy();
        expect(screen.queryByText(m.success)).toBeNull();
        expect(screen.getByRole("button", { name: m.submit })).toBeTruthy();
        expect((titleInput() as HTMLInputElement).value).not.toBe("");
      },
      SLOW
    );
  }
);
