// Thank you!
// https://github.com/bewithjonam/mapboxgl-spiderifier
// and https://github.com/ohrie/maplibre-spiderfier

import { type Map as MapLibreMap, Marker } from "maplibre-gl";
import type { PinPropertiesLike } from "./mapTypes";

type SpiderLegParam = {
  x: number;
  y: number;
  angle: number;
  legLength: number;
  index: number;
};

type PopupOffsets = Record<
  | "top"
  | "top-left"
  | "top-right"
  | "bottom"
  | "bottom-left"
  | "bottom-right"
  | "left"
  | "right",
  [number, number]
>;

/** One pin of an opened group: its marker, its elements and where its popup stands. */
export type SpiderLeg = {
  latLng: [number, number];
  feature: PinPropertiesLike;
  elements: { container: HTMLDivElement; pin: HTMLDivElement };
  maplibreMarker: Marker;
  param: SpiderLegParam;
  popupOffset: PopupOffsets;
};

type SpiderOptions = {
  color: string;
  customPin: boolean;
  initializeLeg: (spiderLeg: SpiderLeg) => void;
  onClick: (e: MouseEvent, spiderLeg: SpiderLeg) => void;
  circleSpiralSwitchover: number;
  spiralGap: number;
  spiralFootSeparation: number;
  spiralLengthFactor: number;
  dotRadius: number;
  clusterRadius: number;
};

export class MapSpiderfier {
  map: MapLibreMap;
  options: SpiderOptions;
  twoPi: number;
  previousSpiderLegs: SpiderLeg[];

  // pin: L.Marker | undefined;
  // map: L.Map | undefined;

  // storePoint: (geolocation: GeoLocation) => void;

  constructor(map: MapLibreMap, userOptions: Partial<SpiderOptions>) {
    this.map = map;
    this.options = {
      color: "transparent",
      customPin: false, // If false, sets a default icon for pins in spider legs.
      initializeLeg: () => {
        // default: nothing to initialise
      },
      onClick: () => {
        // default: nothing to do
      },
      // --- <SPIDER TUNING Params>
      // circleSpiralSwitchover: show spiral instead of circle from this marker count upwards
      //                        0 -> always spiral; Infinity -> always circle
      circleSpiralSwitchover: 12,
      // The spiral starts outside the cluster bubble and the first pin (clusterRadius + dotRadius)
      // plus spiralGap, and the feet are further apart than a pin is wide, so no two pins overlap.
      spiralGap: 8,
      spiralFootSeparation: 36, // related to size of spiral (experiment!)
      spiralLengthFactor: 3, // ditto
      dotRadius: 16,
      clusterRadius: 20,
      // ---
    };
    this.twoPi = Math.PI * 2;
    this.previousSpiderLegs = [];

    Object.assign(this.options, userOptions);
  }

  // fallow-ignore-next-line unused-class-member -- called by MapClusterDetail on a value fallow cannot type.
  spiderfy(latLng: [number, number], features: PinPropertiesLike[]) {
    const spiderLegParams = this.generateSpiderLegParams(features.length);
    const spiderLegs = features.map((feature, index) => {
      const spiderLegParam = spiderLegParams[index];
      const elements = this.createMarkerElements(spiderLegParam, feature);

      const maplibreMarker = new Marker({
        element: elements.container,
      }).setLngLat(latLng);

      const spiderLeg: SpiderLeg = {
        latLng,
        feature,
        elements,
        maplibreMarker,
        param: spiderLegParam,
        popupOffset: this.popupOffsetForSpiderLeg({ param: spiderLegParam }),
      };

      this.options.initializeLeg(spiderLeg);

      elements.container.onclick = (e) => {
        this.options.onClick(e, spiderLeg);
      };

      return spiderLeg;
    });

    this.each((spiderLeg) => {
      spiderLeg.maplibreMarker.addTo(this.map);
    }, spiderLegs.reverse());

    this.previousSpiderLegs = spiderLegs;

    return spiderLegs;
  }

  unspiderfy() {
    this.each((spiderLeg) => {
      spiderLeg.maplibreMarker.remove();
    }, this.previousSpiderLegs.reverse());
    this.previousSpiderLegs = [];
  }

  generateSpiderLegParams(count: number) {
    if (count >= this.options.circleSpiralSwitchover) {
      return this.generateSpiralParams(count);
    } else {
      return this.generateCircleParams(count);
    }
  }

