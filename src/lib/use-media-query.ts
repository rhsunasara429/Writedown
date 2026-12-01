"use client";

import { useEffect, useState } from "react";

/**
 * Client-only media query hook. Returns `false` during SSR and the first
 * render, then follows the live query. Use it to opt into heavier effects
 * (parallax, pointer tracking) only where they belong.
 */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);

    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}
