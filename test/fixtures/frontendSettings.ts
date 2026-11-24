/**
 * A minimal `frontendSettings` answer, in the shape of `graphql/settings.ts`.
 * Every real page passes this object from its getStaticProps; the app shell
 * needs it to mount. Values are neutral: no taxonomies, empty texts.
 */
export const frontendSettings = {
  centerOfGravity: null,
  mapJsonUrl: null,
  taxMapping: {},
  suggestionsIntro: null,
  suggestionsIntroEvent: null,
  quickSearchInfo: null,
  suggestionsMetaDesc: null,
  suggestionsTandCInfo: null,
  defaultMetaDesc: null,
  taxonomies: [],
};
