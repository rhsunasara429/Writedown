"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Client-only media query hook.
 *
 * Returns `false` on the server and during hydration, then follows the live
 * query. `useSyncExternalStore` keeps the server snapshot and the first client
 * render in sync, so branching rendered text on the result never causes a
 * hydration mismatch.
 */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onStoreChange);
      return () => media.removeEventListener("change", onStoreChange);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
