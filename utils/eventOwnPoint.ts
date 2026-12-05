import type { CultureMap } from "~/services/CultureMap";
import type { ParsedSettings } from "~/provider/SettingsContext";
import { getLocationColors } from "./locationColors";

// An event with its own place is shown at its own point; lat and lng are only
// meant when the flag is on, 0 is not a point.
export const hasOwnPoint = (
  event:
    | {
        hasOwnPlace?: boolean | null;
        lat?: number | null;
        lng?: number | null;
      }
    | null
    | undefined
) =>
  !!event?.hasOwnPlace &&
  typeof event?.lat === "number" &&
  typeof event?.lng === "number" &&
  (event.lat !== 0 || event.lng !== 0);

// The colour of the event's own pin on the map; when the map's data is not
// there yet or has no such pin, the colour of the given venue, and the default
// colour without a venue.
export const getOwnPinColor = (
  cultureMap: CultureMap | null,
  event: { id: number },
  venue: Parameters<typeof getLocationColors>[0],
  settings: ParsedSettings | null
) => {
  const pinColor = cultureMap?.geoJsonAllData?.features?.find(
    (feature) => feature?.properties?.id === `evt-${event.id}`
  )?.properties?.color;
  return typeof pinColor === "string" && pinColor !== ""
    ? pinColor
    : getLocationColors(venue ?? {}, settings).color;
};
