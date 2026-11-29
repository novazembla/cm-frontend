export type Batch = { pageIndex: number; pageSize: number };

/**
 * The requests that load the first `count` items again, in whole pages of `pageSize`. Each request holds at most `max`
 * items and starts at a multiple of its own size, because the API counts `pageIndex` in pages of the size it is given.
 */
export function planBatches(
  count: number,
  pageSize: number,
  max = 300
): Batch[] {
  if (!(count > 0) || !(pageSize > 0)) return [];
  const pages = Math.ceil(count / pageSize);
  const mostPages = Math.max(1, Math.floor(max / pageSize));
  const batches: Batch[] = [];
  let first = 0;
  while (first < pages) {
    let span = Math.min(mostPages, pages - first);
    // a batch of `span` pages can only start at a multiple of `span`; one page always fits
    while (first % span !== 0) span--;
    batches.push({ pageIndex: first / span, pageSize: span * pageSize });
    first += span;
  }
  return batches;
}
