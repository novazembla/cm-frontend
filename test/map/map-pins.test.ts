import { describe, expect, it } from "vitest";
import type { AppTranslationHelper } from "~/hooks/useAppTranslations";
import type { TextValue } from "~/types/api";
import { detailPath } from "~/utils/detailPath";
import {
  eventPinIdsOf,
  eventPinRequests,
  pinDateText,
  pinKind,
  pinPath,
} from "~/services/mapPins";

// A stand-in with the two members the pin helpers read; the real helper needs a running i18n instance.
const helper = (language: string) =>
  ({
    i18n: { language },
    getMultilangValue: (value: TextValue) =>
      typeof value === "string"
        ? value
        : (value?.[language] ?? value?.de ?? ""),
  }) as unknown as AppTranslationHelper;

const feature = (id: string, primaryTermId: number | null = null) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [13.4, 52.5] },
  properties: { id, primaryTermId },
});
const answer = (...features: ReturnType<typeof feature>[]) => ({
  type: "FeatureCollection",
  features,
});

describe("pinKind", () => {
  it("a feature of the old feed, without a type, is a location", () => {
    expect(pinKind({ id: "loc-1" })).toBe("location");
    expect(pinKind(undefined)).toBe("location");
  });

  it("only the type 'event' makes an event", () => {
    expect(pinKind({ type: "event" })).toBe("event");
    expect(pinKind({ type: "location" })).toBe("location");
    expect(pinKind({ type: "something" })).toBe("location");
  });
});

describe("detailPath", () => {
  it("German addresses", () => {
    expect(detailPath("location", "a", "de")).toBe("/ort/a");
    expect(detailPath("event", "a", "de")).toBe("/veranstaltung/a");
  });

  it("English addresses, without an /en prefix", () => {
    expect(detailPath("location", "a", "en")).toBe("/location/a");
    expect(detailPath("event", "a", "en")).toBe("/event/a");
  });
});

describe("pinPath", () => {
  it("a location without a type opens the location page", () => {
    expect(pinPath({ slug: { de: "ort-eins" } }, helper("de"))).toBe(
      "/ort/ort-eins"
    );
  });

  it("an event opens the event page in the page language", () => {
    const props = {
      type: "event" as const,
      slug: { de: "fest", en: "feast" },
    };
    expect(pinPath(props, helper("de"))).toBe("/veranstaltung/fest");
    expect(pinPath(props, helper("en"))).toBe("/event/feast");
  });

  it("a pin without a slug has no page", () => {
    expect(pinPath({ type: "event" }, helper("de"))).toBeNull();
  });
});

describe("eventPinRequests", () => {
  const base = {
    s: "",
    terms: [] as number[],
    and: false,
    hideReducedVisibility: true,
  };

  it("no text and no terms: nothing to ask", () => {
    expect(eventPinRequests(base)).toEqual([]);
    expect(eventPinRequests({ ...base, and: true })).toEqual([]);
  });

  it("the text counts only when it is longer than two characters, trimmed", () => {
    expect(eventPinRequests({ ...base, s: "ab" })).toEqual([]);
    expect(eventPinRequests({ ...base, s: " ab " })).toEqual([]);
    expect(eventPinRequests({ ...base, s: " abc " })).toEqual(["?s=abc"]);
  });

  it("a short text next to terms asks for the terms only", () => {
    expect(eventPinRequests({ ...base, s: "ab", terms: [4] })).toEqual([
      "?terms=4",
    ]);
  });

  it("terms alone: one request, with and=1 when every term is wanted", () => {
    expect(eventPinRequests({ ...base, terms: [4, 5] })).toEqual([
      "?terms=4,5",
    ]);
    expect(eventPinRequests({ ...base, terms: [4, 5], and: true })).toEqual([
      "?terms=4,5&and=1",
    ]);
  });

  it("text and any term: two requests, the list wants both", () => {
    expect(eventPinRequests({ ...base, s: "kunst", terms: [4, 5] })).toEqual([
      "?s=kunst",
      "?terms=4,5",
    ]);
  });

  it("text and every term: one request, the feed combines them with and", () => {
    expect(
      eventPinRequests({ ...base, s: "kunst", terms: [4, 5], and: true })
    ).toEqual(["?s=kunst&terms=4,5&and=1"]);
  });

  it("the text is encoded", () => {
    expect(eventPinRequests({ ...base, s: "a&b c" })).toEqual(["?s=a%26b%20c"]);
  });
});

