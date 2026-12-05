import { describe, expect, it } from "vitest";
import { eventAccessibilityTerms } from "~/utils/eventAccessibilityTerms";

// Which accessibility terms the event page shows: the event's own, or else the union of its venues' terms.

const ACCESS = 7;
const term = (
  id: number,
  taxonomyId: number,
  iconKey: string | null = `icon-${id}.png`
) => ({
  id,
  taxonomyId,
  iconKey,
  name: { de: `T${id}`, en: `T${id}` },
  slug: { de: `t${id}`, en: `t${id}` },
});

describe("eventAccessibilityTerms", () => {
  it("own terms win over the venues' terms", () => {
    const own = [term(1, ACCESS)];
    expect(
      eventAccessibilityTerms(own, [{ terms: [term(2, ACCESS)] }], ACCESS)
    ).toEqual(own);
  });

  it("none of its own and one venue: the venue's accessibility terms", () => {
    const venue = { terms: [term(2, ACCESS), term(3, 4), term(5, ACCESS)] };
    expect(
      eventAccessibilityTerms([], [venue], ACCESS).map((t) => t.id)
    ).toEqual([2, 5]);
    expect(
      eventAccessibilityTerms(undefined, [venue], ACCESS).map((t) => t.id)
    ).toEqual([2, 5]);
  });

  it("none of its own and two venues with an overlap: each term once, in the order met", () => {
    const venues = [
      { terms: [term(2, ACCESS), term(3, ACCESS)] },
      { terms: [term(3, ACCESS), term(4, ACCESS)] },
    ];
    expect(
      eventAccessibilityTerms([], venues, ACCESS).map((t) => t.id)
    ).toEqual([2, 3, 4]);
  });

  it("no venue, or venues without terms: nothing", () => {
    expect(eventAccessibilityTerms([], [], ACCESS)).toEqual([]);
    expect(eventAccessibilityTerms([], undefined, ACCESS)).toEqual([]);
    expect(eventAccessibilityTerms([], [{ terms: null }, {}], ACCESS)).toEqual(
      []
    );
  });

  it("a venue term of another taxonomy is ignored", () => {
    expect(
      eventAccessibilityTerms([], [{ terms: [term(3, 4), term(9, 8)] }], ACCESS)
    ).toEqual([]);
  });

  it("the taxonomy id may be a string, as in the settings", () => {
    expect(
      eventAccessibilityTerms(
        [],
        [{ terms: [term(2, ACCESS)] }],
        String(ACCESS)
      ).map((t) => t.id)
    ).toEqual([2]);
  });

  it("no known accessibility taxonomy: nothing is inherited", () => {
    expect(
      eventAccessibilityTerms([], [{ terms: [term(2, ACCESS)] }], undefined)
    ).toEqual([]);
  });

  it("a term without an icon key passes through (the display hides it)", () => {
    const bare = term(2, ACCESS, null);
    expect(eventAccessibilityTerms([], [{ terms: [bare] }], ACCESS)).toEqual([
      bare,
    ]);
  });
  it("an event with its own place inherits none of its venues' terms", () => {
    const venue = { terms: [term(2, ACCESS)] };
    expect(eventAccessibilityTerms([], [venue], ACCESS, true)).toEqual([]);
    expect(eventAccessibilityTerms(undefined, [venue], ACCESS, true)).toEqual(
      []
    );
  });

  it("an event with its own place keeps its own terms", () => {
    const own = [term(1, ACCESS)];
    expect(
      eventAccessibilityTerms(own, [{ terms: [term(2, ACCESS)] }], ACCESS, true)
    ).toEqual(own);
  });
});
