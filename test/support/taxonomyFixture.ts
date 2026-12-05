import type { Taxonomy, Translated } from "~/types/api";

/** A taxonomy for a settings fixture: each term is given by its id and name, the rest is what the API sends for a plain term. */
export const taxonomy = (
  id: number,
  name: Translated,
  slug: string,
  terms: { id: number; name: Translated }[]
): Taxonomy => ({
  id,
  name,
  slug: { de: slug, en: slug },
  terms: terms.map((term) => ({
    id: term.id,
    name: term.name,
    slug: { de: `t${term.id}`, en: `t${term.id}` },
    hasReducedVisibility: false,
    iconKey: null,
    color: null,
    colorDark: null,
    taxonomyId: id,
    _count: { locations: 0, events: 0 },
  })),
});
