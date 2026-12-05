import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import * as eventPage from "~/pages/event/[slug]";
import * as veranstaltungPage from "~/pages/veranstaltung/[slug]";
import { world } from "../fixtures/world";
import { mapCalls } from "../pages/mapRecorder";
import { tr } from "../pages/locale";
import { must } from "../support/must";

// The export of an event's dates as a calendar file, seen from the event page: the button, the dialog with its table, the
// two ways to export, and what is handed to the browser as a download. (The file's text is test/events/ics.test.ts; focus,
// Escape and a real download are page tests.)
vi.mock(
  "~/services/CultureMap",
  async () => (await import("../pages/mapRecorder")).cultureMapModule
);

const eventOf = (slug: string) =>
  must(world.data("frontendSettings+event", { slug }).event);

const render = (slug: string, locale: "de" | "en" = "de") => {
  const event = eventOf(slug);
  const Page = (props: ComponentProps<typeof veranstaltungPage.default>) =>
    locale === "de" ? (
      <veranstaltungPage.default {...props} />
    ) : (
      <eventPage.default {...props} />
    );
  return renderApp({
    Component: Page,
    locale,
    pageProps: { frontendSettings: world.settings, event },
    router: createTestRouter(locale, {
      query: { slug },
      asPath: `${locale === "de" ? "/veranstaltung/" : "/en/event/"}${slug}`,
    }),
  }).then(() => event);
};

// the download hand-off: jsdom has neither object URLs nor downloads
const blobs: Blob[] = [];
const clicks: { href: string; download: string }[] = [];

