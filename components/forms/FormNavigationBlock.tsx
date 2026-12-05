import { useRouter } from "next/router";
import { useEffect } from "react";
import { useTranslation } from "next-i18next/pages";

export const FormNavigationBlock = ({
  shouldBlock,
}: {
  shouldBlock: boolean;
}) => {
  const { t } = useTranslation();
  const message = t(
    "form.unsavedchanges",
    "It looks like you've unsaved changes. Leave without saving?"
  );
  const router = useRouter();

  useEffect(() => {
    const handleWindowClose = (e: BeforeUnloadEvent) => {
      if (!shouldBlock) return;
      e.preventDefault();
      e.returnValue = message;
      return message;
    };
    const handleBrowseAway = () => {
      if (!shouldBlock) return;
      if (window.confirm(message)) return;
      router.events.emit("routeChangeError");
      // Next.js cancels a route change by a throw; the value is only a label.
      // biome-ignore lint/style/useThrowOnlyError: a thrown string is what stops the router, and the form tests expect it
      throw "routeChange aborted.";
    };
    window.addEventListener("beforeunload", handleWindowClose);
    router.events.on("routeChangeStart", handleBrowseAway);
    return () => {
      window.removeEventListener("beforeunload", handleWindowClose);
      router.events.off("routeChangeStart", handleBrowseAway);
    };
  }, [shouldBlock, router.events, message]);

  return null;
};
