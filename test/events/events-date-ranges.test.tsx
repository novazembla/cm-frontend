import { eventClauses, optionalEventClauses } from "../support/eventClauses";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import {
  callsOf,
  eventRow,
  resetApolloCache,
  settingsWithTaxonomies,
  stubGraphql,
  type GqlCall,
} from "../map/graphqlStub";
import VeranstaltungenFilterPage from "~/pages/veranstaltungen/[filter]";
import { must } from "../support/must";

vi.mock("~/services/CultureMap", () => ({
  CultureMap: class {
    showCurrentView() {
      // the real calendar re-renders its view; the stand-in has nothing to do
    }
  },
}));

const Page = (props: ComponentProps<typeof VeranstaltungenFilterPage>) => (
  <VeranstaltungenFilterPage {...props} />
);

let calls: GqlCall[];

/** The date window the page asks for at `now` with the given filter segment. */
async function windowFor(now: Date, filter: string) {
  vi.useFakeTimers({ toFake: ["Date"], now });
  calls = stubGraphql({
    events: () => ({
      events: { __typename: "EventList", totalCount: 1, events: [eventRow(1)] },
    }),
  });
  await resetApolloCache();
  await renderApp({
    Component: Page,
    locale: "de",
    pageProps: { filter, frontendSettings: settingsWithTaxonomies },
  });
  const range = () =>
    callsOf(calls, "events")
      .map((c) => optionalEventClauses(c.variables.where))
      .filter((and) => and?.[0]?.dates?.some?.AND)
      .at(-1);
  await waitFor(() => expect(range()).toBeDefined());
  const [{ dates }] = must(range());
  const [gte, lt] = dates.some.AND.map((c) => Object.values<string>(c.date)[0]);
  const lookAhead = must(
    eventClauses(must(callsOf(calls, "events").at(-1)).variables.where).at(-1)
  ).dates.some.date.lt;
  cleanup();
  vi.useRealTimers();
  return { gte, lt, lookAhead };
}

const local = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d).toISOString();
const at1037 = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d, 10, 37);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.history.replaceState(null, "", "/");
});
afterEach(() => vi.useRealTimers());

it("runs in Berlin time (the date arithmetic below depends on it)", () => {
  expect(new Date(2030, 2, 31, 12).getTimezoneOffset()).toBe(-120);
  expect(new Date(2030, 2, 28, 12).getTimezoneOffset()).toBe(-60);
});

describe("event date ranges away from a clock change (March 4 to 10, 2030: Monday to Sunday)", () => {
  it("today: from this midnight to the next", async () => {
    expect(await windowFor(at1037(2030, 3, 6), "date=today")).toMatchObject({
      gte: local(2030, 3, 6),
      lt: local(2030, 3, 7),
    });
  });

  it("tomorrow: the next day", async () => {
    expect(await windowFor(at1037(2030, 3, 6), "date=tomorrow")).toMatchObject({
      gte: local(2030, 3, 7),
      lt: local(2030, 3, 8),
    });
  });

  it("7 days: today and the six days after", async () => {
    expect(await windowFor(at1037(2030, 3, 6), "date=7days")).toMatchObject({
      gte: local(2030, 3, 6),
      lt: local(2030, 3, 13),
    });
  });

  it("an own date: that day only, taken from the address", async () => {
    expect(
      await windowFor(at1037(2030, 3, 6), "date=ownDate&customDate=2030-03-20")
    ).toMatchObject({
      gte: local(2030, 3, 20),
      lt: local(2030, 3, 21),
    });
  });

  it("no range: no date clause besides the look-ahead", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: at1037(2030, 3, 6) });
    calls = stubGraphql({
      events: () => ({
        events: { __typename: "EventList", totalCount: 0, events: [] },
      }),
    });
    await resetApolloCache();
    await renderApp({
      Component: Page,
      locale: "de",
      pageProps: {
        filter: "date=all",
        frontendSettings: settingsWithTaxonomies,
      },
    });
    await waitFor(() =>
      expect(callsOf(calls, "events").length).toBeGreaterThan(1)
    );
    expect(
      eventClauses(must(callsOf(calls, "events").at(-1)).variables.where)
    ).toHaveLength(1);
  });

  it.each([
    ["Monday", 4],
    ["Tuesday", 5],
    ["Wednesday", 6],
    ["Thursday", 7],
    ["Friday", 8],
  ])("weekend on a %s: the coming Saturday and Sunday", async (_day, d) => {
    expect(await windowFor(at1037(2030, 3, d), "date=weekend")).toMatchObject({
      gte: local(2030, 3, 9),
      lt: local(2030, 3, 11),
    });
  });

  it("weekend on a Saturday and a Sunday is the weekend that is running", async () => {
    for (const d of [9, 10]) {
      const now = at1037(2030, 3, d);
      const { gte, lt } = await windowFor(now, "date=weekend");
      expect
        .soft(new Date(gte).getTime(), `begin on March ${d}`)
        .toBeLessThanOrEqual(now.getTime());
      expect.soft(lt, `end on March ${d}`).toBe(local(2030, 3, 11));
    }
  });
});

