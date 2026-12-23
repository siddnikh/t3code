import { useGT } from "gt-react";

import { useTheme } from "../../hooks/useTheme";
import { getThemeDefinition, singleAppearanceOf } from "../../themePalette";
import { stackedThreadToast, toastManager } from "../ui/toast";

/** Only themes with a screenshot, so an install never shows cards it cannot fill. */
export function galleryThemes<T extends { readonly preview?: string | undefined }>(
  published: ReadonlyArray<T>,
) {
  return published.filter(
    (theme): theme is T & { readonly preview: string } => theme.preview !== undefined,
  );
}

/** Saves a gallery theme, saying so when the save fails. */
export function useSelectGalleryTheme() {
  const gt = useGT();
  const { appearanceMode, setTheme, setAppearanceMode } = useTheme();
  return (id: string): boolean => {
    // A one-appearance theme paints that appearance anyway, so a fixed light or dark choice follows it.
    const definition = getThemeDefinition(id);
    const only = definition ? singleAppearanceOf(definition) : null;
    const saved =
      setTheme(id) && (only === null || appearanceMode === "system" || setAppearanceMode(only));
    if (!saved) {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: gt`Couldn’t save theme selection`,
          description: gt`Try again.`,
        }),
      );
    }
    return saved;
  };
}
