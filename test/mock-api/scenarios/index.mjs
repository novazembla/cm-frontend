// Scenario registry: name -> loader. Each scenario module default-exports
// { graphql: { <operation key>: value | (variables, ctx) => result }, geojson, sitemaps, suggestionImage }.
export const scenarios = {
  smoke: () => import("./smoke.mjs"),
  // built anew on every load, so the stateful manual handlers (image status) start from the beginning
  world: async () => ({
    default: await (await import("./world.mjs")).buildWorld(),
  }),
};
