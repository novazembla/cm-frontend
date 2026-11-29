import { describe, expect, it } from "vitest";
import { planBatches } from "~/utils/listBatches";

const asPairs = (count: number, pageSize: number) =>
  planBatches(count, pageSize).map((b) => [b.pageIndex, b.pageSize]);

describe("the requests that load a list again", () => {
  it.each([
    [150, 50, [[0, 150]]],
    [
      350,
      50,
      [
        [0, 300],
        [6, 50],
      ],
    ],
    [
      500,
      50,
      [
        [0, 300],
        [2, 150],
        [9, 50],
      ],
    ],
    [
      1000,
      50,
      [
        [0, 300],
        [1, 300],
        [2, 300],
        [9, 100],
      ],
    ],
    [150, 20, [[0, 160]]],
    [
      350,
      20,
      [
        [0, 300],
        [5, 60],
      ],
    ],
    [
      500,
      20,
      [
        [0, 300],
        [3, 100],
        [4, 100],
      ],
    ],
    [
      1000,
      20,
      [
        [0, 300],
        [1, 300],
        [2, 300],
        [9, 100],
      ],
    ],
  ])("%i items in pages of %i", (count, pageSize, expected) => {
    expect(asPairs(count, pageSize)).toEqual(expected);
  });

  it("asks for nothing when nothing was loaded", () => {
    expect(planBatches(0, 50)).toEqual([]);
    expect(planBatches(-3, 20)).toEqual([]);
  });

  it("rounds a last, short page up to the whole page", () => {
    expect(asPairs(116, 50)).toEqual([[0, 150]]);
    expect(asPairs(35, 20)).toEqual([[0, 40]]);
  });

  describe.each([50, 20])("pages of %i", (pageSize) => {
    it("covers the pages exactly, in order, in aligned requests of at most 300", () => {
      for (let pages = 1; pages <= 200; pages++) {
        const batches = planBatches(pages * pageSize, pageSize);
        let next = 0;
        for (const batch of batches) {
          const offset = batch.pageIndex * batch.pageSize;
          expect(Number.isInteger(batch.pageIndex)).toBe(true);
          expect(batch.pageSize % pageSize).toBe(0);
          expect(batch.pageSize).toBeLessThanOrEqual(300);
          expect(offset % batch.pageSize).toBe(0);
          expect(offset).toBe(next);
          expect(offset).toBeLessThan(pages * pageSize);
          next = offset + batch.pageSize;
        }
        expect(next).toBe(pages * pageSize);
        expect(batches.length).toBeLessThanOrEqual(
          Math.ceil((pages * pageSize) / 300) + 4
        );
      }
    });
  });
});
