import { useRef, useState, useEffect } from "react";
import { primaryInput } from "detect-it";
import { GPUInitializationError } from "maplibre-gl";

import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import {
  useMapContext,
  useMenuButtonContext,
  useQuickSearchContext,
  useMainContentContext,
  useConfigContext,
} from "~/provider";

import { chakra, Box, Flex } from "@chakra-ui/react";
import { IconButton } from "~/components/ui/IconButton";
import { SVG } from "~/components/ui/SVG";
import type { CultureMap } from "~/services/CultureMap";

// Failed positions in a row after which the position watch ends.
const maxGeolocationErrors = 5;

const userGeoLocationOptions = {
  enableHighAccuracy: true,
  maximumAge: 30000,
  timeout: 27000,
};

const MapControl = ({ layout }: { layout: string }) => {
  const { t } = useAppTranslations();

  const cultureMap = useMapContext();
  const config = useConfigContext();

  const mapContainer = useRef<HTMLDivElement>(null);
  const geolocationButton = useRef<HTMLButtonElement>(null);
  const buttonContainer = useRef<HTMLDivElement>(null);
  const cultureMapRef = useRef<CultureMap>(undefined);

  const { onMenuToggle, isMenuOpen } = useMenuButtonContext();
  const { isQuickSearchOpen, onQuickSearchToggle } = useQuickSearchContext();
  const { isMainContentOpen } = useMainContentContext();

  const { isMobile, isTablet, isTabletWide, isDesktopAndUp } =
    useIsBreakPoint();

  const buttonDiameter = isMobile ? 38 : 55;
  const buttonSpacing = isMobile ? "10px" : "14px";
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapUnavailable, setMapUnavailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (cultureMapRef.current || !mapContainer.current || !cultureMap) return;

    // A browser without WebGL2 makes the map constructor throw. The page
    // works without the map, so that failure stops here and a notice stands in
    // the map area. Any other error is a real fault and goes on.
    try {
      cultureMap.init(
        mapContainer.current,
        (state: boolean) => {
          if (mounted) setMapLoaded(state);
        },
        layout === "light"
      );
    } catch (error) {
      if (!(error instanceof GPUInitializationError)) throw error;
      console.error(error);
      // biome-ignore lint/nursery/useReactCompiler: the notice is the answer to the map failing to start, which only the start itself shows
      setMapUnavailable(true);
      return;
    }

    cultureMapRef.current = cultureMap;
    return () => {
      mounted = false;
    };
  }, [cultureMap, layout]);

  useEffect(() => {
    const onWheel = (e: MouseEvent) => e.preventDefault();
    const ref = buttonContainer.current;
    if (typeof window !== "undefined" && ref) {
      ref.addEventListener("wheel", onWheel, { passive: false });
    }

    return () => {
      if (typeof window !== "undefined" && ref) {
        ref.removeEventListener("wheel", onWheel);
      }
    };
  }, []);

  const geoLocationWatchIdRef = useRef(0);

  const [geolocationActive, setGeolocationActive] = useState(false);
  // A ref: the watch callback is the one from the render of the button press, a state would stay false in it and pan
  // the map back to the visitor on every position.
  const geolocationFirstPositionRef = useRef(false);

  // Failed positions in a row; a good position starts the count again. A ref for the same reason as above.
  const geolocationErrorCountRef = useRef(0);

  const geolocationStop = () => {
    setGeolocationActive(false);
    geolocationFirstPositionRef.current = false;
    geolocationErrorCountRef.current = 0;
    cultureMap?.clearUserLocation();
    if (geoLocationWatchIdRef.current !== 0) {
      if ("geolocation" in navigator)
        navigator.geolocation.clearWatch(geoLocationWatchIdRef.current);
      geoLocationWatchIdRef.current = 0;
    }
  };

  const geolocationError = (err: GeolocationPositionError) => {
    console.error(err);
    cultureMap?.clearUserLocation();
    geolocationErrorCountRef.current += 1;
    // A refused permission cannot recover, so the watch ends at once. Other failures (unavailable, timeout) are
    // usually short: the button stays on and the watch goes on until five fail in a row. The first-position flag
    // stays, so the next position draws the dot again without panning the map.
    if (
      err?.code === 1 ||
      geolocationErrorCountRef.current >= maxGeolocationErrors
    ) {
      geolocationStop();
    }
  };

  const geolocationUpdate = (position: GeolocationPosition) => {
    if (position?.coords?.longitude && position?.coords?.latitude) {
      geolocationErrorCountRef.current = 0;
      if (
        position?.coords?.longitude >= config.bounds[0][0] &&
        position?.coords?.longitude <= config.bounds[1][0] &&
        position?.coords?.latitude >= config.bounds[0][1] &&
        position?.coords?.latitude <= config.bounds[1][1]
      ) {
        cultureMap?.setUserLocation(
          position?.coords?.longitude,
          position?.coords?.latitude
        );
        if (!geolocationFirstPositionRef.current) {
          cultureMap?.panTo(
            position?.coords?.longitude,
            position?.coords?.latitude
          );
          geolocationFirstPositionRef.current = true;
        }
      } else {
        geolocationStop();
      }
    }
  };

  const geolocationToggle = () => {
    if (geolocationActive) {
      geolocationStop();
    } else {
      setGeolocationActive(true);
      geolocationFirstPositionRef.current = false;
      geolocationErrorCountRef.current = 0;
      if (geoLocationWatchIdRef.current !== 0) {
        if ("geolocation" in navigator)
          navigator.geolocation.clearWatch(geoLocationWatchIdRef.current);
        geoLocationWatchIdRef.current = 0;
      }

      if ("geolocation" in navigator) {
        geoLocationWatchIdRef.current = navigator.geolocation.watchPosition(
          geolocationUpdate,
          geolocationError,
          userGeoLocationOptions
        );
      }
    }
    geolocationButton.current?.blur();
  };

  const buttonVisible = mapLoaded
    ? layout === "light" ||
      (!isMainContentOpen && !(isTablet || isDesktopAndUp)) ||
      isTablet ||
      isDesktopAndUp
    : false;
  return (
    <>
      <chakra.nav
        position="fixed"
        right={isTabletWide || isDesktopAndUp ? "20px" : "10px"}
        top={
          layout === "light"
            ? isTabletWide || isDesktopAndUp
              ? "20px"
              : "10px"
            : isDesktopAndUp
              ? "100px"
              : isTabletWide
                ? "80px"
                : "70px"
        }
        zIndex="2"
        transition="opacity 0.3s"
        opacity={buttonVisible ? 1 : 0}
        pointerEvents={buttonVisible ? undefined : "none"}
        // hidden controls are neither announced nor focusable
        inert={!buttonVisible}
        aria-label={t(
          "navigation.quicksearchAndMap",
          "Quicksearch and map navigation"
        )}
      >
        <Flex
          direction="column"
          css={{
            "& div": {
              _last: {
                mb: 0,
              },
            },
          }}
        >
          {(isTabletWide || isDesktopAndUp) && layout !== "light" && (
            <Box
              layerStyle="blurredWhite"
              position="relative"
              mb={buttonSpacing}
              w={buttonDiameter}
              h={buttonDiameter}
              borderRadius={buttonDiameter}
            >
              <Box
                opacity={isQuickSearchOpen ? 1 : 0}
                transition="opacity 0.3s"
              >
                <Box
                  position="absolute"
                  top="0"
                  left="0"
                  w={buttonDiameter}
                  h={buttonDiameter}
                  zIndex={isQuickSearchOpen ? 2 : 1}
                  css={{
                    touchAction: "none",
                  }}
                >
                  <IconButton
                    variant="outline"
                    aria-label={t("menu.button.closeSearch", "Close search")}
                    icon={<SVG type="cross" fill />}
                    position="relative"
                    borderRadius="100px"
                    p="0"
                    paddingInlineStart="0"
                    paddingInlineEnd="0"
                    w={buttonDiameter}
                    h={buttonDiameter}
                    bg="transparent"
                    onClick={() => {
                      onQuickSearchToggle();
                    }}
                    pointerEvents={isQuickSearchOpen ? undefined : "none"}
                    tabIndex={isQuickSearchOpen ? undefined : -1}
                    aria-controls="search"
                    aria-haspopup="true"
                    aria-expanded="true"
                    aria-hidden={isQuickSearchOpen ? undefined : "true"}
                  />
                </Box>
              </Box>
              <Box
                opacity={isQuickSearchOpen ? 0 : 1}
                transition="opacity 0.3s"
              >
                <Box
                  position="absolute"
                  top="0"
                  left="0"
                  w={buttonDiameter}
                  h={buttonDiameter}
                  zIndex={isQuickSearchOpen ? 1 : 2}
                  css={{
                    touchAction: "none",
                  }}
                >
                  <IconButton
                    variant="outline"
                    aria-label={t("menu.button.openSearch", "Open search")}
                    icon={<SVG type="search" fill />}
                    position="relative"
                    borderRadius="100px"
                    p="0"
                    paddingInlineStart="0"
                    paddingInlineEnd="0"
                    bg="transparent"
                    w={buttonDiameter}
                    h={buttonDiameter}
                    onClick={() => {
                      if (isMenuOpen && !isQuickSearchOpen) {
                        onMenuToggle();
                      }
                      onQuickSearchToggle();
                    }}
                    pointerEvents={isQuickSearchOpen ? "none" : undefined}
                    tabIndex={isQuickSearchOpen ? -1 : undefined}
                    aria-controls="search"
                    aria-haspopup="true"
                    aria-expanded="false"
                    aria-hidden={isQuickSearchOpen ? "true" : undefined}
                  />
                </Box>
              </Box>
            </Box>
          )}

          <Box
            layerStyle="blurredWhite"
            mb={buttonSpacing}
            w={buttonDiameter}
            h={buttonDiameter}
            borderRadius={buttonDiameter}
            css={{
              touchAction: "none",
            }}
          >
            <IconButton
              variant="outline"
              aria-label={t("menu.button.zoomIntoMap", "Zoom in")}
              icon={<SVG type="plus" fill />}
              position="relative"
              borderRadius="100px"
              p="0"
              paddingInlineStart="0"
              paddingInlineEnd="0"
              w={buttonDiameter}
              h={buttonDiameter}
              bg="transparent"
              onClick={(e) => {
                // the DOM event tells the map this is the visitor's move
                if (cultureMapRef?.current?.map)
                  cultureMapRef.current.map.zoomIn(
                    { duration: 1000 },
                    { originalEvent: e.nativeEvent }
                  );
              }}
            />
          </Box>
          <Box
            layerStyle="blurredWhite"
            mb={buttonSpacing}
            w={buttonDiameter}
            h={buttonDiameter}
            borderRadius={buttonDiameter}
            css={{
              touchAction: "none",
            }}
          >
            <IconButton
              variant="outline"
              aria-label={t("menu.button.zoomOutOfMap", "Zoom out")}
              icon={<SVG type="minus" fill />}
              position="relative"
              borderRadius="100px"
              p="0"
              paddingInlineStart="0"
              paddingInlineEnd="0"
              w={buttonDiameter}
              h={buttonDiameter}
              bg="transparent"
              onClick={(e) => {
                if (cultureMapRef?.current?.map)
                  cultureMapRef.current.map.zoomOut(
                    { duration: 1000 },
                    { originalEvent: e.nativeEvent }
                  );
              }}
            />
          </Box>
          {isMobile && primaryInput === "touch" && (
            <Box
              layerStyle="blurredWhite"
              mb={buttonSpacing}
              w={buttonDiameter}
              h={buttonDiameter}
              borderRadius={buttonDiameter}
              css={{
                touchAction: "none",
              }}
            >
              <IconButton
                ref={geolocationButton}
                variant="outline"
                aria-label={t("menu.button.findMyLocation", "Find my location")}
                icon={<SVG type="location" fill />}
                position="relative"
                borderRadius="100px"
                p="0"
                paddingInlineStart="0"
                paddingInlineEnd="0"
                w={buttonDiameter}
                h={buttonDiameter}
                bg={geolocationActive ? "white" : "transparent"}
                shadow={geolocationActive ? "0 0px 3px 1px #E42B20" : undefined}
                onClick={geolocationToggle}
              />
            </Box>
          )}
        </Flex>
      </chakra.nav>
      <Box
        className="map-wrap"
        position="fixed"
        zIndex="1"
        left="0"
        top="0"
        h="100vh"
        w="100vw"
        ref={buttonContainer}
        aria-hidden="true"
        tabIndex={-1}
        role="presentation"
      >
        <Box
          ref={mapContainer}
          position="relative"
          className="map"
          w="100%"
          h="100%"
          tabIndex={-1}
        />
      </Box>
      {mapUnavailable && (
        <Box
          role="status"
          position="fixed"
          zIndex="1"
          left="50%"
          bottom="20px"
          transform="translateX(-50%)"
          maxW="calc(100vw - 20px)"
          px="4"
          py="2"
          textAlign="center"
          layerStyle="blurredWhite"
          pointerEvents="none"
        >
          {t("map.unavailable", "The map can't be shown in this browser.")}
        </Box>
      )}
    </>
  );
};

// The map control is used as `Map` by the layouts; the name stays, the binding does not shadow the global.
export { MapControl as Map };
