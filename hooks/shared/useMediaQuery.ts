"use client";

import { useEffect, useState } from "react";

// null khi chưa đo được ở client để nơi dùng không render nhầm nhánh trong lần hydrate đầu.
export function useMediaQuery(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}
