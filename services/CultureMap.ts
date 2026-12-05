// fallow-ignore-file unused-class-member -- called from the modules through the map context and by name in tests; fallow does not follow the context value.
import {
  AttributionControl,
  type CameraForBoundsOptions,
  type LngLatBoundsLike,
  Map as MapLibreMap,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { NextRouter } from "next/router";
import type { AppConfig } from "~/types";
import type { AppTranslationHelper } from "~/hooks/useAppTranslations";

import { MapPopup } from "./MapPopup";
import { MapViewClustered } from "./MapViewClustered";
import { MapViewUnclustered } from "./MapViewUnclustered";
import { MapClusterDetail } from "./MapClusterDetail";
import { MapUserLocation } from "./MapUserLocation";
import { MapHighlights } from "./MapHighlights";
import { MapTour } from "./MapTour";
import {
  type FeedCollection,
  type HighlightsCollection,
  isFeedCollection,
  type LoadJob,
  type MapHighlightType,
  type MapTourType,
  type MapViewName,
  type TourPath,
  type TourStopsCollection,
} from "./mapTypes";
import {
  type EventPinFilter,
  eventPinIdsOf,
  eventPinRequests,
  pinKind,
} from "./mapPins";

// The worker is a file of the package; the bundler turns this URL into a served asset.
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString()
);

export class CultureMap {
  POPUP_OFFSET_MOUSE = [0, -25] as [number, number];
  POPUP_OFFSET_TOUCH = [53, 27] as [number, number];

  MAX_BOUNDS_ZOOM = 14;
  ZOOM_LEVEL_HIDE_ADJUSTOR = 0.5;

  isAnimating = false;
  clickBlock = false;

  highlights: MapHighlights;
  userLocation: MapUserLocation;

  router: NextRouter;
  map: MapLibreMap | null;
  mapContainerRef: HTMLDivElement | null;
  tHelper: AppTranslationHelper;
  config: AppConfig;
  popup: MapPopup;
  clusterDetail: MapClusterDetail;
  tour: MapTour;

  locationId: number | null;
  overlayZoomLevel: number;
  geoJsonAllData: FeedCollection | null = null;
  geoJsonAllDataWithoutReducedVisibility: FeedCollection | null = null;
  reducedVisibilityTermIds: number[] = [];

  intitiallyFitToBounds = true;
  // Set once the map has been asked to fit the places (a filter, a tour, an embed): the first view then must not
  // cut that fit off when the load job gets to it.
  fitRequested = false;
  isEmbed = false;
  loaded = false;
  firstPanOrMove = true;
  styleLoaded = false;
  baseDataLoaded = false;
  // Settles when the base data is there, whether it was loaded or replaced by an empty one.
  baseData: Promise<void>;
  private resolveBaseData: () => void = () => {
    // replaced by the promise executor in the constructor
  };
  ready = false;
  onLoadJobs: LoadJob[] = [];
  currentView: MapViewName = "clustered";
  views: { clustered: MapViewClustered; unclustered: MapViewUnclustered };

  constructor(
    router: NextRouter,
    tHelper: AppTranslationHelper,
    config: AppConfig,
    reducedVisibilityTermIds: number[]
  ) {
    this.map = null;
    this.mapContainerRef = null;
    this.locationId = null;

    this.config = config;
    this.tHelper = tHelper;
    this.reducedVisibilityTermIds = reducedVisibilityTermIds;
    this.router = router;
    this.overlayZoomLevel = 0;
    this.baseData = new Promise<void>((resolve) => {
      this.resolveBaseData = resolve;
    });

    this.popup = new MapPopup(this);
    this.clusterDetail = new MapClusterDetail(this);
    this.highlights = new MapHighlights(this);
    this.userLocation = new MapUserLocation(this);
    this.tour = new MapTour(this);

    this.views = {
      clustered: new MapViewClustered(this),
      unclustered: new MapViewUnclustered(this),
    };
  }

