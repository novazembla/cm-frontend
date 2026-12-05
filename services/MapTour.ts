import { primaryInput } from "detect-it";
import {
  type GeoJSONSource,
  LngLatBounds,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import type { CultureMap } from "./CultureMap";
import { MapEventRegistry } from "./mapEvents";
import type { TourPath, TourStopsCollection } from "./mapTypes";

export type { MapTourType } from "./mapTypes";

export class MapTour {
  cultureMap: CultureMap;

  bounds: LngLatBounds;
  events = new MapEventRegistry();
  isVisible = false;
  isDataSet = false;
  isTourStopDataSet = false;
  isPathDataSet = false;

  layers: string[] = [
    "tourStops",
    "tourStopsHighlight",
    "tourStopsHighlightDot",
    "tourStopsHighlightNumber",
    "tourStopNumbers",
  ];

  constructor(cultureMap: CultureMap) {
    this.cultureMap = cultureMap;
    this.bounds = new LngLatBounds(
      [this.cultureMap.config.lng, this.cultureMap.config.lat],
      [this.cultureMap.config.lng, this.cultureMap.config.lat]
    );
  }

  setTourPathData(path: TourPath) {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map) return;

      if (!this.cultureMap.map.getSource("tourPath")) {
        this.cultureMap.map.addSource("tourPath", {
          type: "geojson",
          data: path,
        });
      } else {
        void this.cultureMap.map
          .getSource<GeoJSONSource>("tourPath")
          ?.setData(path);
      }
      this.isPathDataSet = true;
      this.isDataSet = this.isTourStopDataSet && this.isPathDataSet;
    }
  }

  setTourStopsData(stops: TourStopsCollection) {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map) return;

      if (!this.cultureMap.map.getSource("tourStops")) {
        this.cultureMap.map.addSource("tourStops", {
          type: "geojson",
          data: stops,
        });
      } else {
        void this.cultureMap.map
          .getSource<GeoJSONSource>("tourStops")
          ?.setData(stops);
      }

      // the bounds of the stops only: the configured centre is no part of a tour
      let stopBounds: LngLatBounds | null = null;

      for (const feature of stops?.features ?? []) {
        if (feature?.geometry?.coordinates) {
          const [lng, lat] = feature.geometry.coordinates;

          if (this.cultureMap.inBounds([lng, lat])) {
            if (stopBounds) stopBounds.extend([lng, lat]);
            else stopBounds = new LngLatBounds([lng, lat], [lng, lat]);
          } else {
            const properties = feature.properties;
            console.warn(
              `Skipped location as it is out of bounds: ID(${properties?.id?.replace(
                "loc-",
                ""
              )}) - ${this.cultureMap.tHelper.getMultilangValue(
                properties && "title" in properties
                  ? properties.title
                  : undefined
              )}`
            );
          }
        }
      }
      this.bounds =
        stopBounds ??
        new LngLatBounds(
          [this.cultureMap.config.lng, this.cultureMap.config.lat],
          [this.cultureMap.config.lng, this.cultureMap.config.lat]
        );
      this.isTourStopDataSet = true;
      this.isDataSet = this.isTourStopDataSet && this.isPathDataSet;
    }
  }

  renderPath() {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map?.getSource("tourPath")) return;

      if (this.cultureMap?.map?.getLayer("tourPath")) return;

      this.cultureMap?.map?.addLayer({
        id: "tourPath",
        type: "line",
        source: "tourPath",
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": this.cultureMap.config.colorDark,
          "line-width": 2,
        },
      });
    }
  }

  renderStops() {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map?.getSource("tourStops")) return;

      if (this.cultureMap?.map?.getLayer("tourStops")) return;

      this.cultureMap.map.addLayer({
        id: "tourStops",
        type: "circle",
        source: "tourStops",
        filter: ["!", ["has", "number"]],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 16,
        },
      });

      this.cultureMap.map.addLayer({
        id: "tourStopNumbers",
        type: "symbol",
        source: "tourStops",
        filter: ["has", "number"],
        layout: {
          "text-field": ["get", "number"],
          "text-font": ["Berlin Type Bold"],
          "text-size": 13,
          "text-ignore-placement": true,
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "#fff",
        },
      });

      this.cultureMap.map.addLayer({
        id: "tourStopsHighlight",
        type: "circle",
        source: "tourStops",
        filter: ["==", ["get", "highlight"], true],
        paint: {
          "circle-color": "#fff",
          "circle-radius": 20,
          "circle-stroke-color": ["get", "color"],
          "circle-stroke-width": 2,
        },
      });

      this.cultureMap.map.addLayer({
        id: "tourStopsHighlightDot",
        type: "circle",
        source: "tourStops",
        filter: ["==", ["get", "highlight"], true],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 16,
        },
      });

      this.cultureMap.map.addLayer({
        id: "tourStopsHighlightNumber",
        type: "symbol",
        source: "tourStops",
        filter: [
          "all",
          ["has", "number"],
          ["==", ["get", "highlightNumber"], true],
        ],
        layout: {
          "text-field": ["get", "number"],
          "text-font": ["Berlin Type Bold"],
          "text-size": 13,
          "text-ignore-placement": true,
          "text-allow-overlap": true,
        },
        paint: {
          "text-color": "#fff",
        },
      });

      this.cultureMap.map.moveLayer("tourStops");
      this.cultureMap.map.moveLayer("tourStopNumbers");
      this.cultureMap.map.moveLayer("tourStopsHighlight");
      this.cultureMap.map.moveLayer("tourStopsHighlightDot");
      this.cultureMap.map.moveLayer("tourStopsHighlightNumber");

      const showMapPop = (e: MapLayerMouseEvent) => {
        const feature = e?.features?.[0];
        if (!feature?.properties?.title) return;
        if (feature.geometry.type !== "Point") return;
        const coordinates = feature.geometry.coordinates.slice() as [
          number,
          number,
        ];
        // Ensure that if the map is zoomed out such that multiple
        // copies of the feature are visible, the popup appears
        // over the copy being pointed to.
        while (Math.abs(e.lngLat.lng - coordinates[0]) > 180) {
          coordinates[0] += e.lngLat.lng > coordinates[0] ? 360 : -360;
        }
        try {
          const titles = feature?.properties?.title;

          this.cultureMap.popup.show(
            coordinates,
            this.cultureMap.tHelper.getMultilangValue(titles),
            feature?.properties?.color,
            feature?.properties?.slug
          );
        } catch (err) {
          console.log(err);
        }
      };

      const map = this.cultureMap.map;
      this.events.on(map, "zoom", () => {
        if (this.cultureMap.isAnimating) return;

        if (
          this.cultureMap.map &&
          (this.cultureMap.map.getZoom() <
            this.cultureMap.overlayZoomLevel -
              this.cultureMap.ZOOM_LEVEL_HIDE_ADJUSTOR ||
            this.cultureMap.map.getZoom() >
              this.cultureMap.overlayZoomLevel +
                this.cultureMap.ZOOM_LEVEL_HIDE_ADJUSTOR)
        ) {
          this.cultureMap.overlayZoomLevel = 0;
          this.cultureMap.popup.hide();
        }
      });

      if (primaryInput !== "touch") {
        this.events.onLayer(map, "mouseenter", "tourStops", (e) => {
          if (this.cultureMap.isAnimating) return;
          if (this.cultureMap.map) {
            // Change the cursor style as a UI indicator.
            this.cultureMap.map.getCanvas().style.cursor = "pointer";
            if (e?.features?.[0]) showMapPop(e);
          }
        });

        this.events.onLayer(map, "mouseleave", "tourStops", () => {
          if (this.cultureMap.map) {
            this.cultureMap.map.getCanvas().style.cursor = "";
            this.cultureMap.popup.hide();
          }
        });
      }

      this.events.onLayer(map, "click", "tourStops", (e) => {
        if (primaryInput !== "touch") {
          this.cultureMap.clusterDetail.hideAll();
          if (e?.features?.[0]?.properties?.slug) {
            try {
              this.cultureMap.onMapPointNavigate(
                e?.features?.[0]?.properties?.slug
              );
            } catch (err) {
              // an error here is dropped on purpose: the map keeps working if this call fails
            }
          }
        } else {
          if (e?.features?.[0]?.properties) showMapPop(e);
        }
      });
    }
  }

  fitToBounds() {
    if (this.cultureMap?.map) {
      this.cultureMap.fitToBounds(this.bounds, {
        maxZoom: this.cultureMap.MAX_BOUNDS_ZOOM,
        padding: this.cultureMap.getBoundsPadding(),
        animate: false,
        minZoom: 10,
      });
    }
  }

  clear() {
    this.clearPath();
    this.clearStops();
    this.isVisible = false;
    this.isDataSet = false;
    this.isTourStopDataSet = false;
    this.isPathDataSet = false;
  }

  clearPath() {
    this.cultureMap.removeLayers(["tourPath"]);
  }

  clearStops() {
    if (this.cultureMap?.map) {
      this.cultureMap.removeLayers(this.layers);

      this.events.clear(this.cultureMap.map);
    }
  }
}
