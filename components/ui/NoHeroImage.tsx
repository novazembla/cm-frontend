import { AspectRatio, Box, Flex } from "@chakra-ui/react";

/** What a detail page draws in place of its hero image: a plain coloured block, also while the hero is not ready. */
export const NoHeroImage = ({ color }: { color: string | undefined }) => (
  <Flex justifyContent="flex-end">
    <Box w="40%">
      <AspectRatio w="100%" ratio={4 / 3}>
        <Box bg={color} />
      </AspectRatio>
    </Box>
  </Flex>
);
