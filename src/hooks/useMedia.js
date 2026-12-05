import { useEffect, useState } from "react";

/** true while the media query matches (re-renders on resize) */
export function useMedia(query) {
  const [match, setMatch] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return match;
}

/** phones (< 640px) */
export const useIsMobile = () => useMedia("(max-width: 639px)");
/** phones + tablets (< 768px) */
export const useIsSmall = () => useMedia("(max-width: 767px)");