  generateSpiralParams(count: number) {
    let legLength =
        this.options.clusterRadius +
        this.options.dotRadius +
        this.options.spiralGap,
      angle = 0;
    return this.mapTimes(count, (index) => {
      angle =
        angle +
        (this.options.spiralFootSeparation / legLength + index * 0.0005);
      const pt = {
        x: legLength * Math.cos(angle),
        y: legLength * Math.sin(angle),
        angle: angle,
        legLength: legLength,
        index: index,
      };
      legLength =
        legLength + (this.twoPi * this.options.spiralLengthFactor) / angle;
      return pt;
    });
  }

  generateCircleParams(count: number) {
    const circumference =
        (this.options.clusterRadius +
          this.options.dotRadius +
          12 +
          (count > 6 ? this.options.dotRadius : 0)) *
        2 *
        (this.twoPi / 2),
      legLength = circumference / this.twoPi, // = radius from circumference
      angleStep = this.twoPi / count;

    return this.mapTimes(count, (index) => {
      const angle = index * angleStep;
      return {
        x: legLength * Math.cos(angle),
        y: legLength * Math.sin(angle),
        angle: angle,
        legLength: legLength,
        index: index,
      };
    });
  }

  createMarkerElements(
    spiderLegParam: SpiderLegParam,
    feature: PinPropertiesLike
  ) {
    const containerElem = document.createElement("div"),
      pinElem = document.createElement("div");
    // , lineElem: any = document.createElement("div")
    containerElem.setAttribute("data-id", String(feature?.id));
    containerElem.className = "spider-leg-container";
    // The legs lie in the map's canvas container: a click on a leg must not reach the map as a click on what
    // lies under it (another pin or group), nor as a double click that zooms.
    for (const type of ["click", "dblclick"]) {
      containerElem.addEventListener(type, (e: Event) => e.stopPropagation());
    }
    // lineElem.className = "spider-leg-line";
    pinElem.className = `spider-leg-pin${this.options.customPin ? "" : " default-spider-pin"}`;

    // containerElem.appendChild(lineElem);
    containerElem.appendChild(pinElem);

    pinElem.style.backgroundColor = feature?.color ?? this.options.color;

    containerElem.style.marginLeft = `${spiderLegParam.x}px`;
    containerElem.style.marginTop = `${spiderLegParam.y}px`;

    // lineElem.style.height = spiderLegParam.legLength + "px";
    // // lineElem.style.transform = 'rotate(' + (2*Math.PI - spiderLegParam.angle) +'rad)';
    // lineElem.style.transform =
    //   "rotate(" + (spiderLegParam.angle - Math.PI / 2) + "rad)";

    return {
      container: containerElem,
      // line: lineElem,
      pin: pinElem,
    };
  }

  // Utility
  each(callback: (spiderLeg: SpiderLeg) => void, legs?: SpiderLeg[]) {
    (legs ?? this.previousSpiderLegs).forEach(callback);
  }

  eachTimesFn(count: number, iterator: (index: number) => void) {
    if (!count) {
      return;
    }
    for (let i = 0; i < count; i++) {
      iterator(i);
    }
  }

  mapTimes<T>(count: number, iterator: (index: number) => T) {
    const result: T[] = [];
    this.eachTimesFn(count, (i) => {
      result.push(iterator(i));
    });
    return result;
  }

  popupOffsetForSpiderLeg(
    spiderLeg: { param: SpiderLegParam },
    offset?: number
  ): PopupOffsets {
    const pinOffsetX = spiderLeg.param.x;
    const pinOffsetY = spiderLeg.param.y;

    const offsetVariant = (
      offset: [number, number],
      variantX: number,
      variantY: number
    ): [number, number] => {
      return [offset[0] + (variantX || 0), offset[1] + (variantY || 0)];
    };

    const base = offset ?? 0;
    return {
      top: offsetVariant([0, base], pinOffsetX, pinOffsetY),
      "top-left": offsetVariant([base, base], pinOffsetX, pinOffsetY),
      "top-right": offsetVariant([-base, base], pinOffsetX, pinOffsetY),
      bottom: offsetVariant([0, -base], pinOffsetX, pinOffsetY),
      "bottom-left": offsetVariant([base, -base], pinOffsetX, pinOffsetY),
      "bottom-right": offsetVariant([-base, -base], pinOffsetX, pinOffsetY),
      left: offsetVariant([base, -base], pinOffsetX, pinOffsetY),
      right: offsetVariant([-base, -base], pinOffsetX, pinOffsetY),
    };
  }
}
