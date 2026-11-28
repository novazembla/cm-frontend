import { useState, useRef, useCallback, useEffect } from "react";
import { Box, useBreakpointValue } from "@chakra-ui/react";
import { IconButton } from "~/components/ui/IconButton";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import { useRouter } from "next/router";
import {
  useMenuButtonContext,
  useQuickSearchContext,
  useMainContentContext,
} from "~/provider";
import { SVG } from "~/components/ui/SVG";

import debounce from "lodash/debounce";
import { primaryInput } from "detect-it";
import useIsMounted from "~/hooks/useIsMounted";
import { usePanGesture } from "~/hooks/usePanGesture";

// Where the drawer and its chevron rest when open (and before the first paint, so the server and the browser agree).
const restTransform = "translateX(0px) translateZ(0)";

const contentPaddingTop = {
  base: "60px",
  xl: "80px",
};

export const MainContent = ({
  isDrawer = true,
  isVerticalContent,
  children,
  buttonVisible = true,
  layerStyle,
}: {
  isDrawer?: boolean;
  layerStyle?: string;
  buttonVisible?: boolean;
  isVerticalContent?: boolean;
  children: React.ReactNode;
}) => {
  const isMounted = useIsMounted();
  const mainContentRef = useRef<HTMLDivElement>(null);
  const motionBoxRef = useRef<HTMLDivElement>(null);
  const chevronRef = useRef<HTMLDivElement>(null);
  const isAnimationRunningRef = useRef<boolean>(false);
  const panPositionXRef = useRef<number>(0);
  const panActive = useRef<boolean>(false);
  const currentWindowWidth = useRef<number>(0);
  // The resize listener is added once and keeps the first render's closure, where the media queries are not known yet
  // (a page that asks for vertical content on small screens still asks for it then): it reads the current value here.
  const isVerticalContentRef = useRef(isVerticalContent);
  isVerticalContentRef.current = isVerticalContent;
  // The width the layout was last computed for: a change of the height alone (address bar, keyboard) is no reason to
  // bring a hidden drawer back.
  const lastWidthRef = useRef(0);

  const { isMenuOpen } = useMenuButtonContext();
  const { isQuickSearchOpen } = useQuickSearchContext();
  const { setMainContentStatus, setMainContentFunctions, isMainContentActive } =
    useMainContentContext();

  const router = useRouter();
  const { isMobile, isTabletWide, isDesktopAndUp } = useIsBreakPoint();

  const [dragLeft, setDragLeft] = useState(0);

  const [isDrawerOpen, setIsDrawerOpen] = useState(true);

  const [isAnimating, setIsAnimating] = useState(false);

  const { t } = useAppTranslations();

  // also update quicksearch
  // also update dragLeft on resize handler below ...
  const contentWidth = useBreakpointValue({
    base: "calc(100vw - 20px)",
    sm: "calc(90vw)",
    md: "calc(80vw)",
    lg: "66.66vw",
    xl: "675px",
    "2xl": "695px",
  });

  // also update quicksearch
  const contentLeft = useBreakpointValue<number | string>({
    base: 0,
    xl: "50px",
    "2xl": "calc(8vw - 55px)",
  });

  const buttontLeft = useBreakpointValue({
    xl: "50px",
    "2xl": "calc(8vw - 55px)",
  });

  // Moves the drawer and the chevron together: at once while a finger moves, with the slide transition otherwise.
  // The position is written to the elements, not kept in state: a state that did not change (a pan back to 0 and then
  // open) would leave the drawer where the finger let go.
  const place = useCallback((x: number, animate: boolean) => {
    for (const el of [motionBoxRef.current, chevronRef.current]) {
      if (!el) continue;
      // "" falls back to the class: transform in 0.3 s
      el.style.transitionProperty = animate ? "" : "none";
      el.style.transform = `translateX(${x}px) translateZ(0)`;
    }
  }, []);

  const onResize = useCallback(() => {
    if (!isMounted) return;
    let dL = window.innerWidth - 60;
    lastWidthRef.current = window.innerWidth;

    const isMobile = window.matchMedia(
      "(max-width: 44.999em)"
    ).matches;
    const isTablet = window.matchMedia(
      "(min-width: 45em) and (max-width: 61.9999em)"
    ).matches;
    const isTabletWide = window.matchMedia(
      "(min-width: 62em) and (max-width: 74.9999em)"
    ).matches;
    const isDesktop = window.matchMedia(
      "(min-width: 75em) and (max-width: 119.9999em)"
    ).matches;

    if (isMobile) {
      dL = window.innerWidth * 0.9 - 60;
    } else if (isTablet && !isTabletWide) {
      dL = window.innerWidth * 0.8 - 80;
    } else if (isTabletWide) {
      dL = window.innerWidth * 0.666 - window.innerWidth * 0.1;
    } else if (isDesktop) {
      dL = 655;
    } else {
      dL = 695 + (window.innerWidth * 0.08 - 55) - 100;
    }

    setDragLeft(dL);

    place(0, true);

    setIsDrawerOpen(true);
    setMainContentStatus(true);
    isAnimationRunningRef.current = false;

    if (motionBoxRef.current) {
      if (isVerticalContentRef.current) {
        if (currentWindowWidth.current !== window.innerWidth) {
          motionBoxRef.current.style.top = `${
            window.innerHeight - Math.max(250, window.innerHeight * 0.25)
          }px`;
          currentWindowWidth.current = window.innerWidth;
        }
      } else {
        motionBoxRef.current.style.top = "0px";
      }
    }
  }, [place, setMainContentStatus, isMounted]);

  // The listener is added once and always calls the latest handler, so that it is also there on a page whose drawer
  // was not active when it mounted.
  const onResizeRef = useRef(onResize);
  onResizeRef.current = onResize;
  const isMainContentActiveRef = useRef(isMainContentActive);
  isMainContentActiveRef.current = isMainContentActive;

  useEffect(() => {
    if (typeof window === "undefined") return;

    lastWidthRef.current = window.innerWidth;
    const onResizeDebounced = debounce(() => {
      if (!isMainContentActiveRef.current) return;
      if (window.innerWidth === lastWidthRef.current) return;
      onResizeRef.current();
    }, 350);
    window.addEventListener("resize", onResizeDebounced);

    return () => {
      onResizeDebounced.cancel();
      window.removeEventListener("resize", onResizeDebounced);
    };
  }, []);

  useEffect(() => {
    onResize();
  }, [router.asPath, onResize, isVerticalContent]);

  const close = useCallback(() => {
    if (!isMounted) return;
    if (!isMainContentActive) return;
    if (isAnimationRunningRef.current) return;

    setIsDrawerOpen(false);
    setMainContentStatus(false);

    isAnimationRunningRef.current = true;

    place(dragLeft * -1, true);

    setIsAnimating(true);
    setTimeout(() => {
      if (!isMounted) return;
      panActive.current = false;
      isAnimationRunningRef.current = false;
      setIsAnimating(false);
    }, 350);
  }, [
    place,
    setMainContentStatus,
    dragLeft,
    isMainContentActive,
    isMounted,
  ]);

  const open = useCallback(() => {
    if (!isMounted) return;
    if (!isMainContentActive) return;
    if (isAnimationRunningRef.current) return;

    setIsDrawerOpen(true);
    setMainContentStatus(true);
    isAnimationRunningRef.current = true;

    place(0, true);

    setIsAnimating(true);
    setTimeout(() => {
      if (!isMounted) return;
      panActive.current = false;
      isAnimationRunningRef.current = false;
      setIsAnimating(false);
    }, 350);
  }, [place, setMainContentStatus, isMainContentActive, isMounted]);

  const toggle = () => {
    if (!isMainContentActive) return;
    if (isAnimationRunningRef.current) return;

    if (isDrawerOpen) {
      close();
    } else {
      open();
    }
  };

  useEffect(() => {
    if (!isMounted) return;
    if (typeof window === "undefined") return;
    setMainContentFunctions(open, close);
  }, [router.asPath, setMainContentFunctions, open, close, isMounted]);

  const pan = usePanGesture({
    onTap: !isDrawerOpen
      ? (event) => {
          if (
            isAnimationRunningRef.current ||
            panActive.current ||
            !isMainContentActive
          )
            return;
          event.preventDefault();
          open();
        }
      : undefined,
    ...(isDrawer && primaryInput === "touch"
      ? {
          onPanStart: () => {
            panPositionXRef.current = 0;
            panActive.current = true;
          },
          onPan: (_event, info) => {
            if (isAnimationRunningRef.current) return;

            if (Math.abs(info.offset.y) > Math.abs(info.offset.x)) {
              return;
            }

            if (!isDrawerOpen) {
              panPositionXRef.current = -dragLeft + info.offset.x;
              if (info.offset.x > 30) {
                open();
              } else {
                place(-dragLeft + info.offset.x, false);
              }
            } else {
              panPositionXRef.current = Math.min(info.offset.x, 0);
              place(Math.min(info.offset.x, 0), false);
            }
          },
          onPanEnd: (_event, info) => {
            setTimeout(() => {
              panActive.current = false;
            }, 100);

            if (isAnimationRunningRef.current) return;

            if (Math.abs(info.offset.y) > Math.abs(panPositionXRef.current)) {
              return;
            }

            // an open drawer that was only pulled to the right (or not at all) stays where it is
            if (isDrawerOpen && panPositionXRef.current >= 0) {
              place(0, true);
              return;
            }

            if (Math.abs(panPositionXRef.current) > dragLeft * 0.25) {
              if (panPositionXRef.current < 0) {
                close();
              } else {
                open();
              }
            } else {
              if (panPositionXRef.current < 0) {
                open();
              } else {
                close();
              }
            }
          },
        }
      : {}),
  });

  let toggleLabel = isDrawerOpen
    ? t("mainContent.slideToLeft", "Hide content")
    : t("mainContent.slideToRight", "Show content");

  return (
    <>
      {isDrawer && !isVerticalContent && (
        <Box
          onClick={() => {
            if (isAnimationRunningRef.current || panActive.current) return;
            close();
          }}
          onTouchStart={() => {
            if (isAnimationRunningRef.current || panActive.current) return;
            close();
          }}
          bg="transparent"
          position="fixed"
          w="34vw"
          top="0"
          h="100%"
          zIndex="2"
          right={isDrawerOpen ? "0px" : undefined}
          cursor="pointer"
          display={
            isTabletWide || isDesktopAndUp || !isDrawerOpen ? "none" : undefined
          }
          css={{
            touchAction: "none",
          }}
        ></Box>
      )}
      {isDrawer && !isVerticalContent && (isTabletWide || isDesktopAndUp) && (
        <Box
          ref={chevronRef}
          transitionProperty="transform"
          transitionDuration="0.3s"
          transitionTimingFunction="quad-in-out"
          style={{
            position: "fixed",
            top: isDesktopAndUp ? 100 : 80,
            left: contentWidth,
            height: 55,
            width: 20,
            zIndex: 2,
            transform: restTransform,
          }}
        >
          <Box
            marginLeft={buttontLeft}
            borderTopRightRadius="lg"
            borderBottomRightRadius="lg"
            border="1px solid"
            borderLeft="none"
            borderColor="cm.accentLight"
            transition="opacity 0.3"
            w="25px"
            minW="25px"
            h="55px"
            overflow="hidden"
            {...(isMenuOpen || isQuickSearchOpen
              ? {
                  opacity: 0,
                  pointerEvents: "none",
                }
              : {
                  opacity: buttonVisible ? 1 : 0,
                })}
            aria-hidden={isMenuOpen || isQuickSearchOpen ? "true" : undefined}
          >
            <Box bg="#fff" w="35px" h="55px" transform="translateX(-5px)">
              <IconButton
                className="svgHover"
                paddingInlineStart="0"
                paddingInlineEnd="0"
                padding="0"
                border="none"
                bg="transparent"
                w="30px"
                minW="30px"
                h="55px"
                overflow="hidden"
                _hover={{
                  bg: "transparent",
                }}
                _active={{
                  bg: "transparent",
                }}
                _focus={{
                  bg: "transparent",
                  shadow: "none",
                }}
                _focusVisible={{
                  bg: "#999",
                  shadow: "none",
                }}
                position="relative"
                aria-label={toggleLabel}
                icon={<SVG type="large_chevron" fill wrapped width={24} height={24}/>}
                p="0"
                color="cm.accentLight"
                onClick={toggle}
                transform={isDrawerOpen ? "rotate(180deg)" : "rotate(0deg)"}
                tabIndex={isMenuOpen || isQuickSearchOpen ? -1 : undefined}
                aria-hidden={
                  isMenuOpen || isQuickSearchOpen ? "true" : undefined
                }
              />
            </Box>
          </Box>
        </Box>
      )}

      <Box
        layerStyle={layerStyle}
        key={`drawer-${router.asPath}`}
        className="motionDragContainer"
        transitionProperty="transform"
        transitionDuration="0.3s"
        transitionTimingFunction="quad-in-out"
        style={{
          position: "absolute",
          top: isVerticalContent
            ? "calc(100vh - var(--locationBarHeight) - 235px)"
            : 0,
          height: isVerticalContent ? "auto" : undefined,
          left: contentLeft,
          width: isVerticalContent ? "100vw" : contentWidth,
          zIndex: 2,
          touchAction:
            isDrawerOpen && primaryInput === "touch" ? "pan-y" : "none",
          cursor: !isDrawerOpen ? "pointer" : undefined,
          transform: restTransform,
        }}
        aria-hidden={isMenuOpen || isQuickSearchOpen ? "true" : undefined}
        ref={motionBoxRef}
        {...pan}
      >
        <Box
          position="relative"
          w="100%"
          h="100%"
          pointerEvents={
            !isDrawerOpen || panActive.current || isAnimationRunningRef.current
              ? "none"
              : undefined
          }
        >
          <Box
            className="content"
            pt={isVerticalContent ? 0 : contentPaddingTop}
            h="100%"
          >
            <Box
              as="main"
              ref={mainContentRef}
              className="mainContent"
              id="content"
              role="main"
              aria-label={t("aria.region.main", "main content")}
              animationName="fade-in"
              animationDuration="0.35s"
              animationTimingFunction="quad-in-out"
              style={{
                  willChange: "opacity, transform",
                  backfaceVisibility: "hidden",
                  transform: "translateZ(0)",
                  minHeight: isMobile
                    ? isVerticalContent
                      ? undefined
                      : "calc(100vh - 60px)"
                    : "calc(100vh - 80px)",
                }}
              >
              {children}
            </Box>
          </Box>
        </Box>
      </Box>
    </>
  );
};
