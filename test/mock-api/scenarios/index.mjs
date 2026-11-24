// Scenario registry: name -> loader. Each scenario module default-exports
// { graphql: { <operation key>: value | (variables, ctx) => result }, geojson, sitemaps, suggestionImage }.
export const scenarios = {
  smoke: () => import("./smoke.mjs"),
};
