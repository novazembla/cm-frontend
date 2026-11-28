import { primaryInput } from "detect-it";
import { LngLatBounds } from "maplibre-gl";
import type { CultureMap } from "./CultureMap";

export type MapTourType = {
  id: number;
  lng: number;
  lat: number;
  number: number;
  color: string;
  title: any;
  slug: any;
};

export class MapTour {
  cultureMap: CultureMap;

  bounds: LngLatBounds;
  events: Record<string, any> = {};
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

  setTourPathData(path: any) {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map) return;

      if (!this.cultureMap.map.getSource("tourPath")) {
        this.cultureMap.map.addSource("tourPath", {
          type: "geojson",
          data: path,
        });
      } else {
        (this.cultureMap?.map?.getSource("tourPath") as any)?.setData(path);
      }
      this.isPathDataSet = true;
      this.isDataSet = this.isTourStopDataSet && this.isPathDataSet;

    }
  }

  setTourStopsData(stops: any) {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map) return;

      if (!this.cultureMap.map.getSource("tourStops")) {
        this.cultureMap.map.addSource("tourStops", {
          type: "geojson",
          data: stops,
        });
      } else {
        (this.cultureMap?.map?.getSource("tourStops") as any)?.setData(stops);
      }

      // the bounds of the stops only: the configured centre is no part of a tour
      let stopBounds: LngLatBounds | null = null;

      if (stops?.features?.length) {
        for (let i = 0; i < stops?.features?.length; i++) {
          if (stops?.features[i]?.geometry?.coordinates) {
            const coordinates = stops?.features[i]?.geometry?.coordinates ?? [
              this.cultureMap.config.lng,
              this.cultureMap.config.lat,
            ];

            if (this.cultureMap.inBounds(coordinates)) {
              if (stopBounds) stopBounds.extend(coordinates);
              else stopBounds = new LngLatBounds(coordinates, coordinates);
            } else {
              const feature = stops?.features?.[i]?.features?.[i];
              console.warn(
                `Skipped location as it is out of bounds: ID(${feature?.properties?.id?.replace(
                  "loc-",
                  ""
                )}) - ${this.cultureMap.tHelper.getMultilangValue(
                  feature?.properties?.title
                )}`
              );
            }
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
      if (!this.cultureMap?.map || !this.cultureMap.map.getSource("tourPath"))
        return;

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
      if (!this.cultureMap?.map || !this.cultureMap.map.getSource("tourStops"))
        return;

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

      const showMapPop = (e: any) => {
        const feature = e?.features?.[0];
        if (!feature || !feature?.properties?.title) return;
        const coordinates = feature.geometry.coordinates.slice();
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

      this.events["zoom"] = () => {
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
      };
      this.cultureMap.map.on("zoom", this.events["zoom"]);

      if (primaryInput !== "touch") {
        this.events["mouseenter-tourStops"] = (e: any) => {
          if (this.cultureMap.isAnimating) return;
          if (this.cultureMap.map) {
            // Change the cursor style as a UI indicator.
            this.cultureMap.map.getCanvas().style.cursor = "pointer";
            if (e?.features?.[0]) showMapPop(e);
          }
        };

        this.cultureMap.map.on(
          "mouseenter",
          "tourStops",
          this.events["mouseenter-tourStops"]
        );

        this.events["mouseleave-tourStops"] = () => {
          if (this.cultureMap.map) {
            this.cultureMap.map.getCanvas().style.cursor = "";
            this.cultureMap.popup.hide();
          }
        };

        this.cultureMap.map.on(
          "mouseleave",
          "tourStops",
          this.events["mouseleave-tourStops"]
        );
      }

      this.events["click-tourStops"] = (e: any) => {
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
      };

      this.cultureMap.map.on(
        "click",
        "tourStops",
        this.events["click-tourStops"]
      );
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

  hide() {
    if (!this.isVisible) return;

    this.cultureMap.toggleLayersVisibility(
      [...this.layers, "tourPath"],
      "none"
    );

    this.isVisible = false;
  }

  show() {
    if (this.isVisible) return;

    this.cultureMap.toggleLayersVisibility(
      [...this.layers, "tourPath"],
      "visible"
    );

    this.isVisible = true;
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

      if (Object.keys(this.events).length) {
        Object.keys(this.events).forEach((key) => {
          if (this.cultureMap?.map) {
            const params: string[] = key.split("-");
            if (params.length > 1) {
              this.cultureMap.map.off(
                params[0] as any,
                params[1],
                this.events[key]
              );
            } else {
              this.cultureMap.map.off(key as any, this.events[key]);
            }
          }
        });
        this.events = {};
      }
    }
  }
}
