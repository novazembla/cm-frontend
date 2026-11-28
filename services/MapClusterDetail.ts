import { primaryInput } from "detect-it";
import type { Map as MapLibreMap } from "maplibre-gl";
import type { CultureMap } from "./CultureMap";
import { MapSpiderfier } from "./MapSpiderfier";
import { pinDateText, pinKind, pinPath } from "./mapPins";

export class MapClusterDetail {
  cultureMap: CultureMap;
  spiderfier: MapSpiderfier | null = null;
  clickBlock = false;
  clusterDetailOpen = false;
  clusterDetail: any = null;
  clusterDetailAnimating = false;
  clusterDetailClusterHash: string | null = null;
  // Legs that wait for the camera to stop. Cancelling bumps the token, so an
  // answer that is already on its way can tell that it is stale.
  settleToken = 0;
  settleListener: ((e: any) => void) | null = null;
  settleMap: MapLibreMap | null = null;
  settleEvent: "moveend" | "idle" = "moveend";

  constructor(cultureMap: CultureMap) {
    this.cultureMap = cultureMap;
  }

  init() {
    const self = this;
    if (!self.cultureMap.map) return;

    self.spiderfier = new MapSpiderfier(self.cultureMap.map, {
      color: self.cultureMap.config.colorDark,
      dotRadius: 16,
      clusterRadius: 24,
      onClick: (e: any, spiderLeg: any) => {
        if (primaryInput === "mouse") {
          const path = pinPath(spiderLeg?.feature, self.cultureMap.tHelper);
          const point = spiderLeg?.latLng;

          self.cultureMap.onMapPointNavigate(
            path,
            pinKind(spiderLeg?.feature) === "event" && point
              ? [point[0], point[1]]
              : undefined
          );
        }
      },
      initializeLeg: (spiderLeg: any) => {
        const showLegPopup = (e: any) => {
          if (self.cultureMap.isAnimating) return;

          self.cultureMap.clickBlock = true;
          e.preventDefault();

          self.cultureMap.overlayZoomLevel =
            self.cultureMap?.map?.getZoom() ?? 0;

          self.cultureMap.popup.show(
            spiderLeg.latLng,
            self.cultureMap.tHelper.getMultilangValue(
              spiderLeg?.feature?.title
            ),
            spiderLeg?.feature?.color,
            pinPath(spiderLeg?.feature, self.cultureMap.tHelper) ?? "",
            [
              spiderLeg.popupOffset.bottom[0] +
                (primaryInput === "mouse"
                  ? self.cultureMap.POPUP_OFFSET_MOUSE[0]
                  : self.cultureMap.POPUP_OFFSET_TOUCH[0]),
              spiderLeg.popupOffset.bottom[1] +
                (primaryInput === "mouse"
                  ? self.cultureMap.POPUP_OFFSET_MOUSE[1]
                  : self.cultureMap.POPUP_OFFSET_TOUCH[1]),
            ],
            pinKind(spiderLeg?.feature),
            pinDateText(
              spiderLeg?.feature,
              self.cultureMap.tHelper.i18n?.language
            )
          );

          setTimeout(() => {
            self.cultureMap.clickBlock = false;
          }, 100);
        };

        if (primaryInput === "mouse") {
          spiderLeg.elements.pin.addEventListener("mouseenter", showLegPopup);

          spiderLeg.elements.pin.addEventListener("mouseleave", () => {
            self.cultureMap.popup.hide();
          });
        } else {
          spiderLeg.elements.pin.addEventListener("click", showLegPopup);
        }
      },
    });
  }

  show(coordinates: [number, number], leafFeatures: any) {
    const self = this;
    if (!self.spiderfier) return;

    const newHash = `${coordinates[0].toFixed(6)}-${coordinates[1].toFixed(6)}`;
    if (self.clusterDetailOpen && self.clusterDetailClusterHash !== newHash) {
      self.spiderfier.unspiderfy();
      self.clusterDetailOpen = false;
      self.clusterDetailAnimating = false;
    }

    if (
      !self.clusterDetailClusterHash ||
      (!self.clusterDetailOpen && !self.clusterDetailAnimating)
    ) {
      self.clusterDetail = self.spiderfier.spiderfy(
        coordinates,
        leafFeatures.map((leafFeature: any) => {
          return leafFeature.properties;
        })
      );
      self.clusterDetailClusterHash = newHash;

      setTimeout(() => {
        self.clusterDetail?.map((e: any) =>
          e?.elements?.container?.classList.add("fadeIn")
        );
        setTimeout(() => {
          self.clusterDetailAnimating = true;
        }, 200);
      }, 20);
      self.clusterDetailOpen = true;
    }
  }

  /**
   * Calls `onSettled` once when the move that carries the returned token as `cmSettle` in its event data has ended and
   * the map has drawn what it loaded for the new view (the clusters drawn at the new zoom come from tiles that arrive
   * after the move). Other `moveend` events are ignored: starting a move first ends the one that is running, and that
   * one's `moveend` comes before the new move. `cancelPending` makes the token stale.
   */
  waitForSettle(map: MapLibreMap, onSettled: () => void): number {
    const self = this;
    self.cancelPending();
    const mine = self.settleToken;
    self.settleMap = map;
    const onIdle = () => {
      self.settleListener = null;
      self.settleMap = null;
      onSettled();
    };
    const onMoveEnd = (e: any) => {
      if (e?.cmSettle !== mine) return;
      map.off("moveend", onMoveEnd);
      if (map.loaded()) {
        onIdle();
      } else {
        self.settleEvent = "idle";
        self.settleListener = onIdle;
        map.once("idle", onIdle);
      }
    };
    self.settleEvent = "moveend";
    self.settleListener = onMoveEnd;
    map.on("moveend", onMoveEnd);
    return mine;
  }

  cancelPending() {
    const self = this;
    self.settleToken += 1;
    if (self.settleListener && self.settleMap) {
      self.settleMap.off(self.settleEvent, self.settleListener);
    }
    self.settleListener = null;
    self.settleMap = null;
  }

  hide() {
    const self = this;
    self.cancelPending();
    const currentHash = self.clusterDetailClusterHash;
    if (!self.spiderfier || !self.clusterDetailOpen) return;

    self.clusterDetail?.map((e: any) =>
      e?.elements?.container?.classList.add("fadeOut")
    );

    setTimeout(() => {
      if (self.clusterDetailClusterHash === currentHash) {
        self.clusterDetailAnimating = false;
        self.spiderfier?.unspiderfy();
        self.clusterDetailOpen = false;
        self.clusterDetailClusterHash = null;
        self.clusterDetail = null;
      }
    }, 200);
  }
}
