import { getLocationColors } from "./locationColors";

// An event with its own place is shown at its own point; lat and lng are only
// meant when the flag is on, 0 is not a point.
export const hasOwnPoint = (event: any) =>
  !!event?.hasOwnPlace &&
  typeof event?.lat === "number" &&
  typeof event?.lng === "number" &&
  (event.lat !== 0 || event.lng !== 0);

// The colour of the event's own pin on the map; when the map's data is not
// there yet or has no such pin, the colour of the given venue, and the default
// colour without a venue.
export const getOwnPinColor = (
  cultureMap: any,
  event: any,
  venue: any,
  settings: any
) => {
  const pinColor = cultureMap?.geoJsonAllData?.features?.find(
    (feature: any) => feature?.properties?.id === `evt-${event.id}`
  )?.properties?.color;
  return typeof pinColor === "string" && pinColor !== ""
    ? pinColor
    : getLocationColors(venue ?? {}, settings).color;
};
