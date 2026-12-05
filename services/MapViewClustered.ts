import {
  type FilterSpecification,
  type GeoJSONSource,
  LngLatBounds,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import { primaryInput } from "detect-it";
import type { CultureMap } from "./CultureMap";
import { MapEventRegistry } from "./mapEvents";
import { pinDateText, pinKind, pinPath } from "./mapPins";
import type { FeedCollection } from "./mapTypes";
import { LEG_LIMIT } from "./MapClusterDetail";

// The layer that draws the bubbles of the open groups over the others.
const OPEN_LAYER = "clusters-open";

const openGroupsFilter = (ids: number[]): FilterSpecification =>
  ids.length
    ? ["in", ["get", "cluster_id"], ["literal", ids]]
    : ["==", ["get", "cluster_id"], -1];

// The legs of a group (as many as a spiderfy draws), or nothing when the source cannot tell.
const getLeaves = async (source: GeoJSONSource, clusterId: number) => {
  try {
    const leafFeatures = await source.getClusterLeaves(clusterId, LEG_LIMIT, 0);
    return leafFeatures?.length ? leafFeatures : null;
  } catch {
    return null;
  }
};

export class MapViewClustered {
  cultureMap: CultureMap;
  bounds: LngLatBounds;
  events = new MapEventRegistry();
  isVisible = false;
  isDataSet = false;
  // whether the data holds a place to fit to
  hasPlaces = false;
  // the data the source shows: another one closes the open groups
  currentData: FeedCollection | null = null;

  layers: string[] = [
    "clusters",
    OPEN_LAYER,
    "cluster-count",
    "clustered-locations",
  ];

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

      // a fresh empty answer each time, so that data that is not there yet never counts as the same data
      const nextData: FeedCollection = data ??
        this.cultureMap.geoJsonAllDataWithoutReducedVisibility ?? {
          type: "FeatureCollection",
          features: [],
        };
      if (nextData !== this.currentData) {
        // the groups of the old data are gone, and so is what was remembered about them
        this.cultureMap.clusterDetail.reset();
        this.currentData = nextData;
      }

      if (!this.cultureMap.map.getSource("clustered-locations")) {
        this.cultureMap.map.addSource("clustered-locations", {
          type: "geojson",
          data: nextData,
          cluster: true,
          // maplibre wants the source's maxzoom above clusterMaxZoom; pins stay clustered up to the map's largest zoom
          maxzoom: this.cultureMap.config.maxZoom + 1,
          clusterMaxZoom: this.cultureMap.config.maxZoom, // Max zoom to cluster points on
          clusterRadius: this.cultureMap.config.clusterRadius, // Radius of each cluster when clustering points (defaults to 50)
        });
      } else {
        void this.cultureMap.map
          .getSource<GeoJSONSource>("clustered-locations")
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
      if (!this.cultureMap?.map?.getSource("clustered-locations")) return;

      this.clear();

      const map = this.cultureMap.map;
      this.cultureMap.map.addLayer({
        id: "clusters",
        type: "circle",

        source: "clustered-locations",
        filter: ["has", "point_count"],
        layout: {
          visibility: "none",
        },
        paint: {
          // Use step expressions (https://maplibre.org/maplibre-gl-js-docs/style-spec/#expressions-step)
          // with three steps to implement three types of circles:
          //   * Blue, 20px circles when point count is less than 100
          //   * Yellow, 30px circles when point count is between 100 and 750
          //   * Pink, 40px circles when point count is greater than or equal to 750
          "circle-color": this.cultureMap.config.colorDark,
          // "circle-color": [
          //   "step",
          //   ["get", "point_count"],
          //   "#51bbd6",
          //   100,
          //   "#f1f075",
          //   750,
          //   "#f28cb1",
          // ],
          "circle-radius": 24,
          // [
          //   "step",
          //   ["get", "point_count"],
          //   24,
          //   100,
          //   28,
          //   750,
          //   32,
          // ],
        },
      });

      this.cultureMap.map.addLayer({
        id: OPEN_LAYER,
        type: "circle",
        source: "clustered-locations",
        filter: openGroupsFilter(this.cultureMap.clusterDetail.openIds()),
        layout: {
          visibility: "none",
        },
        paint: {
          "circle-color": this.cultureMap.config.colorClusterOpen,
          "circle-radius": 24,
        },
      });

      this.cultureMap.map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "clustered-locations",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Berlin Type Bold"],
          "text-size": 13,
          visibility: "none",
        },
        paint: {
          "text-color": "#fff",
        },
      });

      this.cultureMap.map.addLayer({
        id: "clustered-locations",
        type: "circle",
        source: "clustered-locations",
        filter: ["!", ["has", "point_count"]],
        layout: {
          visibility: "none",
        },
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 16,
          // [
          //   "interpolate",
          //   ["linear"],
          //   ["zoom"],
          //   // zoom is 8 (or less) -> circle radius will be 2px
          //   8,
          //   2,
          //   // zoom is 18 (or greater) -> circle radius will be 20px
          //   16,
          //   16,
          // ],
        },
      });

      // a click on a group: below the deepest zoom it zooms to where the group splits; a group that never
      // splits, or any group at the deepest zoom, opens its legs
      this.events.onLayer(map, "click", "clusters", (e) => {
        if (!this.cultureMap?.map) return;

        const features = this.cultureMap.map.queryRenderedFeatures(e.point, {
          layers: ["clusters"],
        });
        if (!features?.length) return;
        const clusterId = features[0].properties.cluster_id;
        if (!clusterId) return;
        const clusterSource = this.cultureMap.map.getSource<GeoJSONSource>(
          "clustered-locations"
        );

        if (!clusterSource) return;

        const detail = this.cultureMap.clusterDetail;
        const geometry = features[0].geometry;
        if (geometry.type !== "Point") return;
        const clickedCoordinates = geometry.coordinates.slice() as [
          number,
          number,
        ];

        const open = async () => {
          let zoom: number;
          try {
            zoom = await clusterSource.getClusterExpansionZoom(clusterId);
          } catch {
            return;
          }
          if (!this.cultureMap?.map) return;
          const map = this.cultureMap.map;

          // The zoom where the group splits; a group that never splits is given a zoom above the deepest one.
          if (zoom <= this.cultureMap.config.maxZoom) {
            detail.hideClickOpened();
            map.easeTo(
              {
                center: clickedCoordinates,
                offset: this.cultureMap.getCenterOffset() ?? [0, 0],
                zoom,
              },
              {
                cmAnimation: true,
              }
            );
            return;
          }

          // A click on an open group does nothing.
          if (detail.isOpen(clusterId)) return;

          const startZoom = map.getZoom();
          if (this.cultureMap.isAtMaxZoom(startZoom)) {
            this.cultureMap.overlayZoomLevel = startZoom;
            const epoch = detail.autoEpoch;
            const data = this.currentData;
            const leafFeatures = await getLeaves(clusterSource, clusterId);
            // a zoom change, a hide, new data or a second click came in while the leaves were fetched
            if (
              !leafFeatures ||
              !this.cultureMap?.map ||
              epoch !== detail.autoEpoch ||
              data !== this.currentData ||
              !this.cultureMap.isAtMaxZoom() ||
              detail.isOpen(clusterId)
            ) {
              return;
            }
            detail.liftClosedMark(clusterId, leafFeatures);
            detail.show(clusterId, clickedCoordinates, leafFeatures, "click");
            return;
          }

          // Below the deepest zoom the map first centres the group, then its legs open: they would drift while
          // the camera moves. The zoom stays.
          detail.hideClickOpened();
          const settleLegs = async () => {
            if (!this.cultureMap?.map) return;
            // A zoom by the visitor that cuts the ease off still ends it with this ease's data, so the zoom
            // tells it: the legs open only where the ease was meant to end. A pan-only ease that a drag cuts
            // off opens them at the place it was cut off, which is fine.
            if (Math.abs(map.getZoom() - startZoom) > 0.01) return;

            const leafFeatures = await getLeaves(clusterSource, clusterId);
            if (!leafFeatures) return;
            // a newer click, a hide or an unmount came in while the leaves were fetched
            if (detail.settleToken !== mine || !this.cultureMap?.map) return;
            this.cultureMap.overlayZoomLevel = map.getZoom();
            detail.liftClosedMark(clusterId, leafFeatures);
            detail.show(clusterId, clickedCoordinates, leafFeatures, "click");
          };
          const settle = () => {
            settleLegs().catch(() => {
              // a failed look at the legs leaves the group closed, as a failed leaf request does
            });
          };
          const mine = detail.waitForSettle(map, settle);
          map.easeTo(
            {
              center: clickedCoordinates,
              offset: this.cultureMap.getCenterOffset() ?? [0, 0],
              zoom: startZoom,
            },
            {
              cmAnimation: true,
              // easeTo first ends the move that is running, which sends that move's moveend: this tag tells ours
              cmSettle: mine,
            }
          );
        };
        open().catch(() => {
          // a failed click leaves the map as it is, as a failed expansion zoom above does
        });
      });

      this.events.onLayer(map, "mouseenter", "clusters", () => {
        if (!this.cultureMap.map) return;
        this.cultureMap.map.getCanvas().style.cursor = "pointer";
      });

      this.events.onLayer(map, "mouseleave", "clusters", () => {
        if (!this.cultureMap.map) return;
        this.cultureMap.map.getCanvas().style.cursor = "";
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

      this.events.on(map, "zoom", () => {
        if (!this.cultureMap.map) return;
        // the rule for the legs holds for moves by the code too
        this.cultureMap.clusterDetail.onZoom(this.cultureMap.map.getZoom());

        if (this.cultureMap.isAnimating) return;

        if (
          this.cultureMap.map.getZoom() <
            this.cultureMap.overlayZoomLevel -
              this.cultureMap.ZOOM_LEVEL_HIDE_ADJUSTOR ||
          this.cultureMap.map.getZoom() >
            this.cultureMap.overlayZoomLevel +
              this.cultureMap.ZOOM_LEVEL_HIDE_ADJUSTOR
        ) {
          this.cultureMap.overlayZoomLevel = 0;
          this.cultureMap.popup.hide();
        }
      });

      // At the deepest zoom every group on the screen opens. It does not wait for the base map: a move that ends or
      // clusters that come in ask for a look, which happens on the frames that draw them; `idle` is the last word.
      const detail = this.cultureMap.clusterDetail;
      this.events.on(map, "moveend", () => detail.requestOpen());
      this.events.on(map, "sourcedata", (e) => {
        if (e?.sourceId === "clustered-locations" && e?.isSourceLoaded) {
          detail.requestOpen();
        }
      });
      this.events.on(map, "render", () => detail.openIfWanted());
      this.events.on(map, "idle", () => detail.openVisibleGroups(true));

      if (primaryInput !== "touch") {
        this.events.onLayer(map, "mouseenter", "clustered-locations", (e) => {
          if (this.cultureMap.isAnimating) return;
          if (this.cultureMap.map) {
            // Change the cursor style as a UI indicator.
            this.cultureMap.map.getCanvas().style.cursor = "pointer";
            if (e?.features?.[0]) showMapPop(e);
          }
        });

        this.events.onLayer(map, "mouseleave", "clustered-locations", () => {
          if (this.cultureMap.map) {
            this.cultureMap.map.getCanvas().style.cursor = "";
            this.cultureMap.popup.hide();
          }
        });
      }

      this.events.onLayer(map, "click", "clustered-locations", (e) => {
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

      this.show();

      const highlights = this.cultureMap.map.getLayer("highlights");
      if (highlights) {
        this.cultureMap.map.moveLayer("highlights", "clustered-locations");
      }
    }
  }

  // The bubbles of these groups are drawn in the colour of an open group.
  // fallow-ignore-next-line unused-class-member -- called by MapClusterDetail through `views[...]`, which fallow cannot follow.
  setOpenGroups(ids: number[]) {
    const map = this.cultureMap?.map;
    if (!map?.getLayer(OPEN_LAYER)) return;
    map.setFilter(OPEN_LAYER, openGroupsFilter(ids));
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