  init(
    ref: HTMLDivElement,
    setIsLoaded: (isLoaded: boolean) => void,
    isEmbed: boolean
  ) {
    this.mapContainerRef = null;
    this.isEmbed = isEmbed;

    this.ready = false;
    this.styleLoaded = false;
    this.loaded = false;
    this.onLoadJobs = [];
    this.fitRequested = false;

    const testHooks = testHooksEnabled();

    this.map = new MapLibreMap({
      container: ref,
      style: this.config.mapStyleJsonUrl,
      center: [this.config.lng, this.config.lat],
      zoom: this.config.zoom,
      maxBounds: this.config.bounds,
      minZoom: this.config.minZoom,
      maxZoom: this.config.maxZoom,
      attributionControl: false,
      ...(testHooks ? { fadeDuration: 0 } : {}),
    });
    // groups of an earlier map are gone with it
    this.clusterDetail.reset();
    if (testHooks) installMapProbe(this.map);
    this.map.addControl(
      new AttributionControl({
        customAttribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="nofollow noreferrer">OpenStreetMap contributors</a>',
      }),
      "bottom-right"
    );

    this.onLoadJobs.push(async (resolve?: (value: unknown) => void) => {
      if (this.currentView in this.views) {
        this.views[this.currentView].setData();
        setTimeout(() => {
          this.views[this.currentView].render();
          if (this.intitiallyFitToBounds && !this.fitRequested) {
            this.showFirstView();
          }
          this.setInitallyFitToBounds(true);
          if (typeof resolve !== "undefined") resolve(true);
        }, 100);
      }
    });

    const process = async () => {
      if (this.ready) return;
      this.ready = true;

      if (typeof setIsLoaded === "function") setIsLoaded.call(null, true);

      for (const f of this.onLoadJobs) {
        void new Promise(f);
      }
    };

    const maybeProcess = async () => {
      if (this.baseDataLoaded && this.styleLoaded && this.loaded)
        await process();
    };

    this.map.once("style.load", () => {
      this.styleLoaded = true;
      void maybeProcess();
    });
    this.map.once("load", () => {
      this.loaded = true;

      this.map?.on("movestart", (e) => {
        this.isAnimating =
          (e as typeof e & { cmAnimation?: boolean })?.cmAnimation === true;
        // A move of the visitor (drag, wheel, touch, keyboard, the map's own buttons) carries the DOM event; moves
        // by the code and the map's own resize do not. Places whose leg was clicked may open their group again.
        if (e?.originalEvent) this.clusterDetail.liftClosedMarks();
      });

      this.map?.on("moveend", () => {
        this.isAnimating = false;
      });
      void maybeProcess();
    });

    if (typeof window !== "undefined") {
      const fallBackToEmptyData = () => {
        this.geoJsonAllData = { type: "FeatureCollection", features: [] };
        this.geoJsonAllDataWithoutReducedVisibility = {
          type: "FeatureCollection",
          features: [],
        };
        this.baseDataLoaded = true;
        this.resolveBaseData();
        void maybeProcess();
      };

      fetch(`${this.config.apiUrl}/geojson`)
        .then(async (response) => {
          const data: unknown = response.ok ? await response.json() : null;

          if (isFeedCollection(data)) {
            this.geoJsonAllData = data;

            this.geoJsonAllDataWithoutReducedVisibility = {
              type: data.type,
              features: data.features.filter(
                (feature) =>
                  !this.reducedVisibilityTermIds.includes(
                    feature?.properties?.primaryTermId ?? 0
                  )
              ),
            };

            this.baseDataLoaded = true;
            this.resolveBaseData();

            void maybeProcess();
          } else {
            fallBackToEmptyData();
          }
        })
        .catch(fallBackToEmptyData);
    }
  }

  inBounds = (coordinates: number[]) => {
    if (
      coordinates[0] < this.config.bounds[0][0] ||
      coordinates[0] > this.config.bounds[1][0]
    )
      return false;
    if (
      coordinates[1] < this.config.bounds[0][1] ||
      coordinates[1] > this.config.bounds[1][1]
    )
      return false;
    return true;
  };

