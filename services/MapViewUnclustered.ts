import {
  type GeoJSONSource,
  LngLatBounds,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import { primaryInput } from "detect-it";
import type { CultureMap } from "./CultureMap";
import { MapEventRegistry } from "./mapEvents";
import { pinDateText, pinKind, pinPath } from "./mapPins";
import type { FeedCollection } from "./mapTypes";

export class MapViewUnclustered {
  cultureMap: CultureMap;
  bounds: LngLatBounds;
  events = new MapEventRegistry();
  isVisible = false;
  isDataSet = false;
  // whether the data holds a place to fit to
  hasPlaces = false;

  layers: string[] = ["unclustered-locations"];

  constructor(cultureMap: CultureMap) {
    this.cultureMap = cultureMap;
    this.bounds = new LngLatBounds(
      [this.cultureMap.config.lng, this.cultureMap.config.lat],
      [this.cultureMap.config.lng, this.cultureMap.config.lat]
    );
  }

  setData(data?: FeedCollection) {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map) return;

      this.hide();

      if (!this.cultureMap?.map) return;

      const nextData: FeedCollection = data ??
        this.cultureMap.geoJsonAllData ?? {
          type: "FeatureCollection",
          features: [],
        };

      if (!this.cultureMap.map.getSource("unclustered-locations")) {
        this.cultureMap.map.addSource("unclustered-locations", {
          type: "geojson",
          data: nextData,
        });
      } else {
        void this.cultureMap.map
          .getSource<GeoJSONSource>("unclustered-locations")
          ?.setData(nextData);
      }

      let bounds: LngLatBounds | undefined;

      for (const feature of nextData?.features ?? []) {
        const [lng, lat] = feature?.geometry?.coordinates ?? [
          this.cultureMap.config.lng,
          this.cultureMap.config.lat,
        ];

        if (this.cultureMap.inBounds([lng, lat])) {
          if (!bounds) {
            bounds = new LngLatBounds([lng, lat], [lng, lat]);
          } else {
            bounds.extend([lng, lat]);
          }
        } else {
          console.warn(
            `Skipped location as it is out of bounds: ID(${feature.properties.id.replace(
              "loc-",
              ""
            )}) - ${this.cultureMap.tHelper.getMultilangValue(
              feature?.properties?.title
            )}`
          );
        }
      }

      this.hasPlaces = !!bounds;
      if (bounds) {
        this.bounds = bounds;
      } else {
        this.bounds = new LngLatBounds(
          [this.cultureMap.config.lng, this.cultureMap.config.lat],
          [this.cultureMap.config.lng, this.cultureMap.config.lat]
        );
      }
      this.isDataSet = true;
    }
  }

  render() {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map?.getSource("unclustered-locations")) return;

      this.clear();

      this.cultureMap.map.addLayer({
        id: "unclustered-locations",
        type: "circle",
        source: "unclustered-locations",
        layout: {
          visibility: "none",
        },
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 16,
        },
      });

      const showMapPop = (e: MapLayerMouseEvent) => {
        const feature = e?.features?.[0];
        if (!feature) return;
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
          const props = feature?.properties;
          const path = pinPath(props, this.cultureMap.tHelper);
          if (!path) return;

          this.cultureMap.popup.show(
            coordinates,
            this.cultureMap.tHelper.getMultilangValue(props?.title),
            props?.color,
            path,
            undefined,
            pinKind(props),
            pinDateText(props, this.cultureMap.tHelper.i18n?.language)
          );
        } catch (err) {
          // an error here is dropped on purpose: the map keeps working if this call fails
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
        const pointAt = (e: MapLayerMouseEvent) => {
          if (this.cultureMap.isAnimating) return;
          if (this.cultureMap.map) {
            // Change the cursor style as a UI indicator.
            this.cultureMap.map.getCanvas().style.cursor = "pointer";
            if (e?.features?.[0]) showMapPop(e);
          }
        };
        this.events.onLayer(
          map,
          "mouseenter",
          "unclustered-locations",
          pointAt
        );
        this.events.onLayer(map, "mousemove", "unclustered-locations", pointAt);

        this.events.onLayer(map, "mouseleave", "unclustered-locations", () => {
          if (this.cultureMap.map) {
            this.cultureMap.map.getCanvas().style.cursor = "";
            this.cultureMap.popup.hide();
          }
        });
      }

      this.events.onLayer(map, "click", "unclustered-locations", (e) => {
        if (primaryInput !== "touch") {
          this.cultureMap.clusterDetail.hideAll();
          const feature = e?.features?.[0];
          const path = pinPath(feature?.properties, this.cultureMap.tHelper);
          if (path) {
            try {
              this.cultureMap.onMapPointNavigate(
                path,
                pinKind(feature?.properties) === "event" &&
                  feature?.geometry.type === "Point"
                  ? (feature?.geometry.coordinates.slice() as [number, number])
                  : undefined
              );
            } catch (err) {
              // an error here is dropped on purpose: the map keeps working if this call fails
            }
          }
        } else {
          if (e?.features?.[0]?.properties) showMapPop(e);
        }
      });

      this.show();
    }
  }

  fitToBounds() {
    if (this.cultureMap?.map && this.hasPlaces) {
      this.cultureMap.fitToBounds(this.bounds, {
        maxZoom: this.cultureMap.MAX_BOUNDS_ZOOM,
        padding: this.cultureMap.getBoundsPadding(),
      });
    }
  }

  hide() {
    if (!this.isVisible) return;

    this.cultureMap.toggleLayersVisibility(this.layers, "none");

    this.isVisible = false;
  }

  show() {
    if (this.isVisible) return;

    this.cultureMap.toggleLayersVisibility(this.layers, "visible");

    this.isVisible = true;
  }

  clear() {
    if (this.cultureMap?.map) {
      this.isVisible = false;
      this.isDataSet = true;

      this.cultureMap.removeLayers(this.layers);

      this.events.clear(this.cultureMap.map);
    }
  }
}
