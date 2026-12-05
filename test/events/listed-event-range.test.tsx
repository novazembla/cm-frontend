import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { resetViewport, setViewport } from "../support/viewport";
import { ListedEvent } from "~/components/ui/ListedEvent";

// The event list card of an event that runs over several days and has already begun: "From <begin>", then
// "Until <end>". On the desktop layout the end date sits on a second line; the label and the date stay apart.

const runningEvent = {
  __typename: "Event",
  id: 7,
  title: { de: "Mehrtägig", en: "Several days" },
  slug: { de: "mehrtaegig", en: "several-days" },
  firstEventDate: "2030-03-20T10:00:00.000Z",
  lastEventDate: "2030-04-11T10:00:00.000Z",
  address: null,
  fullAddress: null,
  terms: [],
  dates: [
    {
      begin: "2030-03-20T10:00:00.000Z",
      end: "2030-03-20T12:00:00.000Z",
      date: "2030-03-20T10:00:00.000Z",
    },
    {
      begin: "2030-04-11T10:00:00.000Z",
      end: "2030-04-11T12:00:00.000Z",
      date: "2030-04-11T10:00:00.000Z",
    },
  ],
};

const Card = () => <ListedEvent event={runningEvent} />;

beforeEach(() => {
  // 28 March 2030: the event has begun, so the card shows the end
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2030, 2, 28, 10, 37) });
});
afterEach(() => {
  vi.useRealTimers();
  resetViewport();
});

describe("event list card of a running multi-day event", () => {
  it.each([
    ["de", "Bis 11.4.2030"],
    ["en", "Until 11/04/2030"],
  ] as const)(
    "desktop (%s): a space between the label and the end date",
    async (locale, expected) => {
      setViewport("desktop");
      await renderApp({ Component: Card, locale });
      const card = screen.getByRole("article");
      expect(card.textContent).toContain(expected);
    }
  );

  it.each([
    ["de", /bis 11\.4\.2030/i],
    ["en", /until 11\/04\/2030/i],
  ] as const)(
    "mobile (%s): the end date follows the label after a space",
    async (locale, expected) => {
      setViewport("mobile");
      await renderApp({ Component: Card, locale });
      expect(screen.getByRole("article").textContent).toMatch(expected);
    }
  );
});
