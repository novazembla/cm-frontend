// The accessibility terms an event page shows. An event with terms of its own shows those. An event without any shows
// the terms its venues carry for the accessibility taxonomy, each term once. Only terms are inherited, never a venue's
// text, and the filters keep working on the event's own terms. An event with its own place inherits nothing: its
// linked location is the organising institution, not where the event happens.

type Term = {
  id: number | string;
  taxonomyId?: number | string | null;
  [key: string]: unknown;
};

export function eventAccessibilityTerms<T extends Term>(
  ownTerms: T[] | null | undefined,
  venues: { terms?: T[] | null }[] | null | undefined,
  accessibilityTaxonomyId: number | string | null | undefined,
  hasOwnPlace = false
): T[] {
  if (ownTerms && ownTerms.length > 0) return ownTerms;
  if (hasOwnPlace) return [];
  if (
    accessibilityTaxonomyId === null ||
    accessibilityTaxonomyId === undefined ||
    accessibilityTaxonomyId === ""
  )
    return [];

  const seen = new Set<string>();
  const inherited: T[] = [];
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
