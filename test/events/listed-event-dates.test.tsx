import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { resetViewport, setViewport } from "../support/viewport";
import type { EventListItem } from "~/types/api";
import { ListedEvent } from "~/components/ui/ListedEvent";

// The date label of a card in the event list, German: an event that has not begun, one that is running, one on a
// single day, one without dates and one with a date the browser cannot read.

const base = {
  __typename: "Event",
  id: 7,
  title: { de: "Termin", en: "Date" },
  slug: { de: "termin", en: "date" },
  address: null,
  fullAddress: null,
  terms: [],
};
const range = {
  ...base,
  firstEventDate: "2030-04-02T10:00:00.000Z",
  lastEventDate: "2030-04-11T10:00:00.000Z",
  dates: [
    {
      begin: "2030-04-02T10:00:00.000Z",
      end: "2030-04-02T12:00:00.000Z",
      date: "2030-04-02T10:00:00.000Z",
    },
    {
      begin: "2030-04-11T10:00:00.000Z",
      end: "2030-04-11T12:00:00.000Z",
      date: "2030-04-11T10:00:00.000Z",
    },
  ],
};
const single = {
  ...base,
  firstEventDate: "2030-04-02T08:30:00.000Z",
  lastEventDate: "2030-04-02T08:30:00.000Z",
  dates: [
    {
      begin: "2030-04-02T08:30:00.000Z",
      end: "2030-04-02T12:00:00.000Z",
      date: "2030-04-02T08:30:00.000Z",
    },
  ],
};

const show = (event: EventListItem) =>
  renderApp({ Component: () => <ListedEvent event={event} />, locale: "de" });
const card = () => screen.getByRole("article");

beforeEach(() => {
  // 28 March 2030
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
});
afterEach(() => {
  vi.useRealTimers();
  resetViewport();
});

describe("event list card: date label (de)", () => {
  it("an event that has not begun: 'Ab <begin>' and no end", async () => {
    setViewport("desktop");
    await show(range);
    expect(card().textContent).toContain("Ab 2.4.2030");
    expect(card().textContent).not.toContain("11.4.2030");
  });

  it("a running event: 'Von <begin>' and 'Bis <end>' (desktop)", async () => {
    setViewport("desktop");
    vi.setSystemTime(new Date(2030, 3, 5, 10, 0));
    await show(range);
    expect(card().textContent).toContain("Von 2.4.2030");
    expect(card().textContent).toContain("Bis 11.4.2030");
  });

  it("a running event on mobile: the end follows after a space (lower case is only a style)", async () => {
    setViewport("mobile");
    vi.setSystemTime(new Date(2030, 3, 5, 10, 0));
    await show(range);
    expect(card().textContent).toMatch(/Von 2\.4\.2030\s+Bis\s+11\.4\.2030/);
  });

  it("an event on one day: the date and the time of day", async () => {
    setViewport("desktop");
    await show(single);
    expect(card().textContent).toContain("2.4.2030");
    expect(card().textContent).toContain("10:30 UHR");
  });

  it("an event without dates: the 'to be determined' text", async () => {
    setViewport("desktop");
    await show({ ...single, dates: [] });
    expect(card().textContent).not.toContain("2.4.2030");
    expect(card().textContent).toContain(
      "Wird zu einem späteren Zeitpunkt bekannt gegeben"
    );
  });

  it("a single date that cannot be read: the 'to be determined' text, no 'Invalid Date'", async () => {
    setViewport("desktop");
    await show({
      ...single,
      firstEventDate: "not a date",
      dates: [{ begin: "nope", end: "nope", date: "nope" }],
    });
    expect(card().textContent).not.toContain("Invalid Date");
    expect(card().textContent).toContain(
      "Wird zu einem späteren Zeitpunkt bekannt gegeben"
    );
  });

  it("a range whose begin cannot be read: the 'to be determined' text, no 'Invalid Date'", async () => {
    setViewport("desktop");
    await show({ ...range, firstEventDate: "not a date" });
    expect(card().textContent).not.toContain("Invalid Date");
    expect(card().textContent).toContain(
      "Wird zu einem späteren Zeitpunkt bekannt gegeben"
    );
  });
});
