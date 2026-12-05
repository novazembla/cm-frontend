import type React from "react";
import { SimpleGrid, useBreakpointValue } from "@chakra-ui/react";

export const TwoColFieldRow = ({
  children,
  type,
}: {
  children: React.ReactNode;
  type?: "multilang" | undefined;
}): React.JSX.Element | null => {
  const spacing = useBreakpointValue({ base: 2, md: 6 });

  let props = {
    columns: { base: 1, md: 2 },
    gap: 2,
    mt: 4,
  };

  if (type && type === "multilang") {
    props = {
      columns: { base: 1, md: 2 },
      gap: spacing ?? 2,
      mt: 8,
    };
  }

  return (
    <SimpleGrid
      {...props}
      _first={{ mt: 0 }}
      css={{
        "& > div:nth-of-type(2n)": {
          mt: "0",
        },
      }}
      w="100%"
    >
      {children}
    </SimpleGrid>
  );
};
