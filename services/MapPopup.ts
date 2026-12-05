import { Popup } from "maplibre-gl";
import { primaryInput } from "detect-it";
import type { CultureMap } from "./CultureMap";
import type { DetailKind } from "~/utils/detailPath";

export class MapPopup {
  locationHash = "";

  closeTimeout1: ReturnType<typeof setTimeout> | undefined = undefined;
  closeTimeout2: ReturnType<typeof setTimeout> | undefined = undefined;

  popup = new Popup({
    closeButton: false,
    closeOnClick: false,
  });
  popupAnimating = false;
  popupAttached = false;
  cultureMap: CultureMap;

  constructor(cultureMap: CultureMap) {
    this.cultureMap = cultureMap;
  }

  show(
    coordinates: [number, number],
    title: string,
    color: string,
    path: string,
    offset?: [number, number],
    kind: DetailKind = "location",
    dateText?: string | null,
    leg?: { clusterId: number; placeId: string }
  ) {
    if (!this.cultureMap?.map) return;

    const hash = `${coordinates[0].toFixed(6)}-${coordinates[1].toFixed(6)}-${path}`;
    // An event opened from its popup also moves the map to its point, as a click on its pin does. A popup of a
    // spider leg has the point of the group, not of the place: the page centres the map on the place itself.
    const flyTo: [number, number] | undefined =
      kind === "event" && !leg ? [coordinates[0], coordinates[1]] : undefined;

    // Pointing at the shown pin again keeps the popup open.
    clearTimeout(this.closeTimeout1);
    clearTimeout(this.closeTimeout2);

    if (this.popupAttached && this.locationHash === hash) {
      // a hide that had already started fading the popup out is undone as well
      this.popup
        ?.getElement()
        ?.querySelector(".popup")
        ?.classList.remove("fadeOut");
      return;
    }

    try {
      this.popupAnimating = true;

      const popupOffset: [number, number] = offset?.length
        ? offset
        : primaryInput === "mouse"
          ? this.cultureMap.POPUP_OFFSET_MOUSE
          : this.cultureMap.POPUP_OFFSET_TOUCH;
      this.popup.setOffset(popupOffset);

      const containerElem = document.createElement("div");
      const titleElem = document.createElement("div");
      // a date line takes the room of the third title line, so the popup keeps its size
      titleElem.className = dateText
        ? "title hasDate clampTwoLines"
        : "title clampThreeLines";
      titleElem.textContent = title;

      // a popup of a spider leg tells which group the leg belongs to
      const navigate = () =>
        leg
          ? this.cultureMap.onMapPointNavigate(path, flyTo, leg)
          : this.cultureMap.onMapPointNavigate(path, flyTo);

      const arrowElem = document.createElement("a");
      arrowElem.className = "arrow";
      arrowElem.setAttribute("href", "#");
      arrowElem.textContent =
        kind === "event"
          ? this.cultureMap.tHelper.t("map.popupviewEvent", "View event")
          : this.cultureMap.tHelper.t("map.popupviewLocation", "View location");
      arrowElem.addEventListener("click", (e: Event) => {
        if (!this.cultureMap?.map) return;
        e.preventDefault();
        // the box around the link opens the page on a click as well: the click ends here
        e.stopPropagation();
        navigate();
        this.hide();
      });
      containerElem.className = "popup";
      containerElem.style.borderColor = color;

      const flexElem = document.createElement("div");

      containerElem.appendChild(titleElem);
      if (dateText) {
        const dateElem = document.createElement("div");
        dateElem.className = "date";
        dateElem.textContent = dateText;
        containerElem.appendChild(dateElem);
      }
      containerElem.appendChild(flexElem);

      if (primaryInput === "mouse") {
        flexElem.className = "row";

        containerElem.className = "popup mouse";
        containerElem.addEventListener("mouseenter", () => {
          clearTimeout(this.closeTimeout1);
          clearTimeout(this.closeTimeout2);
        });
        containerElem.addEventListener("mouseleave", () => {
          this.hide();
        });
        containerElem.addEventListener("click", () => {
          if (!this.cultureMap?.map) return;
          navigate();
          this.hide();
        });
      } else {
        containerElem.className = "popup touch";
        flexElem.className = "row-space-between";
        const closeElem = document.createElement("a");
        closeElem.className = "close";
        closeElem.setAttribute("href", "#");
        closeElem.textContent = this.cultureMap.tHelper.t(
          "map.popupclose",
          "Close popup"
        );
        closeElem.addEventListener("click", (e: Event) => {
          e.preventDefault();
          this.hide();
        });
        flexElem.appendChild(closeElem);
      }

      flexElem.appendChild(arrowElem);

      this.locationHash = hash;
      // Populate the popup and set its coordinates
      // based on the feature found.
      this.popup
        .setLngLat(coordinates)
        .setDOMContent(containerElem)
        .addTo(this.cultureMap.map);
      this.popupAttached = true;
      // The touch popup stands beside the point; near an edge of the map that pushes it out of the map.
      if (primaryInput !== "mouse") this.keepInsideMap(popupOffset);
      this.cultureMap.overlayZoomLevel = this.cultureMap?.map?.getZoom() ?? 0;

      setTimeout(() => {
        containerElem.classList.add("fadeIn");
        setTimeout(() => {
          this.popupAnimating = false;
        }, 125);
      }, 20);
    } catch (err) {
      // an error here is dropped on purpose: the map keeps working if this call fails
    }
  }

  // Moves the popup back inside the map's box by the amount it sticks out, keeping a small margin. The map may pick
  // another anchor after a move, so the box is measured once more.
  keepInsideMap(offset: [number, number]) {
    const map = this.cultureMap?.map;
    const popupElem = this.popup.getElement();
    if (!map || !popupElem) return;
    const content =
      popupElem.querySelector(".maplibregl-popup-content") ?? popupElem;
    const box = map.getContainer().getBoundingClientRect();
    const margin = 4;
    const shift = (start: number, end: number, min: number, max: number) => {
      if (end - start > max - min - 2 * margin) return 0;
      if (end > max - margin) return max - margin - end;
      if (start < min + margin) return min + margin - start;
      return 0;
    };
    let [x, y] = offset;
    for (let round = 0; round < 2; round++) {
      const rect = content.getBoundingClientRect();
      const dx = shift(rect.left, rect.right, box.left, box.right);
      const dy = shift(rect.top, rect.bottom, box.top, box.bottom);
      if (dx === 0 && dy === 0) return;
      x += dx;
      y += dy;
      this.popup.setOffset([x, y]);
    }
  }

  hide() {
    if (!this.cultureMap?.map) return;

    if (!this.popupAttached) return;

    clearTimeout(this.closeTimeout1);
    clearTimeout(this.closeTimeout2);

    this.closeTimeout1 = setTimeout(() => {
      this.popupAnimating = true;
      this.popup
        .getElement()
        ?.querySelector(".popup")
        ?.classList.add("fadeOut");
    }, 60);
    this.closeTimeout2 = setTimeout(() => {
      this.popupAnimating = false;
      this.popup.remove();
      this.popupAttached = false;
      this.locationHash = "";
    }, 185);
  }
}
