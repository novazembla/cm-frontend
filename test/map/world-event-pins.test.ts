import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isFeedCollection } from "~/services/mapTypes";
import { must } from "../support/must";

// The recorded `/geojson`: the API's map data carries each event with an own place as an event feature, next to the
// locations. The titles are the seed's own-place events; the pins are drawn by the real map (page tests).

const recorded: unknown = JSON.parse(
  readFileSync(
    join(__dirname, "../fixtures/world/recorded/geojson.json"),
    "utf8"
  )
);
if (!isFeedCollection(recorded)) throw new Error("geojson.json is no feed");
const features = recorded.features;
const events = features.filter((f) => f.properties.type === "event");

describe("the recorded map data: events with an own place", () => {
  it("holds exactly the six own-place events as event features", () => {
    expect(events.map((f) => f.properties.title.de).sort()).toEqual([
      "Event: homepage highlight (DE)",
      "Event: own place and venue (DE)",
      "Event: own place, host 1 (DE)",
      "Event: own place, host 2 (DE)",
      "Event: own place, host 3 (DE)",
      "Event: own place, no venue (DE)",
    ]);
  });

  it("gives each an own point, a colour, both slugs and its dates", () => {
    for (const f of events) {
      expect(f.geometry.type).toBe("Point");
      const [lng, lat] = f.geometry.coordinates;
      expect(Number.isFinite(lng) && Number.isFinite(lat)).toBe(true);
      expect(f.properties.id).toMatch(/^evt-\d+$/);
      expect(f.properties.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(f.properties.slug.de).toMatch(
        /^event-(own-place|homepage-highlight)-/
      );
      expect(f.properties.slug.en).toMatch(
        /^event-(own-place|homepage-highlight)-/
      );
      expect(Date.parse(must(f.properties.firstEventDate))).toBeLessThanOrEqual(
        Date.parse(must(f.properties.lastEventDate))
      );
    }
  });

  it("keeps the locations as location features, and no other event is a pin", () => {
    expect(
      features.filter((f) => f.properties.type === "location").length
    ).toBeGreaterThan(0);
    expect(
      features.every(
        (f) => f.properties.type === "location" || f.properties.type === "event"
      )
    ).toBe(true);
    expect(
      features.some((f) => f.properties.title.de === "Event: complete (DE)")
    ).toBe(false);
  });
});