beforeEach(() => {
  mapCalls.length = 0;
  blobs.length = 0;
  clicks.length = 0;
  // Thursday 28 March 2030, 10:37 in Berlin: the day the recorded world is pinned to
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
  // both stay in place for the whole file: the revoke timer of an export can fire after its test
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: vi.fn((blob: Blob) => {
      blobs.push(blob);
      return "blob:test";
    }),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    clicks.push({ href: this.href, download: this.download });
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** A text that sits inside the one info row, which holds the hint and, from two ticked dates, the Outlook sentence. */
const inRow = (text: string) =>
  new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

const openDialog = (locale: "de" | "en" = "de") => {
  fireEvent.click(
    screen.getByRole("button", { name: tr(locale, "event.ics.button") })
  );
  return screen.findByRole("dialog", { name: tr(locale, "event.ics.title") });
};

/** The checkboxes of the body rows (the first one is the header's). */
const boxes = (dialog: HTMLElement) =>
  within(dialog).getAllByRole("checkbox") as HTMLInputElement[];

const exportButton = (
  dialog: HTMLElement,
  locale: "de" | "en",
  count: number
) =>
  within(dialog).getByRole("button", {
    name: tr(
      locale,
      count === 1 ? "event.ics.export_one" : "event.ics.export_other",
      { count }
    ),
  });

const lastFile = async () => {
  const text = await must(blobs.at(-1)).text();
  return {
    text,
    events: text.split("BEGIN:VEVENT").length - 1,
    file: must(clicks.at(-1)),
  };
};

describe("event dates export: the button", () => {
  it("below the list of dates, with the dialog closed and nothing of it in the page", async () => {
    await render("event-complete-de");
    const button = screen.getByRole("button", {
      name: tr("de", "event.ics.button"),
    });
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(screen.queryByRole("dialog")).toBeNull();
    const block = screen.getByText("Weitere Termine")
      .parentElement as HTMLElement;
    // the list first, the button after it, and the button outside the list's block
    expect(block.contains(button)).toBe(false);
    expect(
      block.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    // nothing of the dialog is in the page while it is closed
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("a single date: the button follows the date at the top of the page, before the places", async () => {
    const event = await render("event-1-date-de");
    const button = screen.getByRole("button", {
      name: tr("de", "event.ics.button"),
    });
    expect(screen.queryByText("Weitere Termine")).toBeNull();
    const top = screen.getByText(/4\.4\.2030.*\d{2}:\d{2}/);
    expect(
      top.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    const place = screen.getByRole("heading", {
      level: 2,
      name: event.locations[0].title.de,
    });
    expect(
      button.compareDocumentPosition(place) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("an event with no date still to come has no button", async () => {
    await render("event-past-de");
    expect(
      screen.queryByRole("button", { name: tr("de", "event.ics.button") })
    ).toBeNull();
  });

  it("a list of dates that has begun in the past offers only the dates still to come", async () => {
    await render("event-past-and-upcoming-de");
    const dialog = await openDialog();
    // the header checkbox and one row
    expect(boxes(dialog)).toHaveLength(2);
    expect(within(dialog).getByText("11.4.2030")).toBeTruthy();
    expect(within(dialog).queryByText("14.3.2030")).toBeNull();
  });
});

describe("event dates export: the dialog", () => {
  it("opens as a dialog with its name, a table of the dates, the hint, and a cross to close it", async () => {
    await render("event-complete-de");
    const dialog = await openDialog();
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const headers = within(dialog)
      .getAllByRole("columnheader")
      .map((h) => h.textContent);
    expect(headers[0]).toContain(tr("de", "event.ics.selectAll"));
    expect(headers.slice(1)).toEqual([
      tr("de", "event.ics.columnDate"),
      tr("de", "event.ics.columnTime"),
      tr("de", "event.ics.columnSingle"),
    ]);
    expect(within(dialog).getAllByRole("row")).toHaveLength(1 + 4);
    expect(
      within(dialog).getByText(inRow(tr("de", "event.ics.hint")))
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("button", {
        name: tr("de", "event.ics.closeDialog"),
      })
    ).toBeTruthy();
    // only the cross closes the dialog
    expect(
      within(dialog)
        .getAllByRole("button")
        .some((b) => b.textContent === "Schließen")
    ).toBe(false);
  });

  it("every date is ticked on opening, also the folded ones of a long list", async () => {
    await render("event-12-dates-de");
    // the list on the page stays folded
    expect(screen.getByText("Alle anzeigen")).toBeTruthy();
    const dialog = await openDialog();
    const rows = within(dialog).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(12);
    const [header, ...ticks] = boxes(dialog);
    expect(ticks).toHaveLength(12);
    expect(ticks.every((box) => box.checked)).toBe(true);
    expect(header.checked).toBe(true);
    expect(exportButton(dialog, "de", 12)).toBeTruthy();
  });

  it("a row's boxes are named by their date and time", async () => {
    await render("event-complete-de");
    const dialog = await openDialog();
    expect(
      within(dialog).getByRole("checkbox", {
        name: tr("de", "event.ics.selectDate", {
          date: "30.3.2030 18:00 — 21:00",
        }),
      })
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("checkbox", {
        name: tr("de", "event.ics.selectAll"),
      })
    ).toBeTruthy();
    // the control shows a download icon and nothing else
    const download = within(dialog).getByRole("button", {
      name: tr("de", "event.ics.downloadOne", {
        date: "30.3.2030 18:00 — 21:00",
      }),
    });
    expect(download.textContent).toBe("");
    expect(download.querySelector("svg[aria-hidden=true]")).not.toBeNull();
  });

  it("the header box is ticked, then mixed after one row is cleared, ticks all again, then clears all", async () => {
    await render("event-complete-de");
    const dialog = await openDialog();
    const header = () => boxes(dialog)[0];
    const state = () =>
      header().closest("[data-part=root]")?.getAttribute("data-state");
    expect(state()).toBe("checked");

    fireEvent.click(boxes(dialog)[1]);
    await waitFor(() => expect(state()).toBe("indeterminate"));
    // the input's own flag follows the state a moment later under load
    await waitFor(() => expect(header().indeterminate).toBe(true));

    fireEvent.click(header());
    await waitFor(() => expect(state()).toBe("checked"));
    await waitFor(() =>
      expect(boxes(dialog).every((box) => box.checked)).toBe(true)
    );

    fireEvent.click(header());
    await waitFor(() => expect(state()).toBe("unchecked"));
    await waitFor(() =>
      expect(boxes(dialog).every((box) => !box.checked)).toBe(true)
    );
  });

  it("the hint and the Outlook sentence share one info row", async () => {
    await render("event-complete-de");
    const dialog = await openDialog();
    const row = within(dialog).getByText(
      inRow(tr("de", "event.ics.outlookNote"))
    );
    expect(row.textContent).toContain(tr("de", "event.ics.hint"));
  });

  it("the select-all box shows the word 'Alle' and keeps its long name", async () => {
    await render("event-complete-de");
    const dialog = await openDialog();
    expect(
      within(dialog).getByText(tr("de", "event.ics.selectAllLabel"))
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("checkbox", {
        name: tr("de", "event.ics.selectAll"),
      })
    ).toBeTruthy();
  });

  it("with no date ticked the export is disabled; the Outlook note stays, whatever is ticked", async () => {
    await render("event-complete-de");
    const dialog = await openDialog();
    const note = () =>
      within(dialog).queryByText(inRow(tr("de", "event.ics.outlookNote")));
    expect(note()).not.toBeNull();

    fireEvent.click(boxes(dialog)[0]);
    await waitFor(() =>
      expect(
        (
          within(dialog).getByRole("button", {
            name: tr("de", "event.ics.export_other", { count: 0 }),
          }) as HTMLButtonElement
        ).disabled
      ).toBe(true)
    );
    expect(note()).not.toBeNull();

    // a box's own flag follows the state a moment later, and a click reads that flag: a click on a box that still
    // shows its old tick would report "cleared" for a date that is cleared already, and the count would stay 0
    await waitFor(() =>
      expect(boxes(dialog).every((box) => !box.checked)).toBe(true)
    );
    fireEvent.click(boxes(dialog)[1]);
    await waitFor(() => expect(exportButton(dialog, "de", 1)).toBeTruthy());
    expect((exportButton(dialog, "de", 1) as HTMLButtonElement).disabled).toBe(
      false
    );
    expect(note()).not.toBeNull();
  });

  it("a single-date event shows no Outlook note", async () => {
    await render("event-1-date-de");
    const dialog = await openDialog();
    expect(
      within(dialog).queryByText(inRow(tr("de", "event.ics.outlookNote")))
    ).toBeNull();
    expect(
      within(dialog).getByText(inRow(tr("de", "event.ics.hint")))
    ).toBeTruthy();
  });

  it("closing and opening again ticks every date again", async () => {
    await render("event-complete-de");
    let dialog = await openDialog();
    fireEvent.click(boxes(dialog)[0]);
    await waitFor(() =>
      expect(boxes(dialog).every((box) => !box.checked)).toBe(true)
    );
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: tr("de", "event.ics.closeDialog"),
      })
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    dialog = await openDialog();
    expect(boxes(dialog).every((box) => box.checked)).toBe(true);
  });
});

describe("event dates export: the download", () => {
  it("a row's link exports that one date: one event, named after its day, and the dialog stays open", async () => {
    await render("event-complete-de");
    const dialog = await openDialog();
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: tr("de", "event.ics.downloadOne", {
          date: "6.4.2030 18:00 — 21:00",
        }),
      })
    );
    const { text, events, file } = await lastFile();
    expect(events).toBe(1);
    expect(file.download).toBe("event-complete-de-2030-04-06.ics");
    expect(file.href).toBe("blob:test");
    expect(text).toContain("DTSTART:20300406T160000Z");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("the row's link exports that date whatever is ticked", async () => {
    await render("event-complete-de");
    const dialog = await openDialog();
    fireEvent.click(boxes(dialog)[0]);
    await waitFor(() =>
      expect(boxes(dialog).every((box) => !box.checked)).toBe(true)
    );
    fireEvent.click(
      within(dialog).getAllByRole("button", {
        name: /als \.ics herunterladen/,
      })[0]
    );
    expect((await lastFile()).events).toBe(1);
  });

  it("the footer button exports the ticked dates as one file of the right type", async () => {
    await render("event-complete-de");
    const dialog = await openDialog();
    fireEvent.click(boxes(dialog)[2]);
    await waitFor(() => expect(exportButton(dialog, "de", 3)).toBeTruthy());
    fireEvent.click(exportButton(dialog, "de", 3));
    const { text, events, file } = await lastFile();
    expect(events).toBe(3);
    expect(file.download).toBe("event-complete-de.ics");
    expect(must(blobs.at(-1)).type).toBe("text/calendar;charset=utf-8");
    // the second date was cleared
    expect(text).not.toContain("DTSTART:20300406T160000Z");
    expect(text).toContain("DTSTART:20300330T170000Z");
    expect(text).toContain("DTSTART:20300413T160000Z");
    expect(text).toContain("DTSTART:20300420T090000Z");
    expect(text).toContain(
      "\r\nURL:" +
        window.location.origin +
        "/veranstaltung/event-complete-de/\r\n"
    );
  });

  it("the whole list, folded dates included, is one file of twelve events", async () => {
    await render("event-12-dates-de");
    const dialog = await openDialog();
    fireEvent.click(exportButton(dialog, "de", 12));
    expect((await lastFile()).events).toBe(12);
  });

  it("a single-date event exports its one date", async () => {
    await render("event-1-date-de");
    const dialog = await openDialog();
    fireEvent.click(exportButton(dialog, "de", 1));
    const { events, file } = await lastFile();
    expect(events).toBe(1);
    expect(file.download).toBe("event-1-date-de-2030-04-04.ics");
  });

  // the event page shows the full address of an event with its own place; the file has to name the same place
  it.each([
    ["event-own-place-no-venue-de", "Siegfriedstraße 100\\, 10365 Berlin"],
    ["event-own-place-and-venue-de", "Gundelfinger Straße 20\\, 10318 Berlin"],
  ])(
    "an event with its own place exports its full address as the place (%s)",
    async (slug, address) => {
      await render(slug);
      const dialog = await openDialog();
      fireEvent.click(exportButton(dialog, "de", 1));
      const unfolded = (await lastFile()).text.replace(/\r\n /g, "");
      expect(unfolded).toMatch(
        new RegExp(
          `\\r\\nLOCATION:[^\\r]*${address.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`
        )
      );
    }
  );

  it("English twin: the English names, the English routes and the English texts", async () => {
    await render("event-complete-en", "en");
    const dialog = await openDialog("en");
    expect(
      within(dialog).getByText(inRow(tr("en", "event.ics.hint")))
    ).toBeTruthy();
    fireEvent.click(exportButton(dialog, "en", 4));
    const { text: folded, events, file } = await lastFile();
    const text = folded.replace(/\r\n /g, "");
    expect(events).toBe(4);
    expect(file.download).toBe("event-complete-en.ics");
    expect(text).toContain(
      `\r\nURL:${window.location.origin}/en/event/event-complete-en/\r\n`
    );
    expect(text).toContain("/en/location/lichtenberg-town-hall/");
    expect(text).toContain("SUMMARY:Event: complete (EN)");
    expect(text).not.toContain("/ort/");
  });
});
