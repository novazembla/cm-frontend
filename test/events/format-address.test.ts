import { describe, expect, it } from "vitest";
import { formatAddress } from "~/utils/formatAddress";

// The short form of a venue address that the calendar export writes: two lines, empty parts skipped.

describe("formatAddress", () => {
  it("a full address gives the street line and the post code line, and leaves out co and street2", () => {
    expect(
      formatAddress({
        co: "c/o Verein",
        street1: "Treskowallee",
        houseNumber: "112",
        street2: "Hof 2",
        postCode: "10318",
        city: "Berlin",
      })
    ).toEqual(["Treskowallee 112", "10318 Berlin"]);
  });

  it("empty parts are skipped", () => {
    expect(
      formatAddress({
        street1: "Weg",
        houseNumber: "",
        postCode: "",
        city: "Berlin",
      })
    ).toEqual(["Weg", "Berlin"]);
    expect(
      formatAddress({
        street1: "",
        houseNumber: "7",
        postCode: "10115",
        city: "",
      })
    ).toEqual(["7", "10115"]);
    expect(
      formatAddress({
        co: "x",
        street1: " ",
        houseNumber: " ",
        postCode: "",
        city: "",
      })
    ).toEqual([]);
  });

  it("a post code sent as a number is written as it is", () => {
    expect(
      formatAddress({
        street1: "Weg",
        houseNumber: "1",
        postCode: 1067,
        city: "Dresden",
      })
    ).toEqual(["Weg 1", "1067 Dresden"]);
  });

  it("no address, null or something else gives no lines", () => {
    expect(formatAddress(undefined)).toEqual([]);
    expect(formatAddress(null)).toEqual([]);
    expect(formatAddress({})).toEqual([]);
    expect(formatAddress("Marktplatz 1" as never)).toEqual([]);
  });
});
