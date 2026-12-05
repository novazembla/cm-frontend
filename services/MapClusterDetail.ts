import { primaryInput } from "detect-it";
import type { Feature } from "geojson";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  MapLibreEvent,
} from "maplibre-gl";
import type { CultureMap } from "./CultureMap";
import { MapSpiderfier, type SpiderLeg } from "./MapSpiderfier";
import { pinDateText, pinKind, pinPath } from "./mapPins";

// `auto`: opened by the map itself at the deepest zoom. `click`: opened by a click on a group.
export type GroupOrigin = "auto" | "click";

type OpenGroup = {
  id: number;
  origin: GroupOrigin;
  // the zoom the group was opened at: a group opened by a click closes when the zoom differs
  zoom: number;
  spiderfier: MapSpiderfier;
  legs: SpiderLeg[];
  closing: boolean;
  timers: ReturnType<typeof setTimeout>[];
};

const CLUSTER_SOURCE = "clustered-locations";
const CLUSTER_LAYER = "clusters";
// how many legs a group draws
export const LEG_LIMIT = 100;
const ZOOM_EPSILON = 1e-6;
const FADE_OUT_MS = 200;

/**
 * The open spiderfies of the map's groups. A group is told apart by its cluster id, which stays the same for the
 * same data wherever the map is looked at from (the point of a group is rounded differently from tile to tile).
 * Several groups can be open at once, each with its own spiderfier and its own timers.
 */
export class MapClusterDetail {
  cultureMap: CultureMap;
  // The open groups, by cluster id. A group that is fading out is still in here until its legs are removed.
  groups = new Map<number, OpenGroup>();
  // The places whose leg was clicked. A group that holds one of them stays closed (and burgundy) until the visitor
  // moves the map or clicks the group. The places, not the groups, are remembered: cluster ids change with the data.
  closedPlaces = new Set<string>();
  // The groups known to hold such a place, so that they are not asked for their legs on every idle.
  closedClusters = new Set<number>();
  // The group whose leg shows the popup now, to take the popup down with the group.
  legPopupGroup: number | null = null;

  // Legs that wait for the camera to stop. Cancelling bumps the token, so an
  // answer that is already on its way can tell that it is stale.
  settleToken = 0;
  settleListener: ((e: MapLibreEvent) => void) | null = null;
  settleMap: MapLibreMap | null = null;
  settleEvent: "moveend" | "idle" = "moveend";

  // The groups that open by themselves ask the source for their legs. A zoom change, a hide or new data
  // makes those answers stale: the epoch tells, and the pending set keeps a group from being asked twice.
  autoEpoch = 0;
  // The map rested or got new data and the groups on the screen have not been looked at yet. It stays set until
  // the map has drawn a cluster to open, so the groups open as soon as their tiles are drawn, not at `idle`.
  openWanted = false;
  autoPending = new Set<number>();

  constructor(cultureMap: CultureMap) {
    this.cultureMap = cultureMap;
  }

  isOpen(clusterId: number) {
    const group = this.groups.get(clusterId);
    return !!group && !group.closing;
  }

  openIds(): number[] {
    const ids: number[] = [];
    this.groups.forEach((group) => {
      if (!group.closing) ids.push(group.id);
    });
    return ids;
  }

  private createSpiderfier(map: MapLibreMap, clusterId: number) {
    return new MapSpiderfier(map, {
      color: this.cultureMap.config.colorDark,
      dotRadius: 16,
      clusterRadius: 24,
      onClick: (_e, spiderLeg) => {
        if (primaryInput === "mouse") {
          const path = pinPath(spiderLeg?.feature, this.cultureMap.tHelper);

          // The page puts its highlight on the place and centres the map there: no point to move to.
          this.cultureMap.onMapPointNavigate(path, undefined, {
            clusterId,
            placeId: spiderLeg?.feature?.id ?? "",
          });
        }
      },
      initializeLeg: (spiderLeg) => {
        const showLegPopup = (e: Event) => {
          if (this.cultureMap.isAnimating) return;

          this.cultureMap.clickBlock = true;
          e.preventDefault();

          this.cultureMap.overlayZoomLevel =
            this.cultureMap?.map?.getZoom() ?? 0;
          this.legPopupGroup = clusterId;

          this.cultureMap.popup.show(
            spiderLeg.latLng,
            this.cultureMap.tHelper.getMultilangValue(
              spiderLeg?.feature?.title
            ),
            spiderLeg?.feature?.color ?? "",
            pinPath(spiderLeg?.feature, this.cultureMap.tHelper) ?? "",
            [
              spiderLeg.popupOffset.bottom[0] +
                (primaryInput === "mouse"
                  ? this.cultureMap.POPUP_OFFSET_MOUSE[0]
                  : this.cultureMap.POPUP_OFFSET_TOUCH[0]),
              spiderLeg.popupOffset.bottom[1] +
                (primaryInput === "mouse"
                  ? this.cultureMap.POPUP_OFFSET_MOUSE[1]
                  : this.cultureMap.POPUP_OFFSET_TOUCH[1]),
            ],
            pinKind(spiderLeg?.feature),
            pinDateText(
              spiderLeg?.feature,
              this.cultureMap.tHelper.i18n?.language
            ),
            { clusterId, placeId: spiderLeg?.feature?.id ?? "" }
          );

          setTimeout(() => {
            this.cultureMap.clickBlock = false;
          }, 100);
        };

        if (primaryInput === "mouse") {
          spiderLeg.elements.pin.addEventListener("mouseenter", showLegPopup);

          spiderLeg.elements.pin.addEventListener("mouseleave", () => {
            if (this.legPopupGroup === clusterId) this.legPopupGroup = null;
            this.cultureMap.popup.hide();
          });
        } else {
          spiderLeg.elements.pin.addEventListener("click", showLegPopup);
        }
      },
    });
  }

