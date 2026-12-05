import { primaryInput } from "detect-it";
import type { GeoJSONSource, MapLayerMouseEvent } from "maplibre-gl";
import type { CultureMap } from "./CultureMap";
import { MapEventRegistry } from "./mapEvents";
import { pinKind, pinPath, pinDateText } from "./mapPins";
import type { HighlightsCollection } from "./mapTypes";

export type { MapHighlightType } from "./mapTypes";

export class MapHighlights {
  cultureMap: CultureMap;
  isVisible = false;

  events = new MapEventRegistry();

  layers: string[] = ["highlights"];

  constructor(cultureMap: CultureMap) {
    this.cultureMap = cultureMap;
  }

  setData(data: HighlightsCollection) {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map) return;

      if (!this.cultureMap.map.getSource("highlights")) {
        this.cultureMap.map.addSource("highlights", {
          type: "geojson",
          data,
        });
      } else {
        void this.cultureMap.map
          .getSource<GeoJSONSource>("highlights")
          ?.setData(data);
      }
    }
  }

  render() {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map?.getSource("highlights")) return;

      this.clear();

      this.cultureMap?.map?.addLayer({
        id: "highlights",
        type: "circle",
        source: "highlights",
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": ["get", "radius"],
          "circle-stroke-color": ["get", "strokeColor"],
          "circle-stroke-width": ["get", "strokeWidth"],
        },
      });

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
          const props = feature?.properties;
          const path = pinPath(props, this.cultureMap.tHelper);
          if (!path) return;

          this.cultureMap.popup.show(
            coordinates,
            this.cultureMap.tHelper.getMultilangValue(props?.title),
            props?.strokeColor ?? props?.color,
            path,
            undefined,
            pinKind(props),
            pinDateText(props, this.cultureMap.tHelper.i18n?.language)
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
        this.events.onLayer(map, "mouseenter", "highlights", (e) => {
          if (this.cultureMap.isAnimating) return;
          if (this.cultureMap.map) {
            // Change the cursor style as a UI indicator.
            this.cultureMap.map.getCanvas().style.cursor = "pointer";
            if (e?.features?.[0]) showMapPop(e);
          }
        });

        this.events.onLayer(map, "mouseleave", "highlights", () => {
          if (this.cultureMap.map) {
            this.cultureMap.map.getCanvas().style.cursor = "";
            this.cultureMap.popup.hide();
          }
        });
      }

      this.events.onLayer(map, "click", "highlights", (e) => {
        if (primaryInput !== "touch") {
          this.cultureMap.clusterDetail.hideClickOpened();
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
    }
  }

  clear() {
    if (this.cultureMap?.map) {
      this.isVisible = false;

      this.cultureMap.removeLayers(this.layers);

      this.events.clear(this.cultureMap.map);
    }
  }
}
