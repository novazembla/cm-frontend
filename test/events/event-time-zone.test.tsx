import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { screen } from "@testing-library/react";
import { createTestRouter, renderApp } from "../support/renderApp";
import * as veranstaltungPage from "~/pages/veranstaltung/[slug]";
import { ListedEvent } from "~/components/ui/ListedEvent";
import { CardEvent } from "~/components/ui/CardEvent";
import { pinDateText } from "~/services/mapPins";
import { world } from "../fixtures/world";
import { resetViewport, setViewport } from "../support/viewport";
import { must } from "../support/must";

// Every date and time of an event is Berlin time, whatever the zone of the visitor's browser (rule "Event times are
// Berlin time", docs/rules/site.md). These tests run the browser in New York, four or five hours behind Berlin, so a
// date that the code formats in the browser's zone shows another day or hour. The zone is set for this file only (and
// restored after it), so the result does not depend on the TZ of the command that starts the run.
//
// The API sends the day of a date as Berlin midnight in UTC ("2030-04-03T22:00:00.000Z" is 4 April, 00:00 in Berlin)
// and begin and end as the instants of the start and the end.

const REAL_TZ = process.env.TZ;

beforeAll(() => {
  process.env.TZ = "America/New_York";
});
afterAll(() => {
  if (REAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = REAL_TZ;
});
beforeEach(() => {
  // Thursday 28 March 2030, 10:37 in New York: before every date used below
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
});
afterEach(() => {
  vi.useRealTimers();
  resetViewport();
});

// a copy: the recorded answer is shared by every test of the run
const eventOf = (slug: string) =>
  structuredClone(
    (world.answer("frontendSettings+event", { slug }) as any).data.event
  );

const renderPage = (event: any) =>
  renderApp({
    Component: (props: any) => <veranstaltungPage.default {...props} />,
    locale: "de",
    pageProps: { frontendSettings: world.settings, event },
    router: createTestRouter("de", {
      query: { slug: event.slug.de },
      asPath: `/veranstaltung/${event.slug.de}`,
    }),
  });

const renderCard = (Card: any, event: unknown) =>
  renderApp({
    Component: () => <Card event={event} />,
    locale: "de",
    pageProps: { frontendSettings: world.settings },
  });

const cardText = () =>
  (screen.getByRole("article").textContent ?? "").replace(/\s+/g, " ");

// 4 April 2030, 19:00 to 21:00 in Berlin
const single = () => eventOf("event-1-date-de");
// 31 March to 15 June 2030, every Sunday 10:00 to 12:00 in Berlin
const series = () => eventOf("event-12-dates-de");

// a card event with the shape the list sends, built from the recorded single date
const listed = (over: Record<string, unknown>) => ({
  ...single(),
  ...over,
});

describe("event times in Berlin: the test zone", () => {
  it("the browser of this file is in New York", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(
      "America/New_York"
    );
  });
});

describe("event times in Berlin: event page", () => {
  it("[BUG] FE-5901 a single date shows its Berlin day and Berlin times", async () => {
    await renderPage(single());
    expect(screen.queryByText("4.4.2030 19:00 — 21:00")).not.toBeNull();
  });

  it("[BUG] FE-5901 the list of further dates shows the Berlin day and Berlin times of each date", async () => {
    await renderPage(series());
    const block = must(screen.getByText("Weitere Termine").parentElement);
    const text = (block.textContent ?? "").replace(/\s+/g, " ");
    expect(text).toContain("31.3.2030 10:00 — 12:00");
    expect(text).toContain("7.4.2030 10:00 — 12:00");
  });

  it("[BUG] FE-5901 the range above the list names the Berlin first and last day", async () => {
    await renderPage(series());
    // the series has not begun on 28 March: "Ab <first day>"
    expect(screen.queryByText(/^Ab 31\.3\.2030/)).not.toBeNull();
  });

  it("[BUG] FE-5904 a date whose begin and end are Berlin midnight shows no time", async () => {
    const event = single();
    event.dates = [
      {
        ...event.dates[0],
        begin: "2030-04-03T22:00:00.000Z",
        end: "2030-04-03T22:00:00.000Z",
      },
    ];
    await renderPage(event);
    // only the day, whichever day it is: this test is about the missing time
    expect(screen.queryByText(/^\d{1,2}\.\d{1,2}\.2030$/)).not.toBeNull();
  });
});

describe("event times in Berlin: event list card", () => {
  it("[BUG] FE-5902 a single date shows its Berlin day and Berlin begin time", async () => {
    await renderApp({
      Component: () => <ListedEvent event={single()} />,
      locale: "de",
    });
    expect(screen.getByRole("article").textContent).toContain("4.4.2030");
    expect(screen.getByRole("article").textContent).toContain("19:00 UHR");
  });

  it("[BUG] FE-5902 an event that has not begun shows its Berlin first day", async () => {
    setViewport("desktop");
    await renderApp({
      Component: () => <ListedEvent event={series()} />,
      locale: "de",
    });
    expect(screen.getByRole("article").textContent).toContain("Ab 31.3.2030");
  });

  it("[BUG] FE-5902 a running event shows its Berlin last day", async () => {
    setViewport("desktop");
    vi.setSystemTime(new Date(2030, 3, 10, 10, 0));
    await renderApp({
      Component: () => <ListedEvent event={series()} />,
      locale: "de",
    });
    expect(screen.getByRole("article").textContent).toContain("16.6.2030");
  });
});

describe("event times in Berlin: event card", () => {
  it("[BUG] FE-5903 a single date shows its Berlin day", async () => {
    await renderCard(CardEvent, single());
    expect(cardText()).toContain("4.4.2030");
  });

  it("[BUG] FE-5903 an event that has not begun shows its Berlin first day", async () => {
    await renderCard(CardEvent, listed({ ...series() }));
    expect(cardText()).toContain("Ab 31.3.2030");
  });

  it("[BUG] FE-5903 a running event shows its Berlin last day", async () => {
    vi.setSystemTime(new Date(2030, 3, 10, 10, 0));
    await renderCard(CardEvent, series());
    expect(cardText()).toContain("Bis 16.6.2030");
  });
});

describe("event times in Berlin: map popup", () => {
  it("the day of an event pin is the Berlin day, not the browser's", () => {
    // 22:30 UTC on 1 June is 00:30 in Berlin on 2 June, and 18:30 in New York on 1 June
    const props = {
      type: "event",
      firstEventDate: "2025-06-01T22:30:00.000Z",
      lastEventDate: "2025-06-01T22:30:00.000Z",
    };
    expect(pinDateText(props, "de")).toBe("02.06.2025");
    expect(pinDateText(props, "en")).toBe("02/06/2025");
  });
});
