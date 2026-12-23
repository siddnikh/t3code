import type { ThemeMotion } from "@t3tools/contracts/settings";

import {
  getClientSettings,
  getClientSettingsHydrationStatusSnapshot,
  subscribeClientSettings,
  subscribeClientSettingsHydration,
} from "./hooks/useSettings";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * The motion level in effect: the saved one, unless the system asks for reduced motion.
 * Null while the saved one is still being read.
 */
export function getThemeMotion(): ThemeMotion | null {
  if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return "still";
  return getClientSettingsHydrationStatusSnapshot() === "pending"
    ? null
    : getClientSettings().themeMotion;
}

export function subscribeThemeMotion(listener: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", listener);
  const unsubscribe = subscribeClientSettings(listener);
  const unsubscribeHydration = subscribeClientSettingsHydration(listener);
  return () => {
    query.removeEventListener("change", listener);
    unsubscribe();
    unsubscribeHydration();
  };
}