describe("event date ranges across a clock change", () => {
  it("the pinned Thursday (March 28): today is March 28", async () => {
    expect(await windowFor(at1037(2030, 3, 28), "date=today")).toMatchObject({
      gte: local(2030, 3, 28),
      lt: local(2030, 3, 29),
    });
  });

  it("the pinned Thursday: tomorrow is March 29", async () => {
    expect(await windowFor(at1037(2030, 3, 28), "date=tomorrow")).toMatchObject(
      {
        gte: local(2030, 3, 29),
        lt: local(2030, 3, 30),
      }
    );
  });

  it("every window ends at a local midnight, also when a clock change lies inside it", async () => {
    const cases: [string, Date, string, string, string][] = [
      [
        "today on the short day (March 31)",
        at1037(2030, 3, 31),
        "date=today",
        local(2030, 3, 31),
        local(2030, 4, 1),
      ],
      [
        "today on the long day (October 27)",
        at1037(2030, 10, 27),
        "date=today",
        local(2030, 10, 27),
        local(2030, 10, 28),
      ],
      [
        "tomorrow, from Saturday March 30",
        at1037(2030, 3, 30),
        "date=tomorrow",
        local(2030, 3, 31),
        local(2030, 4, 1),
      ],
      [
        "weekend, from the pinned Thursday",
        at1037(2030, 3, 28),
        "date=weekend",
        local(2030, 3, 30),
        local(2030, 4, 1),
      ],
      [
        "7 days, from the pinned Thursday",
        at1037(2030, 3, 28),
        "date=7days",
        local(2030, 3, 28),
        local(2030, 4, 4),
      ],
      [
        "own date March 31",
        at1037(2030, 3, 28),
        "date=ownDate&customDate=2030-03-31",
        local(2030, 3, 31),
        local(2030, 4, 1),
      ],
    ];
    for (const [name, now, filter, gte, lt] of cases) {
      const got = await windowFor(now, filter);
      expect.soft(got.gte, `${name}: begin`).toBe(gte);
      expect.soft(got.lt, `${name}: end`).toBe(lt);
    }
  });

  it("the look-ahead window of 100 days ends at a local midnight, also across a clock change", async () => {
    const { lookAhead } = await windowFor(at1037(2030, 3, 28), "date=today");
    expect(lookAhead).toBe(local(2030, 7, 6));
  });
});

describe("own date through the calendar", () => {
  it("choosing a day in the calendar asks for that day", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: at1037(2030, 3, 6) });
    calls = stubGraphql({
      events: () => ({
        events: { __typename: "EventList", totalCount: 0, events: [] },
      }),
    });
    await resetApolloCache();
    await renderApp({
      Component: Page,
      locale: "de",
      pageProps: {
        filter: "date=ownDate&customDate=2030-03-06",
        frontendSettings: settingsWithTaxonomies,
      },
    });
    await waitFor(() =>
      expect(
        screen.getAllByRole("button").some((b) => b.textContent === "20")
      ).toBe(true)
    );
    fireEvent.click(
      must(screen.getAllByRole("button").find((b) => b.textContent === "20"))
    );
    await waitFor(() => {
      const and = eventClauses(
        must(callsOf(calls, "events").at(-1)).variables.where
      );
      expect(must(must(and[0]).dates.some.AND[0]).date.gte).toBe(
        local(2030, 3, 20)
      );
    });
    expect(
      must(
        must(
          eventClauses(must(callsOf(calls, "events").at(-1)).variables.where)[0]
        ).dates.some.AND[1]
      ).date.lt
    ).toBe(local(2030, 3, 21));
  });
});
