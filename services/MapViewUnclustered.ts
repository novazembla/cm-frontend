import { LngLatBounds } from "maplibre-gl";
import { primaryInput } from "detect-it";
import type { CultureMap } from "./CultureMap";
import { pinDateText, pinKind, pinPath } from "./mapPins";

export class MapViewUnclustered {
  cultureMap: CultureMap;
  bounds: LngLatBounds;
  events: Record<string, any> = {};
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

  setData(data?: any) {
    if (this.cultureMap?.map) {
      if (!this.cultureMap?.map) return;

      this.hide();

      if (!this.cultureMap?.map) return;

      if (!this.cultureMap.map.getSource("unclustered-locations")) {
        this.cultureMap.map.addSource("unclustered-locations", {
          type: "geojson",
          data: data ?? this.cultureMap.geoJsonAllData ?? {},
        });
      } else {
        (
          this.cultureMap?.map?.getSource("unclustered-locations") as any
        )?.setData(data ?? this.cultureMap.geoJsonAllData ?? {});
      }

      let bounds: LngLatBounds | undefined;

      if ((data ?? this.cultureMap.geoJsonAllData ?? {})?.features?.length) {
        for (
          let i = 0;
          i <
          (data ?? this.cultureMap.geoJsonAllData ?? {})?.features?.length;
          i++
        ) {
          const coordinates = (data ?? this.cultureMap.geoJsonAllData ?? {})
            ?.features[i]?.geometry?.coordinates ?? [
            this.cultureMap.config.lng,
            this.cultureMap.config.lat,
          ];

          if (this.cultureMap.inBounds(coordinates)) {
            if (!bounds) {
              bounds = new LngLatBounds(coordinates, coordinates);
            } else {
              bounds.extend(coordinates);
            }
          } else {
            const feature = (data ?? this.cultureMap.geoJsonAllData ?? {})
              ?.features[i];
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
      if (
        !this.cultureMap?.map ||
        !this.cultureMap.map.getSource("unclustered-locations")
      )
        return;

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

      const showMapPop = (e: any) => {
        const feature = e?.features?.[0];
        if (!feature) return;
        const coordinates = feature.geometry.coordinates.slice();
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
        this.events["mouseenter-unclustered-locations"] = (e: any) => {
          if (this.cultureMap.isAnimating) return;
          if (this.cultureMap.map) {
            // Change the cursor style as a UI indicator.
            this.cultureMap.map.getCanvas().style.cursor = "pointer";
            if (e?.features?.[0]) showMapPop(e);
          }
        };

        this.cultureMap.map.on(
          "mouseenter",
          "unclustered-locations",
          this.events["mouseenter-unclustered-locations"]
        );

        this.events["mousemove-unclustered-locations"] = (e: any) => {
          if (this.cultureMap.isAnimating) return;
          if (this.cultureMap.map) {
            // Change the cursor style as a UI indicator.
            this.cultureMap.map.getCanvas().style.cursor = "pointer";
            if (e?.features?.[0]) showMapPop(e);
          }
        };
        this.cultureMap.map.on(
          "mousemove",
          "unclustered-locations",
          this.events["mousemove-unclustered-locations"]
        );

        this.events["mouseleave-unclustered-locations"] = () => {
          if (this.cultureMap.map) {
            this.cultureMap.map.getCanvas().style.cursor = "";
            this.cultureMap.popup.hide();
          }
        };

        this.cultureMap.map.on(
          "mouseleave",
          "unclustered-locations",
          this.events["mouseleave-unclustered-locations"]
        );
      }

      this.events["click-unclustered-locations"] = (e: any) => {
        if (primaryInput !== "touch") {
          this.cultureMap.clusterDetail.hideAll();
          const feature = e?.features?.[0];
          const path = pinPath(feature?.properties, this.cultureMap.tHelper);
          if (path) {
            try {
              this.cultureMap.onMapPointNavigate(
                path,
                pinKind(feature.properties) === "event"
                  ? feature.geometry.coordinates.slice()
                  : undefined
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
        "unclustered-locations",
        this.events["click-unclustered-locations"]
      );

      this.show();
    }
  }

  setFilter(filter: any) {
    if (this.cultureMap?.map) {
      if (this.cultureMap.map?.getLayer("unclustered-locations"))
        this.cultureMap.map.setFilter("unclustered-locations", filter);
      //["match", ["get", "id"], ["loc-1", "loc-2", "loc-3", "loc-4", "loc-5", "loc-8", "loc-10"], true, false]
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

      if (Object.keys(this.events).length) {
        Object.keys(this.events).forEach((key) => {
          if (this.cultureMap?.map) {
            // The key is "<type>-<layer id>"; layer ids contain dashes too.
            const dash = key.indexOf("-");
            if (dash > 0) {
              this.cultureMap.map.off(
                key.slice(0, dash) as any,
                key.slice(dash + 1),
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