  /**
   * Opens the legs of a group. Without effect for a group that is open. A group that is still fading out is
   * replaced by a new one.
   */
  show(
    clusterId: number,
    coordinates: [number, number],
    leafFeatures: Feature[],
    origin: GroupOrigin
  ) {
    const map = this.cultureMap.map;
    if (!map) return;

    const existing = this.groups.get(clusterId);
    if (existing && !existing.closing) return;
    if (existing) this.remove(existing);

    const spiderfier = this.createSpiderfier(map, clusterId);
    const legs = spiderfier.spiderfy(
      coordinates,
      leafFeatures.map((leafFeature) => leafFeature.properties)
    );
    const group: OpenGroup = {
      id: clusterId,
      origin,
      zoom: map.getZoom(),
      spiderfier,
      legs,
      closing: false,
      timers: [],
    };
    group.timers.push(
      setTimeout(() => {
        for (const leg of legs) {
          leg?.elements?.container?.classList.add("fadeIn");
        }
      }, 20)
    );
    this.groups.set(clusterId, group);
    this.syncColour();
  }

  private remove(group: OpenGroup) {
    group.timers.forEach(clearTimeout);
    group.timers = [];
    group.spiderfier.unspiderfy();
    if (this.groups.get(group.id) === group) this.groups.delete(group.id);
  }

  private closeGroup(group: OpenGroup) {
    if (group.closing) return;
    group.closing = true;
    for (const leg of group.legs) {
      leg?.elements?.container?.classList.add("fadeOut");
    }
    if (this.legPopupGroup === group.id) {
      this.legPopupGroup = null;
      this.cultureMap.popup.hide();
    }
    this.syncColour();
    group.timers.push(setTimeout(() => this.remove(group), FADE_OUT_MS));
  }

  // The bubbles of the open groups are drawn in their own colour.
  private syncColour() {
    this.cultureMap.views?.clustered?.setOpenGroups?.(this.openIds());
  }

  /** Closes every open group; a group that is closed after a leg click stays so. */
  hideAll() {
    this.cancelPending();
    this.cancelAutoOpen();
    for (const group of this.groups.values()) this.closeGroup(group);
  }

  /** Closes the groups that a click opened. The ones that opened by themselves stay. */
  hideClickOpened() {
    this.cancelPending();
    this.groups.forEach((group) => {
      if (group.origin === "click") this.closeGroup(group);
    });
  }

  /**
   * New data or another view: every group closes. The places whose leg was clicked are still remembered, as the
   * page that opened from the leg may be what changes the data; the groups that hold them are found again.
   */
  reset() {
    this.hideAll();
    this.closedClusters.clear();
  }

  /** A leg was clicked: its group closes and stays closed until the visitor moves the map or clicks the group. */
  closeAfterLegClick(clusterId: number, placeId: string) {
    if (typeof placeId === "string") this.closedPlaces.add(placeId);
    this.closedClusters.add(clusterId);
    const group = this.groups.get(clusterId);
    if (group) this.closeGroup(group);
  }

  /** The visitor moved the map (a move by the page does not count): closed groups may open again. */
  liftClosedMarks() {
    this.closedPlaces.clear();
    this.closedClusters.clear();
  }

  /** A click on a group opens it again: the places of its legs are not remembered as closed any more. */
  liftClosedMark(clusterId: number, leafFeatures: Feature[]) {
    this.closedClusters.delete(clusterId);
    for (const leaf of leafFeatures) {
      this.closedPlaces.delete(leaf?.properties?.id);
    }
  }

  private holdsClosedPlace(leafFeatures: Feature[]) {
    return leafFeatures.some((leaf) =>
      this.closedPlaces.has(leaf?.properties?.id)
    );
  }

  private cancelAutoOpen() {
    this.autoEpoch += 1;
    this.autoPending = new Set();
  }

