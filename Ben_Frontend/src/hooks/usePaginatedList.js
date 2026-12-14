import { useCallback, useEffect, useRef, useState } from "react";
import { readCache, writeCache } from "../lib/dataCache";

// Cursor-paginated list with error recovery.
// `fetchPage(cursor)` returns one page of items (cursor is undefined for the first
// page); `getCursor(lastItem)` gives the cursor for the next page. The list
// resets whenever `fetchPage` changes (memoise it with useCallback on its inputs).
//
// status: "loading" | "loading-more" | "success" | "error"
// A failure while loading more keeps the items already shown; `retry` repeats
// whichever load failed, and failed loads are retried automatically when the
// browser comes back online.
//
// Pass `{ cacheKey }` to restore the already-loaded items (every page) instantly
// on revisits. The first page is then re-checked in the background, and the list
// only resets if it changed. Items need an `id`.
function usePaginatedList(fetchPage, getCursor, pageSize, { cacheKey = null } = {}) {
  const initial = readCache(cacheKey);
  const [items, setItems] = useState(() => initial?.items ?? []);
  const [status, setStatus] = useState(initial ? "success" : "loading");
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(initial?.hasMore ?? false);
  const requestId = useRef(0);
  // Which cacheKey the current `items` belong to, so a list is never saved under the wrong key.
  const currentKey = useRef(cacheKey);
  currentKey.current = cacheKey;
  const itemsKey = useRef(initial ? cacheKey : null);

  const load = useCallback(
    async (cursor) => {
      const id = ++requestId.current;
      setStatus(cursor ? "loading-more" : "loading");
      setError(null);
      try {
        const page = await fetchPage(cursor);
        if (id !== requestId.current) return;
        setItems((current) => (cursor ? [...current, ...page] : page));
        setHasMore(page.length === pageSize);
        setStatus("success");
        if (!cursor) itemsKey.current = currentKey.current;
      } catch (loadError) {
        if (id !== requestId.current) return;
        setError(loadError);
        setStatus("error");
      }
    },
    [fetchPage, pageSize],
  );

  useEffect(() => {
    const cached = readCache(cacheKey);
    itemsKey.current = cached ? cacheKey : null;
    if (!cached) {
      setItems([]);
      load();
      return;
    }

    setItems(cached.items);
    setHasMore(cached.hasMore);
    setStatus("success");
    setError(null);

    // Background check: keep the restored list unless the first page changed.
    const id = ++requestId.current;
    fetchPage(undefined)
      .then((page) => {
        if (id !== requestId.current) return;
        const unchanged =
          page.length <= cached.items.length &&
          page.every((item, i) => item.id === cached.items[i].id);
        if (unchanged) return;
        setItems(page);
        setHasMore(page.length === pageSize);
      })
      .catch(() => {}); // keep showing the cached list
    // `cacheKey` changes together with `fetchPage`, which `load` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => {
    if (cacheKey && status === "success" && itemsKey.current === cacheKey) {
      writeCache(cacheKey, { items, hasMore });
    }
  }, [cacheKey, status, items, hasMore]);

  const loadMore = useCallback(() => {
    if (items.length) load(getCursor(items[items.length - 1]));
  }, [items, load, getCursor]);

  const retry = useCallback(() => (items.length ? loadMore() : load()), [items.length, loadMore, load]);

  useEffect(() => {
    if (status !== "error") return undefined;
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [status, retry]);

  return { items, status, error, hasMore, loadMore, retry };
}

export default usePaginatedList;
