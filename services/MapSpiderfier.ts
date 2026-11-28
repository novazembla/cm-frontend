// Thank you!
// https://github.com/bewithjonam/mapboxgl-spiderifier
// and https://github.com/ohrie/maplibre-spiderfier

import { Map as MapLibreMap, Marker } from "maplibre-gl";

export class MapSpiderfier {
  map: MapLibreMap;
  util: any;
  options: any;
  twoPi: number;
  previousSpiderLegs: any;

  // pin: L.Marker | undefined;
  // map: L.Map | undefined;

  // storePoint: (geolocation: GeoLocation) => void;

  constructor(map: MapLibreMap, userOptions: any) {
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

    for (const attrname in userOptions) {
      this.options[attrname] = userOptions[attrname];
    }
  }

  spiderfy(latLng: any, features: any) {
    const spiderLegParams = this.generateSpiderLegParams(features.length);
    const spiderLegs: any = features.map((feature: any, index: number) => {
      const spiderLegParam = spiderLegParams[index];
      const elements = this.createMarkerElements(spiderLegParam, feature);
      let spiderLeg: any;

      const maplibreMarker = new Marker({ element: elements.container }).setLngLat(
        latLng
      );

      spiderLeg = {
        latLng,
        feature,
        elements,
        maplibreMarker,
        param: spiderLegParam,
      };

      spiderLeg = {
        ...spiderLeg,
        popupOffset: this.popupOffsetForSpiderLeg(spiderLeg),
      };

      this.options.initializeLeg(spiderLeg);

      elements.container.onclick = (e: any) => {
        this.options.onClick(e, spiderLeg);
      };

      return spiderLeg;
    });

    this.each((spiderLeg: any) => {
      spiderLeg.maplibreMarker.addTo(this.map);
    }, spiderLegs.reverse());

    this.previousSpiderLegs = spiderLegs;

    return spiderLegs;
  }

  unspiderfy() {
    this.each((spiderLeg: any, index: any) => {
      spiderLeg.maplibreMarker.remove();
    }, this.previousSpiderLegs.reverse());
    this.previousSpiderLegs = [];
  }

  generateSpiderLegParams(count: any) {
    if (count >= this.options.circleSpiralSwitchover) {
      return this.generateSpiralParams(count);
    } else {
      return this.generateCircleParams(count);
    }
  }

  generateSpiralParams(count: any) {
    let legLength =
        this.options.clusterRadius +
        this.options.dotRadius +
        this.options.spiralGap,
      angle = 0;
    return this.mapTimes(count, (index: any) => {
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

  generateCircleParams(count: any) {
    const circumference =
        (this.options.clusterRadius +
          this.options.dotRadius +
          12 +
          (count > 6 ? this.options.dotRadius : 0)) *
        2 *
        (this.twoPi / 2),
      legLength = circumference / this.twoPi, // = radius from circumference
      angleStep = this.twoPi / count;

    return this.mapTimes(count, function (index: any) {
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

  createMarkerElements(spiderLegParam: any, feature: any) {
    const containerElem: any = document.createElement("div"),
      pinElem: any = document.createElement("div");
    // , lineElem: any = document.createElement("div")
    containerElem.setAttribute("data-id", feature?.id);
    containerElem.className = "spider-leg-container";
    // The legs lie in the map's canvas container: a click on a leg must not reach the map as a click on what
    // lies under it (another pin or group), nor as a double click that zooms.
    ["click", "dblclick"].forEach((type) =>
      containerElem.addEventListener(type, (e: Event) => e.stopPropagation())
    );
    // lineElem.className = "spider-leg-line";
    pinElem.className =
      "spider-leg-pin" + (this.options.customPin ? "" : " default-spider-pin");

    // containerElem.appendChild(lineElem);
    containerElem.appendChild(pinElem);

    pinElem.style["background-color"] = feature?.color ?? this.options.color;

    containerElem.style["margin-left"] = spiderLegParam.x + "px";
    containerElem.style["margin-top"] = spiderLegParam.y + "px";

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
  each(callback: any, arr?: any) {
    (arr ?? this.previousSpiderLegs).forEach(callback);
  }

  eachFn(arr: any, iterator: any) {
    let i = 0;
    if (!arr || !arr.length) {
      return [];
    }
    for (i = 0; i < arr.length; i++) {
      iterator(arr[i], i);
    }
  }

  eachTimesFn(count: any, iterator: any) {
    if (!count) {
      return [];
    }
    for (let i = 0; i < count; i++) {
      iterator(i);
    }
  }

  mapFn(arr: any, iterator: any) {
    const result: any = [];
    this.eachFn(arr, function (item: any, i: any) {
      result.push(iterator(item, i));
    });
    return result;
  }

  mapTimes(count: any, iterator: any) {
    const result: any[] = [];
    this.eachTimesFn(count, function (i: number) {
      result.push(iterator(i));
    });
    return result;
  }

  popupOffsetForSpiderLeg(spiderLeg: any, offset?: any) {
    const pinOffsetX = spiderLeg.param.x;
    const pinOffsetY = spiderLeg.param.y;

    const offsetVariant = (offset: any, variantX: any, variantY: any) => {
      return [offset[0] + (variantX || 0), offset[1] + (variantY || 0)];
    };

    offset = offset ?? 0;
    return {
      top: offsetVariant([0, offset], pinOffsetX, pinOffsetY),
      "top-left": offsetVariant([offset, offset], pinOffsetX, pinOffsetY),
      "top-right": offsetVariant([-offset, offset], pinOffsetX, pinOffsetY),
      bottom: offsetVariant([0, -offset], pinOffsetX, pinOffsetY),
      "bottom-left": offsetVariant([offset, -offset], pinOffsetX, pinOffsetY),
      "bottom-right": offsetVariant([-offset, -offset], pinOffsetX, pinOffsetY),
      left: offsetVariant([offset, -offset], pinOffsetX, pinOffsetY),
      right: offsetVariant([-offset, -offset], pinOffsetX, pinOffsetY),
    };
  }
}
