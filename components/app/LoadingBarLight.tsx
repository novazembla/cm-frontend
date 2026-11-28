import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/router";
import { LoadingBarStrip } from "./LoadingBarStrip";

export const LoadingBarLight = ({
  color,
  loading,
}: {
  color: string;
  loading?: boolean;
}) => {
  const [barVisible, setBarVisible] = useState(false);
  // Only the first answer of `loading` counts; a ref, as nothing is drawn from it.
  const initialLoadDone = useRef(false);
  const router = useRouter();

  const showBar = useCallback(() => {
    setBarVisible(true);
    if (typeof document !== "undefined") {
      document.body.setAttribute("tabindex", "-1");
    }
  }, []);

  const hideBar = useCallback(() => {
    setBarVisible(false);
    if (typeof document !== "undefined") {
      document.body.removeAttribute("tabindex");
      document.body.classList.remove("tabbed");
      document.body.focus();
    }
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: kept from the ESLint rule, the effect runs once on mount
  useEffect(() => {
    router.beforePopState(() => {
      return true;
    });
    router.events.on("routeChangeStart", showBar);
    router.events.on("routeChangeComplete", hideBar);
    router.events.on("routeChangeError", hideBar);

    return () => {
      router.events.off("routeChangeStart", showBar);
      router.events.off("routeChangeComplete", hideBar);
      router.events.off("routeChangeError", hideBar);
    };

  }, []);

  useEffect(() => {
    if (!initialLoadDone.current) {
      if (loading) {
        // biome-ignore lint/nursery/useReactCompiler: a page that is still loading when the bar mounts shows the bar at once; that is the first answer of the prop
        showBar();
      } else {
        hideBar();
        initialLoadDone.current = true;
      }
    }
  }, [loading, showBar, hideBar]);

  return (
    <LoadingBarStrip color={color} visible={barVisible} />
  );
};
