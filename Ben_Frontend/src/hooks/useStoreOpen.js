import { useEffect, useState } from "react";

// The store is only shown on the site while "Accept preorders" is ticked in the
// admin (store_settings.checkout_open). One request per page load, shared by
// every caller; a failed lookup counts as closed and is retried next time.
let pending = null;

function loadStoreOpen() {
  if (!pending) {
    // Imported lazily so the navbar doesn't pull the Supabase client into the main bundle.
    pending = import("../lib/supabase")
      .then(({ getSupabase }) => getSupabase()
      .from("store_settings")
      .select("checkout_open")
      .eq("id", true)
      .single())
      .then(({ data, error }) => {
        if (error) throw error;
        return Boolean(data?.checkout_open);
      })
      .catch(() => {
        pending = null;
        return false;
      });
  }
  return pending;
}

// null while loading, then true/false.
export default function useStoreOpen() {
  const [open, setOpen] = useState(null);
  useEffect(() => {
    let active = true;
    loadStoreOpen().then((value) => active && setOpen(value));
    return () => {
      active = false;
    };
  }, []);
  return open;
}
