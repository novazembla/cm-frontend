import { Marker } from "maplibre-gl";
import type { CultureMap } from "./CultureMap";

export class MapUserLocation {
  cultureMap: CultureMap;

  events: Record<string, any> = {};
  lat: number | null = null;
  lng: number | null = null;

  hash: string;

  marker: Marker | null = null;

  constructor(cultureMap: CultureMap) {
    this.cultureMap = cultureMap;
    this.hash = "";
  }

  setData(lng: number, lat: number) {
    this.lng = lng;
    this.lat = lat;
  }

  render() {

    if (this.cultureMap?.map && this.lng !== null && this.lat !== null) {
      const currentHash = `${this.lng.toFixed(5)}-${this.lat.toFixed(5)}`;

      if (currentHash === this.hash) return;
      this.clear();
      this.hash = currentHash;

      const el = document.createElement("div");
      el.className = "userlocation";

      const dot = document.createElement("div");
      dot.className = "dot";

      const dot2 = document.createElement("div");
      dot2.className = "dotdot";
      dot.appendChild(dot2);

      el.appendChild(dot);

      this.marker = new Marker({ element: el })
        .setLngLat([this.lng, this.lat])
        .addTo(this.cultureMap?.map);
    }
  }

  clear() {
    if (this.cultureMap?.map && this.marker) {
      this.marker.remove();
    }
    this.marker = null;
    this.hash = "";
  }
}
