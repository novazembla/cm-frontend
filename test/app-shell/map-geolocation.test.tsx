import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { Map as MapControl } from "~/components/app/Map";
import { renderApp } from "../support/renderApp";
import { setViewport } from "../support/viewport";
import { ShellProviders } from "./helpers";

// The map object is a stand-in: what the position button hands to it, and when it ends the browser's position watch.
const init = vi.fn();
const fake = {
  init,
  clearUserLocation: vi.fn(),
  setUserLocation: vi.fn(),
  panTo: vi.fn(),
};

vi.mock("detect-it", () => ({ primaryInput: "touch" }));
vi.mock("~/provider/MapContextProvider", () => ({
  MapContextProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("~/provider/MapContext", () => ({
  useMapContext: () => fake,
}));

const INSIDE = { longitude: 13.4979, latitude: 52.5117 };
const NEARBY = { longitude: 13.5012, latitude: 52.5131 };
const OUTSIDE = { longitude: 2.3522, latitude: 48.8566 };

const watchPosition = vi.fn();
const clearWatch = vi.fn();
let onPosition: (p: GeolocationPosition) => void;
let onError: (e: GeolocationPositionError) => void;

const position = (c: { longitude: number; latitude: number }) =>
  ({ coords: c }) as GeolocationPosition;
const failure = (code: number) =>
  ({ code, message: "failed" }) as GeolocationPositionError;

const Page = () => (
  <ShellProviders>
    <MapControl layout="full" />
  </ShellProviders>
);

const button = () =>
  screen.getByRole("button", { name: "Find my location", hidden: true });
// "on" is the white button with the red ring; "off" is transparent without a ring
const isOn = () => getComputedStyle(button()).boxShadow.includes("228, 43, 32");
const fail = (code = 2) => act(() => onError(failure(code)));
const fix = (c = INSIDE) => act(() => onPosition(position(c)));

async function start() {
  setViewport("mobile");
  await renderApp({ Component: Page, locale: "en" });
  act(() => init.mock.calls[0][1](true));
  fireEvent.click(button());
  expect(watchPosition).toHaveBeenCalledTimes(1);
  [onPosition, onError] = watchPosition.mock.calls[0];
}

beforeEach(() => {
  vi.clearAllMocks();
  watchPosition.mockReturnValue(7);
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { watchPosition, clearWatch },
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("Map position button", () => {
  it("a failed position clears the dot, but the button stays on and the watch keeps running", async () => {
    await start();
    expect(isOn()).toBe(true);
    fail(2);
    expect(fake.clearUserLocation).toHaveBeenCalled();
    expect(isOn()).toBe(true);
    expect(clearWatch).not.toHaveBeenCalled();
  });

  it("a good position after a failed one draws the dot again without moving the map", async () => {
    await start();
    fix(INSIDE);
    expect(fake.panTo).toHaveBeenCalledTimes(1);
    fail(3);
    fake.setUserLocation.mockClear();
    fix(NEARBY);
    expect(fake.setUserLocation).toHaveBeenCalledWith(
      NEARBY.longitude,
      NEARBY.latitude
    );
    expect(fake.panTo).toHaveBeenCalledTimes(1);
    expect(isOn()).toBe(true);
  });

  it("five failed positions in a row end the watch and the button shows off", async () => {
    await start();
    for (let i = 0; i < 4; i++) fail(2);
    expect(isOn()).toBe(true);
    expect(clearWatch).not.toHaveBeenCalled();
    fail(2);
    expect(clearWatch).toHaveBeenCalledWith(7);
    expect(isOn()).toBe(false);
  });

  it("a good position between failures starts the count again", async () => {
    await start();
    for (let i = 0; i < 4; i++) fail(3);
    fix(INSIDE);
    for (let i = 0; i < 4; i++) fail(3);
    expect(isOn()).toBe(true);
    expect(clearWatch).not.toHaveBeenCalled();
    fail(3);
    expect(clearWatch).toHaveBeenCalledWith(7);
    expect(isOn()).toBe(false);
  });

  it("a refused permission ends the watch at once", async () => {
    await start();
    fail(1);
    expect(clearWatch).toHaveBeenCalledWith(7);
    expect(isOn()).toBe(false);
  });

  it("a position outside the map area ends the watch", async () => {
    await start();
    fix(OUTSIDE);
    expect(clearWatch).toHaveBeenCalledWith(7);
    expect(isOn()).toBe(false);
  });

  it("after the watch ended on failures, pressing the button starts a new watch with a fresh count", async () => {
    await start();
    for (let i = 0; i < 5; i++) fail(2);
    expect(isOn()).toBe(false);
    fireEvent.click(button());
    expect(watchPosition).toHaveBeenCalledTimes(2);
    [onPosition, onError] = watchPosition.mock.calls[1];
    for (let i = 0; i < 4; i++) fail(2);
    expect(isOn()).toBe(true);
  });
});