  /**
   * The rule for closing on a zoom change, to be called on every zoom event, also while the page moves the map.
   * Below the deepest zoom the groups that opened by themselves close, and a group opened by a click closes on
   * the next change of the zoom.
   */
  onZoom(zoom: number) {
    if (this.cultureMap.isAtMaxZoom(zoom)) return;
    this.cancelAutoOpen();
    this.groups.forEach((group) => {
      if (
        group.origin === "auto" ||
        Math.abs(zoom - group.zoom) > ZOOM_EPSILON
      ) {
        this.closeGroup(group);
      }
    });
  }

  /** The map rested or its clusters changed: the groups on the screen are to be looked at on the next frames. */
  requestOpen() {
    this.openWanted = true;
    // a map at rest may draw no further frame: ask for one, so the request is looked at at once
    this.cultureMap.map?.triggerRepaint();
  }

  /** To be called on every frame: looks at the groups once after a request, as soon as a cluster is drawn. */
  openIfWanted() {
    if (!this.openWanted) return;
    if (!this.cultureMap.isAtMaxZoom()) {
      this.openWanted = false;
      return;
    }
    // while tiles load, the map draws the coarser ones it has: their groups are not the ones of this zoom
    if (!this.cultureMap.map?.isSourceLoaded(CLUSTER_SOURCE)) return;
    if (this.openVisibleGroups(false) > 0) this.openWanted = false;
  }

  /**
   * At the deepest zoom every group on the screen is open: the groups that are drawn and neither open nor
   * closed after a leg click open. With `final` (the map is at rest and has drawn everything) the ones that left
   * the screen close as well. Returns how many clusters are drawn.
   */
  openVisibleGroups(final = true): number {
    if (final) this.openWanted = false;
    const map = this.cultureMap.map;
    if (!map || !this.cultureMap.isAtMaxZoom(map.getZoom())) return 0;
    if (!map.getLayer(CLUSTER_LAYER)) return 0;
    const source = map.getSource<GeoJSONSource>(CLUSTER_SOURCE);
    if (!source) return 0;

    const visible = new Map<number, [number, number]>();
    for (const feature of map.queryRenderedFeatures({
      layers: [CLUSTER_LAYER],
    })) {
      const id = feature.properties?.cluster_id;
      if (typeof id !== "number" || feature.geometry?.type !== "Point")
        continue;
      if (!visible.has(id)) {
        visible.set(
          id,
          feature.geometry.coordinates.slice() as [number, number]
        );
      }
    }

    if (final) {
      this.groups.forEach((group) => {
        if (!visible.has(group.id)) this.closeGroup(group);
      });
    }

    const epoch = this.autoEpoch;
    const pending = this.autoPending;
    visible.forEach((coordinates, id) => {
      if (this.isOpen(id) || this.closedClusters.has(id) || pending.has(id)) {
        return;
      }
      pending.add(id);
      source
        .getClusterLeaves(id, LEG_LIMIT, 0)
        .then((leafFeatures) => {
          // a zoom change, new data or a hide came in while the legs were fetched
          if (epoch !== this.autoEpoch) return;
          if (
            !leafFeatures?.length ||
            !this.cultureMap.map ||
            !this.cultureMap.isAtMaxZoom()
          ) {
            return;
          }
          // a group that holds a place whose leg was clicked stays closed
          if (this.holdsClosedPlace(leafFeatures)) {
            this.closedClusters.add(id);
            return;
          }
          this.show(id, coordinates, leafFeatures, "auto");
        })
        .catch(() => {
          // a failed leaf request leaves the group closed
        })
        .finally(() => pending.delete(id));
    });
    return visible.size;
  }

  /**
   * Calls `onSettled` once when the move that carries the returned token as `cmSettle` in its event data has ended and
   * the map has drawn what it loaded for the new view (the clusters drawn at the new zoom come from tiles that arrive
   * after the move). Other `moveend` events are ignored: starting a move first ends the one that is running, and that
   * one's `moveend` comes before the new move. `cancelPending` makes the token stale.
   */
  waitForSettle(map: MapLibreMap, onSettled: () => void): number {
    this.cancelPending();
    const mine = this.settleToken;
    this.settleMap = map;
    const onIdle = () => {
      this.settleListener = null;
      this.settleMap = null;
      onSettled();
    };
    const onMoveEnd = (e: MapLibreEvent & { cmSettle?: number }) => {
      if (e?.cmSettle !== mine) return;
      map.off("moveend", onMoveEnd);
      if (map.loaded()) {
        onIdle();
      } else {
        this.settleEvent = "idle";
        this.settleListener = onIdle;
        map.once("idle", onIdle);
      }
    };
    this.settleEvent = "moveend";
    this.settleListener = onMoveEnd;
    map.on("moveend", onMoveEnd);
    return mine;
  }

  cancelPending() {
    this.settleToken += 1;
    if (this.settleListener && this.settleMap) {
      this.settleMap.off(this.settleEvent, this.settleListener);
    }
    this.settleListener = null;
    this.settleMap = null;
  }
}
