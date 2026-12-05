// The accessibility terms an event page shows. An event with terms of its own shows those. An event without any shows
// the terms its venues carry for the accessibility taxonomy, each term once. Only terms are inherited, never a venue's
// text, and the filters keep working on the event's own terms.

type Term = {
  id: number | string;
  taxonomyId?: number | string | null;
  [key: string]: unknown;
};

export function eventAccessibilityTerms(
  ownTerms: Term[] | null | undefined,
  venues: { terms?: Term[] | null }[] | null | undefined,
  accessibilityTaxonomyId: number | string | null | undefined
): Term[] {
  if (ownTerms && ownTerms.length > 0) return ownTerms;
  if (
    accessibilityTaxonomyId === null ||
    accessibilityTaxonomyId === undefined ||
    accessibilityTaxonomyId === ""
  )
    return [];

  const seen = new Set<string>();
  const inherited: Term[] = [];
  for (const venue of venues ?? []) {
    for (const term of venue?.terms ?? []) {
      if (String(term?.taxonomyId) !== String(accessibilityTaxonomyId))
        continue;
      const key = String(term.id);
      if (seen.has(key)) continue;
      seen.add(key);
      inherited.push(term);
    }
  }
  return inherited;
}
