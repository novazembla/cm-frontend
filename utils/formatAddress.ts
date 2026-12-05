// The address of a venue as the lines a visitor would write on an envelope: "street1 houseNumber" and "postCode city".
// Empty parts are left out. The "care of" line and the second street line are not part of the short form.

export type VenueAddress = {
  co?: string | null;
  street1?: string | null;
  houseNumber?: string | null;
  street2?: string | null;
  postCode?: string | number | null;
  city?: string | null;
};

const clean = (value: unknown): string =>
  typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";

const joined = (...parts: unknown[]): string =>
  parts
    .map(clean)
    .filter((part) => part !== "")
    .join(" ");

export function formatAddress(
  address: VenueAddress | null | undefined
): string[] {
  if (!address || typeof address !== "object") return [];
  return [
    joined(address.street1, address.houseNumber),
    joined(address.postCode, address.city),
  ].filter((line) => line !== "");
}
