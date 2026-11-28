import { useState, useEffect, useCallback, useRef } from "react";
import Cookies from "js-cookie";

import { useRouter } from "next/router";
import { useConfigContext } from "~/provider";
import { Box, chakra, Flex } from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { useAppTranslations } from "~/hooks/useAppTranslations";


const COOKIE_NAME = "cm-allow-tracking";

export const UserTracking = () => {
  const config = useConfigContext();
  const { t } = useAppTranslations();
  const [trackUser, setTrackUser] = useState(false);
  // The script is added once; nothing is drawn from it, so it is a ref.
  const scriptAdded = useRef(false);
  const [showPopup, setShowPopup] = useState(false);
  const [fadingOut, setFadeingOut] = useState(false);
  const router = useRouter();

  const trackUserRef = useRef(false);

  const trackView = useCallback((url: any) => {
    if ((window as any)?.umami && trackUserRef.current) {
      (window as any).umami.trackView(url);
    } else {
      const trackUser = Cookies.get(COOKIE_NAME);

      if (trackUser !== "yes" && trackUser !== "no") {
        setShowPopup(true);
      }
    }
  }, []);

  const fadeOut = () => {
    setFadeingOut(true);
    setTimeout(() => {
      setShowPopup(false);
    }, 750);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: kept from the ESLint rule, the effect runs once on mount
  useEffect(() => {
    const tEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowPopup(false);
      }
    };

    if (typeof document !== "undefined") {
      document.body.addEventListener("keyup", tEscape);
    }

    router.events.on("routeChangeComplete", trackView);
    return () => {
      router.events.off("routeChangeComplete", trackView);
      if (typeof document !== "undefined") {
        document.body.removeEventListener("keyup", tEscape);
      }
    };

  }, []);

  // The cookie exists only in the browser: reading it while rendering would make the server's page differ from the
  // browser's first render, so the choice is read once after mounting.
  useEffect(() => {
    const trackUser = Cookies.get(COOKIE_NAME);

    if (trackUser === "yes") {
      // biome-ignore lint/nursery/useReactCompiler: state from the cookie after mount, to keep the first render equal to the server's
      setTrackUser(true);
      trackUserRef.current = true;
    } else if (trackUser !== "no") {
      setShowPopup(true);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (trackUser && !scriptAdded.current) {
      if (config.umamiId && config.umamiUrl) {
        const script = document.createElement("script");
        script.src = config.umamiUrl;
        script.async = true;
        script.setAttribute("data-website-id", config.umamiId);
        script.setAttribute("data-auto-track", "false");

        script.onload = () => {
          trackView(
            `${
              router.defaultLocale !== router.locale ? `/${router.locale}` : ""
            }${router.asPath}`
          );
        };

        document.head.appendChild(script);
      }

      scriptAdded.current = true;
    }
  }, [
    trackUser,
    config.umamiUrl,
    config.umamiId,
    router.defaultLocale,
    router.locale,
    router.asPath,
    trackView,
  ]);

  return (
    <>
      {showPopup && (
          <chakra.aside
            layerStyle="blurredWhite"
            role="region"
            aria-labelledby="cpopup_label"
            aria-describedby="cpopup_desc"
            position="fixed"
            top={{
              base: "70px",
              md: "auto",
            }}
            bottom={{
              md: "0px",
            }}
            left={{
              base: "10px",
              md: "0px",
            }}
            w={{
              base: "calc(100% - 20px)",
              md: "100%",
            }}
            h={{
              base: "calc(100% - 160px)",
              md: "auto",
            }}
            zIndex="1000"
            transition="opacity 0.5s"
            opacity={fadingOut ? 0 : 1}
            maxH="100%"
            overflowY="auto"
            css={{
              // A phone held sideways has no room for the tall box: it takes the wide layout, as from md up.
              "@media (max-height: 500px) and (orientation: landscape)": {
                top: "auto",
                bottom: "0px",
                left: "0px",
                width: "100%",
                height: "auto",
              },
            }}
          >
            <Flex
              p={{
                base: "20px",
                md: "30px",
                "2xl": "45px"
              }}
              flexDirection={{
                base: "column",
                md: "row",
              }}
              justifyContent={{
                base: "flex-end",
                md: "space-between",
              }}
              alignItems={{
                md: "center",
              }}
              h="100%"
              maxW="1000px"
              mx="auto"
              css={{
                "@media (max-height: 500px) and (orientation: landscape)": {
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  height: "auto",
                  padding: "15px 30px",
                },
              }}
            >
              <Box
                pb={{
                  base: "2em",
                  md: "0",
                }}
                pr={{
                  base: "0",
                  md: "30px",
                  "2xl": "45px"
                }}
              >
                <chakra.h2 textStyle="larger" id="cpopup_label">
                  {t("trackingPopup.title", "Usage statistics")}
                </chakra.h2>
                <Box id="cpopup_desc">
                  <p>
                    {t(
                      "trackingPopup.desc",
                      "To be able to improve our services we'd like to anonymously record the individual pages you're visiting."
                    )}
                  </p>
                </Box>
              </Box>
              <Box
                my={{
                  base: "2em",
                  md: "1em",
                }}
              >
                <Flex flexDirection="column">
                  <Button
                    onClick={() => {
                      Cookies.set(COOKIE_NAME, "no", { expires: 365 });
                      setTrackUser(false);
                      trackUserRef.current = false;
                      fadeOut();
                    }}
                    variant="ghost"
                    minW="160px"
                    mx="auto"
                    mb="1em"
                  >
                    {t("trackingPopup.buttonNo", "No, thanks")}
                  </Button>
                  <Button
                    onClick={() => {
                      Cookies.set(COOKIE_NAME, "yes", { expires: 365 });
                      setTrackUser(true);
                      trackUserRef.current = true;
                      fadeOut();
                    }}
                    variant="ghost"
                    minW="160px"
                    mx="auto"
                  >
                    {t("trackingPopup.buttonYes", "Okay")}
                  </Button>
                </Flex>
              </Box>
            </Flex>
          </chakra.aside>
      )}
    </>
  );
};
