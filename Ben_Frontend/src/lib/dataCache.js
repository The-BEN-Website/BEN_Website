// In-memory cache of loaded page data, kept for the lifetime of the tab.
// Pages that opt in (by passing a `cacheKey` to useAsync / usePaginatedList)
// render the last result instantly when revisited, then refresh it quietly in
// the background (stale-while-revalidate). A full page reload starts fresh.
const store = new Map();
const MAX_ENTRIES = 100;

export function readCache(key) {
  return key ? store.get(key) : undefined;
}

export function writeCache(key, value) {
  if (!key) return;
  store.delete(key); // re-insert so the newest entries survive trimming
  store.set(key, value);
  if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value);
}
