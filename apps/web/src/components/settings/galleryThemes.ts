import type { EnvironmentTheme } from "@t3tools/contracts/server";

/** Themes the gallery always lists once one is installed; a theme with a screenshot joins them. */
const GALLERY_THEME_IDS: ReadonlyArray<string> = ["sodium-tether", "pastel-tether", "moonvine"];

export interface GalleryTheme {
  readonly id: string;
  /** Null when no theme file is published under the id. */
  readonly published: EnvironmentTheme | null;
}

export function galleryThemes(
  published: ReadonlyArray<EnvironmentTheme>,
): ReadonlyArray<GalleryTheme> {
  const listed = GALLERY_THEME_IDS.map((id) => ({
    id,
    published: published.find((theme) => theme.id === id) ?? null,
  }));
  const extra = published
    .filter((theme) => theme.preview !== undefined && !GALLERY_THEME_IDS.includes(theme.id))
    .map((theme) => ({ id: theme.id, published: theme }));
  const all = [...listed, ...extra];
  return all.some((theme) => theme.published !== null) ? all : [];
}
