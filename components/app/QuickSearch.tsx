import { useBreakpointValue, Box, Drawer } from "@chakra-ui/react";
import dynamic from "next/dynamic";

import { useQuickSearchContext } from "~/provider";
import { useAppTranslations } from "~/hooks/useAppTranslations";

const QuickSearchForm = dynamic(() =>
  import("./QuickSearchForm").then((m) => m.QuickSearchForm)
);

// the opener of the current layout (toolbar button, map button): the focus goes back to it when the search closes
const searchOpener = () =>
  document.querySelector<HTMLElement>(
    'button[aria-controls="search"][aria-expanded="false"]'
  );

export const QuickSearch = () => {
  const { isQuickSearchOpen, onQuickSearchClose } = useQuickSearchContext();
  const { t } = useAppTranslations();

  const contentLeft = useBreakpointValue<number | string>({
    base: 0,
    xl: "50px",
    "2xl": "calc(8vw - 55px)",
  });

  const contentWidth = useBreakpointValue({
    base: "100vw",
    md: "calc(80vw)",
    lg: "66.66vw",
    xl: "675px",
    "2xl": "695px",
  });

  return (
    <Box id="search">
      <Drawer.Root
        open={isQuickSearchOpen}
        onOpenChange={(e) => {
          if (!e.open) onQuickSearchClose();
        }}
        modal={false}
        trapFocus
        preventScroll
        closeOnInteractOutside={false}
        finalFocusEl={searchOpener}
        ids={{ content: "search-panel" }}
        aria-label={t("quicksearch.title", "Search")}
      >
        <Drawer.Content
          style={{
            position: "fixed",
            top: 0,
            height: "calc(var(--vh) * 100)",
            width: contentWidth,
            left: contentLeft,
            zIndex: 1100,
          }}
        >
          <QuickSearchForm />
        </Drawer.Content>
      </Drawer.Root>
    </Box>
  );
};
