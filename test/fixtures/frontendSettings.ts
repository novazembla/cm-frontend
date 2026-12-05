import { world } from "./world";

/**
 * The `frontendSettings` answer of the recorded world, in the shape of `graphql/settings.ts`.
 * Every real page passes this object from its getStaticProps; the app shell needs it to mount.
 */
export const frontendSettings = world.settings;
