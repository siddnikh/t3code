import type { ThemeMotion } from "@t3tools/contracts/settings";

import { getClientSettings, subscribeClientSettings } from "./hooks/useSettings";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** The motion level in effect: the saved one, unless the system asks for reduced motion. */
export function getThemeMotion(): ThemeMotion {
  return window.matchMedia?.(REDUCED_MOTION_QUERY).matches
    ? "still"
    : getClientSettings().themeMotion;
}

export function subscribeThemeMotion(listener: () => void): () => void {
  const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
  query?.addEventListener("change", listener);
  const unsubscribe = subscribeClientSettings(listener);
  return () => {
    query?.removeEventListener("change", listener);
    unsubscribe();
  };
}
