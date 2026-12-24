import { resolveAssetUrl } from "@t3tools/client-runtime/state/assets";
import { executeAtomQuery } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ThemeBackgroundVariant } from "@t3tools/contracts/server";
import type { ThemeMotion } from "@t3tools/contracts/settings";

import { appAtomRegistry, subscribeAtomChanges } from "./rpc/atomRegistry";
import { assetEnvironment } from "./state/assets";
import { localEnvironmentIdAtom } from "./state/primaryEnvironment";
import { themeServerEnvironmentThemesAtom } from "./state/server";
import { environmentSession } from "./state/session";
import { getCustomThemes } from "./themePalette";

const THEME_BACKGROUND_VARIABLE = "--theme-background-image";
const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000];

// The editor's draft preview replaces the root's theme id, so retries track this instead.
let appliedThemeId: string | undefined;
let shownKey: string | null = null;
// Null until the saved level has been read. Set from outside: importing settings here is a cycle.
let motion: ThemeMotion | null = null;
let frozen = false;
let shownFrozen = false;
let freezeFailed = false;
const freezeListeners = new Set<() => void>();

/** Whether the frozen wallpaper could not be drawn, so Settings can say so. */
export const themeFreezeFailed = () => freezeFailed;

export function subscribeThemeFreezeFailed(listener: () => void): () => void {
  freezeListeners.add(listener);
  return () => freezeListeners.delete(listener);
}

function setFreezeFailed(next: boolean): void {
  if (next === freezeFailed) return;
  freezeFailed = next;
  for (const listener of freezeListeners) listener();
}

/** One frame of an image that may be animated, as a still picture. */
async function stillFrame(image: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(image);
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
    return await canvas.convertToBlob({ type: "image/png" });
  } finally {
    bitmap.close();
  }
}
// Whose image is on screen or loading, so another variant of it can replace it in place.
let shownThemeKey: string | null = null;
let loading: AbortController | null = null;
let objectUrl: string | null = null;

function show(nextUrl: string | null): void {
  const root = document.documentElement;
  if (nextUrl === null) root.style.removeProperty(THEME_BACKGROUND_VARIABLE);
  else root.style.setProperty(THEME_BACKGROUND_VARIABLE, `url("${nextUrl}")`);
  if (objectUrl !== null) URL.revokeObjectURL(objectUrl);
  objectUrl = nextUrl;
}

async function loadBackground(
  environmentId: EnvironmentId,
  themeId: string,
  variant: ThemeBackgroundVariant | undefined,
  freeze: boolean,
  signal: AbortSignal,
): Promise<string | null> {
  const minted = await executeAtomQuery(
    appAtomRegistry,
    assetEnvironment.createUrl({
      environmentId,
      input: {
        resource: {
          _tag: "environment-theme-background",
          themeId,
          ...(variant === undefined ? {} : { variant }),
        },
      },
    }),
    { label: "theme background", reportFailure: false, refresh: true, signal },
  );
  const connection = appAtomRegistry.get(
    environmentSession.preparedConnectionValueAtom(environmentId),
  );
  if (minted._tag !== "Success" || connection._tag === "None") return null;
  const url = resolveAssetUrl(connection.value.httpBaseUrl, minted.value.relativeUrl);
  if (url === null) return null;
  // Every signed URL is new, so a disk-cached copy could never be read again.
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) return null;
  const image = await response.blob();
  if (!image.type.startsWith("image/")) return null;
  // The original must never be shown while frozen, so a failed frame is a failed load.
  return URL.createObjectURL(freeze ? await stillFrame(image) : image);
}

/** The published file to show at the current motion level, or nothing yet. */
function chooseBackground(themeId: string) {
  // A saved theme wins its id over a published one, so the published image is not its.
  if (getCustomThemes().some((theme) => theme.id === themeId)) return null;
  const theme = appAtomRegistry
    .get(themeServerEnvironmentThemesAtom)
    ?.find((candidate) => candidate.id === themeId);
  if (!theme) return null;
  // Fetching before the saved level is read could download a file that is then not wanted, or
  // show a moving one to someone who froze it.
  if (motion === null) return null;
  if (motion === "still" && theme.backgroundStill !== undefined) {
    return { variant: "still" as const, revision: theme.backgroundStill };
  }
  if (motion === "lively" && theme.backgroundLively !== undefined) {
    return { variant: "lively" as const, revision: theme.backgroundLively };
  }
  return theme.background === undefined ? null : { variant: undefined, revision: theme.background };
}

/**
 * Sets `--theme-background-image` to the image published beside `themeId`, or clears it.
 * The image is copied into a blob URL once per revision, so the signed URL may expire.
 */
export function applyThemeBackground(themeId: string | undefined): void {
  if (typeof document === "undefined") return;
  appliedThemeId = themeId;
  const environmentId = appAtomRegistry.get(localEnvironmentIdAtom);
  const chosen = themeId === undefined ? null : chooseBackground(themeId);
  const themeKey =
    environmentId === null || chosen === null ? null : JSON.stringify([environmentId, themeId]);
  const freeze = frozen;
  const key =
    themeKey === null
      ? null
      : JSON.stringify([themeKey, chosen?.variant, chosen?.revision, freeze]);
  if (key === shownKey) return;
  shownKey = key;
  loading?.abort();
  loading = null;
  setFreezeFailed(false);
  // The previous image must not show under the next theme, or keep moving once frozen.
  if (themeKey === null || themeKey !== shownThemeKey || (freeze && !shownFrozen)) show(null);
  shownThemeKey = themeKey;
  if (environmentId === null || themeId === undefined || chosen === null) return;
  const controller = new AbortController();
  loading = controller;
  let retries = 0;
  const failed = () => {
    if (controller.signal.aborted) return;
    const delay = RETRY_DELAYS_MS[retries++];
    if (delay !== undefined) {
      // Transient HTTP failures may never produce a browser online event.
      const timer = setTimeout(load, delay);
      controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
      return;
    }
    loading = null;
    // Lets the next repaint or `online` event try again.
    shownKey = null;
    if (freeze) setFreezeFailed(true);
  };
  const load = () => {
    loadBackground(environmentId, themeId, chosen.variant, freeze, controller.signal).then(
      (url) => {
        if (controller.signal.aborted) {
          if (url !== null) URL.revokeObjectURL(url);
          return;
        }
        if (url === null) failed();
        else {
          loading = null;
          shownFrozen = freeze;
          show(url);
        }
      },
      failed,
    );
  };
  load();
}

/**
 * The motion level that picks the file, and whether to show only a still frame of it, swapping
 * the shown image if either differs.
 */
export function setThemeBackgroundMotion(next: ThemeMotion | null, freeze = false): void {
  if (next === motion && freeze === frozen) return;
  motion = next;
  frozen = freeze;
  applyThemeBackground(appliedThemeId);
}

/**
 * A new image revision does not change the palette, so it does not repaint the theme.
 * Coming back online retries a download that failed; a shown image is left alone.
 */
export function startThemeBackground(): () => void {
  const reapply = () => applyThemeBackground(appliedThemeId);
  const unsubscribe = subscribeAtomChanges(themeServerEnvironmentThemesAtom, reapply);
  window.addEventListener("online", reapply);
  return () => {
    unsubscribe();
    window.removeEventListener("online", reapply);
    loading?.abort();
    loading = null;
    shownKey = null;
    shownThemeKey = null;
    setFreezeFailed(false);
    show(null);
  };
}