  /**
   * The map's first view: the configured centre and zoom, placed in the part of the screen that the drawer leaves
   * free. It does not fit the places, and it leaves no padding on the map.
   */
  showFirstView() {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        const map = this.map;
        if (!map) return;
        const padding = this.getBoundsPadding();
        map.easeTo(
          {
            center: map.getCenter(),
            zoom: map.getZoom(),
            // the configured centre in the part the drawer leaves free: only the drawer counts, not the controls on the right
            offset: [
              (padding.left - Math.min(padding.right, 40)) / 2,
              (padding.top - padding.bottom) / 2,
            ],
          },
          { cmAnimation: true }
        );
        if (typeof resolve !== "undefined") resolve(true);
      };

      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  /**
   * Eases to the camera that shows the bounds inside the padding, no closer than `options.maxZoom` and no further
   * out than `options.minZoom` (the map's own limit unless given). The padding only places the fit: none stays on
   * the map, as the map's limits do not count it.
   */
  fitToBounds = (
    bounds: LngLatBoundsLike,
    options: CameraForBoundsOptions & {
      minZoom?: number;
      animate?: boolean;
    } = {}
  ) => {
    const map = this.map;
    if (!map) return;
    this.fitRequested = true;

    const { minZoom, animate, ...cameraOptions } = options;
    // a frame too small for the padding has no camera: the fit then ignores the padding
    const camera =
      map.cameraForBounds(bounds, cameraOptions) ??
      map.cameraForBounds(bounds, { maxZoom: cameraOptions.maxZoom });

    if (!camera) return;

    map.easeTo(
      {
        center: camera.center,
        zoom: Math.max(camera.zoom ?? 0, minZoom ?? this.config.minZoom),
        bearing: camera.bearing,
        ...(animate === undefined ? {} : { animate }),
      },
      { cmAnimation: true }
    );
  };

  clearOnloadJobs = () => (this.onLoadJobs = []);

  setInitallyFitToBounds = (flag: boolean) =>
    (this.intitiallyFitToBounds = flag);

  setCenter(lng: number, lat: number) {
    if (this.map) {
      this.map.setCenter([lng, lat]);
    }
  }

  setView(view: MapViewName) {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        for (const [name, v] of Object.entries(this.views)) {
          if (name !== view) v.clear();
        }
        this.popup.hide();
        // another view shows other groups
        this.clusterDetail.reset();
        this.views[view].setData();

        setTimeout(() => {
          this.views[view].render();
          this.views[view].show();
          if (typeof resolve !== "undefined") resolve(true);
        }, 100);

        this.currentView = view;
      };

      if (view === this.currentView && this.views[view]?.isDataSet) return;

