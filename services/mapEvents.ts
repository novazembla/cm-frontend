import type {
  Map as MapLibreMap,
  MapEventType,
  MapLayerEventType,
} from "maplibre-gl";

type Off = (map: MapLibreMap) => void;

/** The listeners a map class has put on the map, so that `clear` takes all of them off again. */
export class MapEventRegistry {
  private offs = new Map<string, Off>();

  get size(): number {
    return this.offs.size;
  }

  /** Listens to `type` on the features of `layer`; a second listener under the same type and layer replaces the entry. */
  onLayer<K extends keyof MapLayerEventType>(
    map: MapLibreMap,
    type: K,
    layer: string,
    listener: (e: MapLayerEventType[K]) => void
  ): void {
    map.on(type, layer, listener);
    this.offs.set(`${type}-${layer}`, (current) =>
      current.off(type, layer, listener)
    );
  }

  /** Listens to `type` on the whole map. */
  on<K extends keyof MapEventType>(
    map: MapLibreMap,
    type: K,
    listener: (e: MapEventType[K]) => void
  ): void {
    map.on(type, listener);
    this.offs.set(type, (current) => current.off(type, listener));
  }

  /** Takes every listener off the map given now (the map of the moment, as before) and forgets them. */
  clear(map: MapLibreMap): void {
    for (const off of this.offs.values()) off(map);
    this.offs.clear();
  }
}
