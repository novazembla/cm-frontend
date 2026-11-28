import { AttributionControl, Map as MapLibreMap, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { NextRouter } from "next/router";
import type { AppConfig } from "~/types";
import type { AppTranslationHelper } from "~/hooks/useAppTranslations";

import { MapPopup } from "./MapPopup";
import { MapViewClustered } from "./MapViewClustered";
import { MapViewUnclustered } from "./MapViewUnclustered";
import { MapClusterDetail } from "./MapClusterDetail";
import { MapUserLocation } from "./MapUserLocation";
import { MapHighlights, MapHighlightType } from "./MapHighlights";
import { MapTour, MapTourType } from "./MapTour";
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
  geoJsonAllData: any = null;
  geoJsonAllDataWithoutReducedVisibility: any = null;
  reducedVisibilityTermIds: number[] = [];

  intitiallyFitToBounds: boolean = true;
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
  private resolveBaseData: () => void = () => {};
  ready = false;
  onLoadJobs: any[] = [];
  currentView = "clustered";
  views: Record<string, any> = {};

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

    this.views["clustered"] = new MapViewClustered(this);
    this.views["unclustered"] = new MapViewUnclustered(this);
  }

  init(ref: HTMLDivElement, setIsLoaded: Function, isEmbed: boolean) {
    const self = this;

    self.mapContainerRef = null;
    self.isEmbed = isEmbed;

    self.ready = false;
    self.styleLoaded = false;
    self.loaded = false;
    self.onLoadJobs = [];
    self.fitRequested = false;

    const testHooks = testHooksEnabled();

    self.map = new MapLibreMap({
      container: ref,
      style: self.config.mapStyleJsonUrl,
      center: [self.config.lng, self.config.lat],
      zoom: self.config.zoom,
      maxBounds: self.config.bounds,
      minZoom: self.config.minZoom,
      maxZoom: self.config.maxZoom,
      attributionControl: false,
      ...(testHooks ? { fadeDuration: 0 } : {}),
    });
    // groups of an earlier map are gone with it
    self.clusterDetail.reset();
    if (testHooks) installMapProbe(self.map);
    self.map.addControl(
      new AttributionControl({
        customAttribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="nofollow noreferrer">OpenStreetMap contributors</a>',
      }),
      "bottom-right"
    );

    self.onLoadJobs.push(async (resolve?: any) => {
      if (self.currentView in self.views) {
        self.views[self.currentView].setData();
        setTimeout(() => {
          self.views[self.currentView].render();
          if (self.intitiallyFitToBounds && !self.fitRequested) {
            self.showFirstView();
          }
          self.setInitallyFitToBounds(true);
          if (typeof resolve !== "undefined") resolve(true);
        }, 100);
      }
    });

    const process = async () => {
      if (self.ready) return;
      self.ready = true;

      if (typeof setIsLoaded === "function") setIsLoaded.call(null, true);

      self.onLoadJobs.forEach(async (f) => {
        await new Promise(f);
      });
    };

    const maybeProcess = async () => {
      if (self.baseDataLoaded && self.styleLoaded && self.loaded)
        await process();
    };

    self.map.once("style.load", () => {
      self.styleLoaded = true;
      maybeProcess();
    });
    self.map.once("load", () => {
      self.loaded = true;

      self?.map?.on("movestart", (e) => {
        self.isAnimating = (e as any)?.cmAnimation === true;
        // A move of the visitor (drag, wheel, touch, keyboard, the map's own buttons) carries the DOM event; moves
        // by the code and the map's own resize do not. Places whose leg was clicked may open their group again.
        if ((e as any)?.originalEvent) self.clusterDetail.liftClosedMarks();
      });

      self?.map?.on("moveend", () => {
        self.isAnimating = false;
      });
      maybeProcess();
    });

    if (typeof window !== "undefined") {
      const useEmptyData = () => {
        const empty = { type: "FeatureCollection", features: [] } as any;
        self.geoJsonAllData = empty;
        self.geoJsonAllDataWithoutReducedVisibility = {
          type: "FeatureCollection",
          features: [],
        } as any;
        self.baseDataLoaded = true;
        self.resolveBaseData();
        maybeProcess();
      };

      fetch(`${self.config.apiUrl}/geojson`)
        .then(async (response) => {
          const data = response.ok ? await response.json() : null;

          if (
            data &&
            data.type === "FeatureCollection" &&
            Array.isArray(data.features)
          ) {
            self.geoJsonAllData = data;

            self.geoJsonAllDataWithoutReducedVisibility = {
              type: data.type,
              features: data.features.filter(
                (feature: any) =>
                  !this.reducedVisibilityTermIds.includes(
                    feature?.properties?.primaryTermId ?? 0
                  )
              ),
            };

            self.baseDataLoaded = true;
            self.resolveBaseData();

            maybeProcess();
          } else {
            useEmptyData();
          }
        })
        .catch(useEmptyData);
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
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        const map = self.map;
        if (!map) return;
        const padding = self.getBoundsPadding();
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

      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  /**
   * Eases to the camera that shows the bounds inside the padding, no closer than `options.maxZoom` and no further
   * out than `options.minZoom` (the map's own limit unless given). The padding only places the fit: none stays on
   * the map, as the map's limits do not count it.
   */
  fitToBounds = (bounds: any, options: any = {}) => {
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
    const self = this;
    if (self.map) {
      self.map.setCenter([lng, lat]);
    }
  }
  
  setView(view: string) {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        Object.keys(self.views).forEach((v: string) => {
          if (v !== view) {
            self.views[v].clear();
          }
        });
        self.popup.hide();
        // another view shows other groups
        self.clusterDetail.reset();
        self.views[view].setData();

        setTimeout(() => {
          self.views[view].render();
          self.views[view].show();
          if (typeof resolve !== "undefined") resolve(true);
        }, 100);

        self.currentView = view;
      };

      if (view === self.currentView && self.views[view]?.isDataSet) return;

      if (!self.ready) {
        self.currentView = view;
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  hideCurrentView() {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        self.popup.hide();
        self.clusterDetail.hideAll();
        self.views[self.currentView].hide();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  showCurrentView() {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        // the groups stay as they are: the page shows the view again on every navigation
        self.popup.hide();
        self.views[self.currentView].show();

        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  renderCurrentView() {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        self.popup.hide();
        self.views[self.currentView].render();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  setCurrentViewData(data?: any, show?: boolean) {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        self.popup.hide();
        // the view closes the groups when the data is another
        self.views[self.currentView].setData(data);

        if (show) {
          setTimeout(() => {
            self.views[self.currentView].show();
            if (typeof resolve !== "undefined") resolve(true);
          }, 100);
        }
      };

      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  setFilteredViewData(ids: any[]) {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        self.popup.hide();

        if (self.geoJsonAllData && self.geoJsonAllData?.features?.length) {
          self.views[self.currentView].setData({
            type: "FeatureCollection",
            features: self.geoJsonAllData?.features.filter((f: any) =>
              ids.includes(f?.properties?.id)
            ),
          });
          if (typeof resolve !== "undefined") resolve(true);
        } else {
          self.views[self.currentView].setData({
            type: "FeatureCollection",
            features: [],
          });
          setTimeout(() => {
            self.views[self.currentView].show();
            if (typeof resolve !== "undefined") resolve(true);
          }, 100);
        }
      };

      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  fitToCurrentViewBounds() {
    const self = this;
    if (self.map) {
      self.fitRequested = true;
      const run = async (resolve?: any) => {
        self.popup.hide();
        self.clusterDetail.hideAll();
        self.views[self.currentView].fitToBounds();
        // nothing to fit (a filter with no place): the first view is not held back
        if (!self.views[self.currentView].hasPlaces) self.fitRequested = false;
        if (typeof resolve !== "undefined") resolve(true);
      };

      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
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
      (feature: any) => pinKind(feature?.properties) === "event"
    );
  }

  /**
   * The ids of the event pins that match a filter. Locations are filtered by the list's
   * own query; the event pins come from the feed, asked with the same filter. Without
   * text and terms nothing is asked: the events of the base data are used. Any failure
   * gives no event ids, so the locations are still drawn.
   */
  async loadEventPinIds(filter: EventPinFilter): Promise<string[]> {
    const self = this;
    try {
      const queries = eventPinRequests(filter);

      if (!queries.length) {
        await self.baseData;
        return eventPinIdsOf(
          [self.geoJsonAllData],
          self.reducedVisibilityTermIds,
          filter.hideReducedVisibility
        );
      }

      const answers = await Promise.all(
        queries.map(async (query) => {
          const response = await fetch(`${self.config.apiUrl}/geojson${query}`);
          const data = response.ok ? await response.json() : null;
          if (
            !data ||
            data.type !== "FeatureCollection" ||
            !Array.isArray(data.features)
          ) {
            throw new Error("The feed answered with something else than features");
          }
          return data;
        })
      );

      return eventPinIdsOf(
        answers,
        self.reducedVisibilityTermIds,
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
    slug: any,
    flyTo?: [number, number],
    fromLeg?: { clusterId: number; placeId: string }
  ) {
    const self = this;

    if (!slug) return null;

    self.popup.hide();
    if (fromLeg) self.clusterDetail.closeAfterLegClick(fromLeg.clusterId, fromLeg.placeId);

    if (self.isEmbed && typeof window !== "undefined") {
      window.open(`${self.config.baseUrl}${slug}`, "_blank");
    } else {
      if (flyTo) self.panTo(flyTo[0], flyTo[1], true);
      self.router.push(slug);
    }
  }

  setTourStops(stops: MapTourType[]) {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        const stopsGeoJSON = {
          features: [
            ...stops.reduce((features: any, tourStop: any, index: number) => {
              features.push({
                type: "Feature",
                geometry: {
                  coordinates: [tourStop.lng ?? 0.0, tourStop.lat ?? 0.0],
                  type: "Point",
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
              });
              features.push({
                type: "Feature",
                geometry: {
                  coordinates: [tourStop.lng ?? 0.0, tourStop.lat ?? 0.0],
                  type: "Point",
                },
                properties: {
                  id: `loc-number-${tourStop.id}`,
                  number: tourStop?.number,
                  highlightNumber: !!tourStop.highlight,
                },
              });
              return features;
            }, []),
          ],
          type: "FeatureCollection",
        };

        self.tour.setTourStopsData(stopsGeoJSON);
        self.tour.renderStops();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  setTourPath(path: any) {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        self.tour.setTourPathData(path);
        self.tour.renderPath();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  fitToCurrentTourBounds() {
    const self = this;
    if (self.map) {
      self.fitRequested = true;
      const run = async (resolve?: any) => {
        self.popup.hide();
        self.clusterDetail.hideAll();
        self.tour.fitToBounds();
        if (typeof resolve !== "undefined") resolve(true);
      };

      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  clearTour() {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        self.tour.clear();
        self.setView("clustered");
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  setHighlights(highlights: MapHighlightType[]) {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        const data = {
          features: highlights.reduce((features: any, highlight: any) => {
            const kind = highlight.type === "event" ? "event" : "location";
            const prefix = kind === "event" ? "evt-" : "loc-";
            features.push({
              type: "Feature",
              geometry: {
                coordinates: [highlight.lng ?? 0.0, highlight.lat ?? 0.0],
                type: "Point",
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
            });
            features.push({
              type: "Feature",
              geometry: {
                coordinates: [highlight.lng ?? 0.0, highlight.lat ?? 0.0],
                type: "Point",
              },
              properties: {
                id: `${prefix}${highlight.id}`,
                type: kind,
                color: highlight.color,
                strokeColor: "transparent",
                radius: 16,
                strokeWidth: 0,
              },
            });
            return features;
          }, []),
          type: "FeatureCollection",
        };

        self.highlights.setData(data);
        self.highlights.render();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  clearHighlights() {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        self.highlights.clear();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  setUserLocation(lng: number, lat: number) {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        self.userLocation.setData(lng, lat);
        self.userLocation.render();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  clearUserLocation() {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        self.userLocation.clear();
        if (typeof resolve !== "undefined") resolve(true);
      };
      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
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
    lng: number,
    lat: number,
    withDrawer?: boolean,
    withVerticalScroller?: boolean
  ) {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        if (isNaN(lng) || isNaN(lat)) return;
        self.map?.stop();
        // a move by the code, not the visitor's
        self.map?.setPadding(
          {
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
          },
          { cmAnimation: true }
        );
        self.map?.panTo(
          [lng, lat],
          {
            animate: true,
            duration: 1000,
            essential: true,
            offset: self.getCenterOffset(withDrawer, withVerticalScroller),
          },
          {
            cmAnimation: true,
          }
        );
        if (typeof resolve !== "undefined") resolve(true);
      };

      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  moveTo(
    lng: number,
    lat: number,
    withDrawer?: boolean,
    withVerticalScroller?: boolean
  ) {
    const self = this;
    if (self.map) {
      const run = async (resolve?: any) => {
        if (isNaN(lng) || isNaN(lat)) return;
        self.map?.stop();
        // a move by the code, not the visitor's
        self.map?.setPadding(
          {
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
          },
          { cmAnimation: true }
        );
        self.map?.panTo(
          [lng, lat],
          {
            animate: false,
            duration: 0,
            essential: false,
            offset: self.getCenterOffset(withDrawer, withVerticalScroller),
          },
          {
            cmAnimation: true,
          }
        );
        if (typeof resolve !== "undefined") resolve(true);
      };

      if (!self.ready) {
        self.onLoadJobs.push(run);
      } else {
        run();
      }
    }
  }

  panOrMoveTo(
    lng: number,
    lat: number,
    withDrawer?: boolean,
    withVerticalScroller?: boolean
  ) {
    const self = this;
    if (self.map) {
      if (self.firstPanOrMove) {
        self.moveTo(lng, lat, withDrawer, withVerticalScroller);
        self.firstPanOrMove = false;
      } else {
        self.panTo(lng, lat, withDrawer, withVerticalScroller);
      } 
    }
  }

  toggleLayersVisibility = (layers: string[], visibility: "visible" | "none") => {
    const self = this;
    if (!self.map) return;

    layers.forEach((l) => {
      if (this?.map?.getLayer(l)) {
        this?.map?.setLayoutProperty(l, "visibility", visibility);
      }
    });
  };

  removeLayers = (layers: string[]) => {
    const self = this;
    if (!self.map) return;

    layers.forEach((l) => {
      if (this?.map?.getLayer(l)) {
        self.map?.removeLayer(l);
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
      return map.queryRenderedFeatures(undefined, { layers: [layerId] }).map((f) => ({
        id: f.id,
        properties: { ...f.properties },
        geometryType: f.geometry.type,
        coordinates:
          f.geometry.type === "Point" ? [...(f.geometry.coordinates as [number, number])] : undefined,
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
  Object.defineProperty(probe, "idleCount", { get: () => idleCount, enumerable: true });
  Object.defineProperty(window, "cmMapProbe", {
    value: Object.freeze(probe),
    configurable: true,
    enumerable: true,
    writable: false,
  });
}