      if (!this.ready) {
        this.currentView = view;
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  hideCurrentView() {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        this.popup.hide();
        this.clusterDetail.hideAll();
        this.views[this.currentView].hide();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  showCurrentView() {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        // the groups stay as they are: the page shows the view again on every navigation
        this.popup.hide();
        this.views[this.currentView].show();

        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  renderCurrentView() {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        this.popup.hide();
        this.views[this.currentView].render();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  setCurrentViewData(data?: FeedCollection, show?: boolean) {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        this.popup.hide();
        // the view closes the groups when the data is another
        this.views[this.currentView].setData(data);

        if (show) {
          setTimeout(() => {
            this.views[this.currentView].show();
            if (typeof resolve !== "undefined") resolve(true);
          }, 100);
        }
      };

      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  setFilteredViewData(ids: string[]) {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        this.popup.hide();

        if (this.geoJsonAllData?.features?.length) {
          this.views[this.currentView].setData({
            type: "FeatureCollection",
            features: this.geoJsonAllData?.features.filter((f) =>
              ids.includes(f?.properties?.id)
            ),
          });
          if (typeof resolve !== "undefined") resolve(true);
        } else {
          this.views[this.currentView].setData({
            type: "FeatureCollection",
            features: [],
          });
          setTimeout(() => {
            this.views[this.currentView].show();
            if (typeof resolve !== "undefined") resolve(true);
          }, 100);
        }
      };

      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  fitToCurrentViewBounds() {
    if (this.map) {
      this.fitRequested = true;
      const run = async (resolve?: (value: unknown) => void) => {
        this.popup.hide();
        this.clusterDetail.hideAll();
        this.views[this.currentView].fitToBounds();
        // nothing to fit (a filter with no place): the first view is not held back
        if (!this.views[this.currentView].hasPlaces) this.fitRequested = false;
        if (typeof resolve !== "undefined") resolve(true);
      };

      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  /**
   * Whether the map's base data holds at least one event with an own place. It
   * waits for the feed; a feed that fails answers false, one that never answers
   * never resolves.
   */
  async hasEventPins(): Promise<boolean> {
    await this.baseData;
    return (this.geoJsonAllData?.features ?? []).some(
      (feature) => pinKind(feature?.properties) === "event"
    );
  }

  /**
   * The ids of the event pins that match a filter. Locations are filtered by the list's
   * own query; the event pins come from the feed, asked with the same filter. Without
   * text and terms nothing is asked: the events of the base data are used. Any failure
   * gives no event ids, so the locations are still drawn.
   */
  async loadEventPinIds(filter: EventPinFilter): Promise<string[]> {
    try {
      const queries = eventPinRequests(filter);

      if (!queries.length) {
        await this.baseData;
        return eventPinIdsOf(
          [this.geoJsonAllData],
          this.reducedVisibilityTermIds,
          filter.hideReducedVisibility
        );
      }

      const answers = await Promise.all(
        queries.map(async (query) => {
          const response = await fetch(`${this.config.apiUrl}/geojson${query}`);
          const data: unknown = response.ok ? await response.json() : null;
          if (!isFeedCollection(data)) {
            throw new Error(
              "The feed answered with something else than features"
            );
          }
          return data;
        })
      );

      return eventPinIdsOf(
        answers,
        this.reducedVisibilityTermIds,
        filter.hideReducedVisibility
      );
    } catch (err) {
      return [];
    }
  }

  /**
   * Opens the page of a pin. Off the embed, a point to fly to centres the map there
   * before the page changes. `fromLeg` names the spider leg that was used (its group and its
   * place): that group closes and stays closed until the visitor moves the map or clicks the group (also in an embed, where the page opens
   * in a tab of its own).
   */
  onMapPointNavigate(
    slug: string | null | undefined,
    flyTo?: [number, number],
    fromLeg?: { clusterId: number; placeId: string }
  ): null | undefined {
    if (!slug) return null;

    this.popup.hide();
    if (fromLeg)
      this.clusterDetail.closeAfterLegClick(fromLeg.clusterId, fromLeg.placeId);

    if (this.isEmbed && typeof window !== "undefined") {
      window.open(`${this.config.baseUrl}${slug}`, "_blank");
    } else {
      if (flyTo) this.panTo(flyTo[0], flyTo[1], true);
      void this.router.push(slug);
    }
  }

  setTourStops(stops: MapTourType[]) {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        const stopsGeoJSON: TourStopsCollection = {
          features: stops.flatMap((tourStop) => [
            {
              type: "Feature" as const,
              geometry: {
                coordinates: [tourStop.lng ?? 0.0, tourStop.lat ?? 0.0],
                type: "Point" as const,
              },
              properties: {
                id: `loc-${tourStop.id}`,
                color: tourStop.color,
                highlight: !!tourStop.highlight,
                title: tourStop.title,
                slug: tourStop.slug,
                strokeColor: "transparent",
                radius: 16,
                strokeWidth: 0,
              },
            },
            {
              type: "Feature" as const,
              geometry: {
                coordinates: [tourStop.lng ?? 0.0, tourStop.lat ?? 0.0],
                type: "Point" as const,
              },
              properties: {
                id: `loc-number-${tourStop.id}`,
                number: tourStop?.number,
                highlightNumber: !!tourStop.highlight,
              },
            },
          ]),
          type: "FeatureCollection",
        };

        this.tour.setTourStopsData(stopsGeoJSON);
        this.tour.renderStops();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  setTourPath(path: TourPath) {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        this.tour.setTourPathData(path);
        this.tour.renderPath();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  fitToCurrentTourBounds() {
    if (this.map) {
      this.fitRequested = true;
      const run = async (resolve?: (value: unknown) => void) => {
        this.popup.hide();
        this.clusterDetail.hideAll();
        this.tour.fitToBounds();
        if (typeof resolve !== "undefined") resolve(true);
      };

      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  clearTour() {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        this.tour.clear();
        this.setView("clustered");
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  setHighlights(highlights: MapHighlightType[]) {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        const data: HighlightsCollection = {
          features: highlights.flatMap((highlight) => {
            // a highlight without a point is not drawn
            if (
              typeof highlight.lng !== "number" ||
              typeof highlight.lat !== "number" ||
              !Number.isFinite(highlight.lng) ||
              !Number.isFinite(highlight.lat)
            )
              return [];
            const kind = highlight.type === "event" ? "event" : "location";
            const prefix = kind === "event" ? "evt-" : "loc-";
            return [
              {
                type: "Feature" as const,
                geometry: {
                  coordinates: [highlight.lng, highlight.lat],
                  type: "Point" as const,
                },
                properties: {
                  id: `${prefix}${highlight.id}`,
                  type: kind,
                  color: "#fff",
                  strokeColor: highlight.color,
                  radius: 20,
                  strokeWidth: 2,
                  title: highlight.title,
                  slug: highlight.slug,
                },
              },
              {
                type: "Feature" as const,
                geometry: {
                  coordinates: [highlight.lng, highlight.lat],
                  type: "Point" as const,
                },
                properties: {
                  id: `${prefix}${highlight.id}`,
                  type: kind,
                  color: highlight.color,
                  strokeColor: "transparent",
                  radius: 16,
                  strokeWidth: 0,
                },
              },
            ];
          }),
          type: "FeatureCollection",
        };

        this.highlights.setData(data);
        this.highlights.render();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  clearHighlights() {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        this.highlights.clear();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  setUserLocation(lng: number, lat: number) {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        this.userLocation.setData(lng, lat);
        this.userLocation.render();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  clearUserLocation() {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        this.userLocation.clear();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  getCenterOffset(
    withDrawer?: boolean,
    withVerticalScroller?: boolean
  ): [number, number] {
    if (typeof window === "undefined") return [0, 0];

    const isMobile = window.matchMedia("(max-width: 44.9999em)").matches;
    const isTablet = window.matchMedia(
      "(min-width: 45em) and (max-width: 74.9999em)"
    ).matches;
    const isTabletWide = window.matchMedia(
      "(min-width: 62em) and (max-width: 74.9999em)"
    ).matches;
    const isDesktop = window.matchMedia(
      "(min-width: 75em) and (max-width: 119.9999em)"
    ).matches;

    if (isMobile) {
      return withDrawer
        ? [window.innerWidth * 0.4, 30]
        : withVerticalScroller
          ? [0, -(window.innerHeight * 0.25)]
          : [0, 30];
    } else if (isTablet && !isTabletWide) {
      return withDrawer ? [window.innerWidth * 0.4, 30] : [0, 30];
    } else if (isTabletWide) {
      return [window.innerWidth * 0.3333, 30];
    } else if (isDesktop) {
      return [(window.innerWidth - 725) / 2, 40];
    } else {
      return [(695 + (window.innerWidth * 0.08 - 55)) / 2, 40];
    }
  }

  /**
   * Whether the map is at its deepest zoom, where every group is open. The map stops at exactly `maxZoom`; the margin
   * only takes float noise, as a larger one would count zoom 17's groups, drawn up to there, as the deepest.
   */
  isAtMaxZoom(zoom: number | undefined = this.map?.getZoom()) {
    return zoom !== undefined && zoom >= this.config.maxZoom - 1e-6;
  }

  getBoundsPadding() {
    if (typeof window === "undefined")
      return {
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
      };

    const isMobileBand = window.matchMedia("(max-width: 44.9999em)").matches;
    const isWideBand = window.matchMedia("(min-width: 62em)").matches;
    // The buttons on the right (their distance from the edge, their size and some air), plus the radius of a group's
    // bubble, as the fit places the centre of a point: the drawn pins and bubbles stay clear of the buttons.
    const right = (isMobileBand ? 58 : isWideBand ? 90 : 75) + 24;

    // an embed has no drawer: only a margin to the frame
    if (this.isEmbed) return { top: 40, right, bottom: 40, left: 40 };

    const isMobile = window.matchMedia("(max-width: 44.9999em)").matches;
    const isTablet = window.matchMedia(
      "(min-width: 45em) and (max-width: 74.9999em)"
    ).matches;
    const isTabletWide = window.matchMedia(
      "(min-width: 62em) and (max-width: 74.9999em)"
    ).matches;
    const isDesktop = window.matchMedia(
      "(min-width: 75em) and (max-width: 119.9999em)"
    ).matches;

    if (isMobile) {
      return {
        top: 80,
        right,
        bottom: 100,
        left: 80,
      };
    } else if (isTablet && !isTabletWide) {
      return {
        top: 80,
        right,
        bottom: 40,
        left: 120,
      };
    } else if (isTabletWide) {
      // the drawer covers two thirds of the width, and its chevron 25 px more (components/app/MainContent.tsx)
      return {
        top: 80,
        right,
        bottom: 40,
        left: window.innerWidth * (2 / 3) + 40,
      };
    } else if (isDesktop) {
      // the drawer's right edge is at 725 px, its chevron 25 px more (components/app/MainContent.tsx)
      return {
        top: 80,
        right,
        bottom: 100,
        left: 725 + 40,
      };
    } else {
      return {
        top: 80,
        right,
        bottom: 100,
        left: 695 + (window.innerWidth * 0.08 - 55) + 40,
      };
    }
  }

  panTo(
    lng: number | null | undefined,
    lat: number | null | undefined,
    withDrawer?: boolean,
    withVerticalScroller?: boolean
  ) {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        if (
          typeof lng !== "number" ||
          typeof lat !== "number" ||
          !Number.isFinite(lng) ||
          !Number.isFinite(lat)
        )
          return;
        this.map?.stop();
        // a move by the code, not the visitor's
        this.map?.setPadding(
          {
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
          },
          { cmAnimation: true }
        );
        this.map?.panTo(
          [lng, lat],
          {
            animate: true,
            duration: 1000,
            essential: true,
            offset: this.getCenterOffset(withDrawer, withVerticalScroller),
          },
          {
            cmAnimation: true,
          }
        );
        if (typeof resolve !== "undefined") resolve(true);
      };

      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  moveTo(
    lng: number | null | undefined,
    lat: number | null | undefined,
    withDrawer?: boolean,
    withVerticalScroller?: boolean
  ) {
    if (this.map) {
      const run = async (resolve?: (value: unknown) => void) => {
        if (
          typeof lng !== "number" ||
          typeof lat !== "number" ||
          !Number.isFinite(lng) ||
          !Number.isFinite(lat)
        )
          return;
        this.map?.stop();
        // a move by the code, not the visitor's
        this.map?.setPadding(
          {
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
          },
          { cmAnimation: true }
        );
        this.map?.panTo(
          [lng, lat],
          {
            animate: false,
            duration: 0,
            essential: false,
            offset: this.getCenterOffset(withDrawer, withVerticalScroller),
          },
          {
            cmAnimation: true,
          }
        );
        if (typeof resolve !== "undefined") resolve(true);
      };

      if (!this.ready) {
        this.onLoadJobs.push(run);
      } else {
        void run();
      }
    }
  }

  panOrMoveTo(
    lng: number | null | undefined,
    lat: number | null | undefined,
    withDrawer?: boolean,
    withVerticalScroller?: boolean
  ) {
    if (this.map) {
      // a missing point moves nothing and keeps the first move a jump
      if (
        typeof lng !== "number" ||
        typeof lat !== "number" ||
        !Number.isFinite(lng) ||
        !Number.isFinite(lat)
      )
        return;
      if (this.firstPanOrMove) {
        this.moveTo(lng, lat, withDrawer, withVerticalScroller);
        this.firstPanOrMove = false;
      } else {
        this.panTo(lng, lat, withDrawer, withVerticalScroller);
      }
    }
  }

  toggleLayersVisibility = (
    layers: string[],
    visibility: "visible" | "none"
  ) => {
    if (!this.map) return;

    layers.forEach((l) => {
      if (this.map?.getLayer(l)) {
        this.map?.setLayoutProperty(l, "visibility", visibility);
      }
    });
  };

  removeLayers = (layers: string[]) => {
    if (!this.map) return;

    layers.forEach((l) => {
      if (this.map?.getLayer(l)) {
        this.map?.removeLayer(l);
      }
    });
  };
}

// Read in a function of its own: `init` has a local named `process`. Next inlines the literal at build time.
function testHooksEnabled() {
  return process.env.NEXT_PUBLIC_TEST_HOOKS === "1";
}

/**
 * Test-only hook, enabled by NEXT_PUBLIC_TEST_HOOKS: a frozen `window.cmMapProbe` that reports the
 * map's state and sets its camera. Every call replaces the property, so it always follows the map that was created last.
 */
function installMapProbe(map: MapLibreMap) {
  if (typeof window === "undefined") return;

  let idle = false;
  let idleCount = 0;
  map.on("idle", () => {
    idle = true;
    idleCount += 1;
  });
  const busy = () => {
    idle = false;
  };
  // `render` comes before `idle` in the same frame, so a re-render without a move also clears it
  map.on("movestart", busy);
  map.on("dataloading", busy);
  map.on("render", busy);

  const probe = {
    zoom: () => map.getZoom(),
    center: () => {
      const c = map.getCenter();
      return { lng: c.lng, lat: c.lat };
    },
    bounds: () => {
      const b = map.getBounds();
      return [
        [b.getWest(), b.getSouth()],
        [b.getEast(), b.getNorth()],
      ];
    },
    hasLayer: (layerId: string) => !!map.getLayer(layerId),
    renderedFeatures: (layerId: string) => {
      if (!map.getLayer(layerId)) return [];
      return map
        .queryRenderedFeatures(undefined, { layers: [layerId] })
        .map((f) => ({
          id: f.id,
          properties: { ...f.properties },
          geometryType: f.geometry.type,
          coordinates:
            f.geometry.type === "Point"
              ? [...(f.geometry.coordinates as [number, number])]
              : undefined,
        }));
    },
    // map.project() is relative to the map container (the canvas's top-left corner); adding the
    // canvas's position gives viewport CSS pixels, which is what a mouse click uses.
    screenPoint: (lng: number, lat: number) => {
      const p = map.project([lng, lat]);
      const r = map.getCanvas().getBoundingClientRect();
      return { x: r.left + p.x, y: r.top + p.y };
    },
    // sets the camera in one step, without an animation
    jumpTo: (lng: number, lat: number, zoom: number) => {
      map.jumpTo({ center: [lng, lat], zoom });
    },
  };
  Object.defineProperty(probe, "idle", { get: () => idle, enumerable: true });
  Object.defineProperty(probe, "idleCount", {
    get: () => idleCount,
    enumerable: true,
  });
  Object.defineProperty(window, "cmMapProbe", {
    value: Object.freeze(probe),
    configurable: true,
    enumerable: true,
    writable: false,
  });
}