describe("eventPinIdsOf", () => {
  it("takes the event ids only, not the locations", () => {
    expect(
      eventPinIdsOf(
        [answer(feature("loc-1"), feature("evt-2"), feature("evt-3"))],
        [],
        true
      )
    ).toEqual(["evt-2", "evt-3"]);
  });

  it("keeps the ids that are in every answer, in the order of the first", () => {
    const first = answer(feature("evt-3"), feature("evt-1"), feature("evt-2"));
    const second = answer(feature("evt-2"), feature("evt-3"));
    expect(eventPinIdsOf([first, second], [], true)).toEqual([
      "evt-3",
      "evt-2",
    ]);
  });

  it("an answer without events empties the intersection", () => {
    expect(
      eventPinIdsOf(
        [answer(feature("evt-1")), answer(feature("loc-1"))],
        [],
        true
      )
    ).toEqual([]);
  });

  it("drops events of a reduced-visibility term when no institution type is chosen", () => {
    const a = answer(
      feature("evt-1", 12),
      feature("evt-2", 5),
      feature("evt-3", null)
    );
    expect(eventPinIdsOf([a], [12], true)).toEqual(["evt-2", "evt-3"]);
  });

  it("keeps them when an institution type is chosen", () => {
    const a = answer(feature("evt-1", 12), feature("evt-2", 5));
    expect(eventPinIdsOf([a], [12], false)).toEqual(["evt-1", "evt-2"]);
  });

  it("no answers: no ids", () => {
    expect(eventPinIdsOf([], [], true)).toEqual([]);
  });
});

describe("pinDateText", () => {
  const event = (first: string | null, last: string | null) => ({
    type: "event" as const,
    firstEventDate: first,
    lastEventDate: last,
  });

  it("a location has no dates", () => {
    expect(pinDateText({ id: "loc-1" }, "de")).toBeNull();
    expect(
      pinDateText(
        { type: "location", firstEventDate: "2025-06-02T10:00:00.000Z" },
        "de"
      )
    ).toBeNull();
  });

  it("an event without dates has none", () => {
    expect(pinDateText(event(null, null), "de")).toBeNull();
  });

  it("one day: the date once, German and English notation", () => {
    const props = event("2025-06-02T10:00:00.000Z", "2025-06-02T18:00:00.000Z");
    expect(pinDateText(props, "de")).toBe("02.06.2025");
    expect(pinDateText(props, "en")).toBe("02/06/2025");
  });

  it("several days: first and last", () => {
    expect(
      pinDateText(
        event("2025-06-02T10:00:00.000Z", "2025-06-05T10:00:00.000Z"),
        "de"
      )
    ).toBe("02.06.2025 – 05.06.2025");
  });

  it("the day is the Berlin day: 22:30 UTC in summer is already the next day", () => {
    expect(
      pinDateText(
        event("2025-06-02T22:30:00.000Z", "2025-06-02T22:30:00.000Z"),
        "de"
      )
    ).toBe("03.06.2025");
    // winter time: 23:30 UTC is the next day, 22:30 UTC is not
    expect(
      pinDateText(
        event("2025-01-10T22:30:00.000Z", "2025-01-10T23:30:00.000Z"),
        "de"
      )
    ).toBe("10.01.2025 – 11.01.2025");
  });

  it("an event with only one date shows it", () => {
    expect(pinDateText(event("2025-06-02T10:00:00.000Z", null), "de")).toBe(
      "02.06.2025"
    );
  });
});
