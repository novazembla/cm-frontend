import type {
  EventQueryData,
  EventsQueryData,
  HomepageQueryData,
  LocationIdsQueryData,
  LocationQueryData,
  LocationsQueryData,
  LocationsSearchQueryData,
  PageQueryData,
  QuickSearchQueryData,
  SettingsQueryData,
  TourQueryData,
  ToursQueryData,
} from "~/types/api";

export type WorldData = {
  frontendSettings: SettingsQueryData;
  "homepage+frontendSettings": HomepageQueryData;
  "frontendSettings+location": LocationQueryData;
  "frontendSettings+event": EventQueryData;
  "frontendSettings+tour": TourQueryData;
  "frontendSettings+page": PageQueryData;
  tours: ToursQueryData;
  events: EventsQueryData;
  locations: LocationsQueryData;
  locationsIds: LocationIdsQueryData;
  "locations:embedSearch": LocationsSearchQueryData;
  quickSearch: QuickSearchQueryData;
};
export type WorldKey = keyof WorldData;
