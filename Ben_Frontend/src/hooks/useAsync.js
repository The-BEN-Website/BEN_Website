import { useCallback, useEffect, useState } from "react";
import { readCache, writeCache } from "../lib/dataCache";

// Runs an async loader on mount (and again whenever `deps` change) and tracks
// its result. Returns `reload` for a "Try again" button; a failed load is also
// retried automatically when the browser comes back online. Results from a load
// that finishes after unmount, or after a newer load has started, are ignored.
//
// Pass `{ cacheKey }` (include the loader's inputs in it) to show the last
// result instantly on revisits while it refreshes in the background.
function useAsync(loader, deps = [], { cacheKey = null } = {}) {
  const [state, setState] = useState(() => initialState(cacheKey));
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    const cached = readCache(cacheKey);
    // With a cached result, keep showing it while refreshing; otherwise show loading.
    setState(cached ? { status: "success", data: cached.data, error: null } : initialState(null));

    loader()
      .then((data) => {
        writeCache(cacheKey, { data });
        if (active) setState({ status: "success", data, error: null });
      })
      .catch((error) => {
        // A failed background refresh keeps the cached result on screen.
        if (active && !cached) setState({ status: "error", data: null, error });
      });

    return () => {
      active = false;
    };
    // Callers list the loader's inputs in `deps`; the loader itself may be an inline closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, cacheKey, attempt]);

  useEffect(() => {
    if (state.status !== "error") return undefined;
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, [state.status, reload]);

  return { ...state, reload };
}

function initialState(cacheKey) {
  const cached = readCache(cacheKey);
  return cached
    ? { status: "success", data: cached.data, error: null }
    : { status: "loading", data: null, error: null };
}

export default useAsync;
