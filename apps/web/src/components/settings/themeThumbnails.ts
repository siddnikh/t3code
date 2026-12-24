import { resolveAssetUrl } from "@t3tools/client-runtime/state/assets";
import { executeAtomQuery } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { useSyncExternalStore } from "react";

import { takeTurns } from "../../lib/takeTurns";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { assetEnvironment } from "../../state/assets";
import { environmentSession } from "../../state/session";

// Twice the widest card, so screenshots stay sharp without decoding them at full size.
const THUMBNAIL_WIDTH = 640;

export interface ThemeThumbnail {
  readonly revision: string;
  /** `null` while the screenshot downloads, or after it failed. */
  readonly url: string | null;
  readonly failed: boolean;
}

// Each download decodes a full-size screenshot, so a screen of cards takes turns.
const inTurn = takeTurns(2);
const DOWNLOAD_TIMEOUT_MS = 30_000;

// One entry per theme, kept while the app runs so reopening Settings downloads nothing.
const thumbnails = new Map<string, ThemeThumbnail>();
const listeners = new Set<() => void>();

function store(key: string, next: ThemeThumbnail): void {
  const previous = thumbnails.get(key)?.url;
  if (previous && previous !== next.url) URL.revokeObjectURL(previous);
  thumbnails.set(key, next);
  for (const listener of listeners) listener();
}

async function downscale(image: Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(image, {
      resizeWidth: THUMBNAIL_WIDTH,
      resizeQuality: "high",
    });
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
    bitmap.close();
    const small = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp"));
    return small ?? image;
  } catch {
    return image;
  }
}

async function download(environmentId: EnvironmentId, themeId: string): Promise<string | null> {
  // A stalled request must give up its turn.
  const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
  const minted = await executeAtomQuery(
    appAtomRegistry,
    assetEnvironment.createUrl({
      environmentId,
      input: { resource: { _tag: "environment-theme-preview", themeId } },
    }),
    { label: "theme preview", reportFailure: false, refresh: true, signal },
  );
  const connection = appAtomRegistry.get(
    environmentSession.preparedConnectionValueAtom(environmentId),
  );
  if (minted._tag !== "Success" || connection._tag === "None") return null;
  const url = resolveAssetUrl(connection.value.httpBaseUrl, minted.value.relativeUrl);
  if (url === null) return null;
  // Every signed URL is new, so a disk-cached copy could never be read again.
  const response = await fetch(url, { cache: "no-store", signal });
  if (!response.ok) return null;
  const image = await response.blob();
  return image.type.startsWith("image/") ? URL.createObjectURL(await downscale(image)) : null;
}

const thumbnailKey = (environmentId: EnvironmentId, themeId: string) =>
  JSON.stringify([environmentId, themeId]);

/** Downloads a screenshot unless this revision is already loaded, loading, or failed. */
export function requestThemeThumbnail(
  environmentId: EnvironmentId,
  themeId: string,
  revision: string,
  { retry = false } = {},
): void {
  const key = thumbnailKey(environmentId, themeId);
  const current = thumbnails.get(key);
  if (current?.revision === revision && !(retry && current.failed)) return;
  const pending: ThemeThumbnail = { revision, url: null, failed: false };
  store(key, pending);
  const settle = (url: string | null) => {
    if (thumbnails.get(key) === pending) store(key, { revision, url, failed: url === null });
    else if (url !== null) URL.revokeObjectURL(url);
  };
  inTurn(async () =>
    // A newer revision asked for while this one waited replaces it.
    thumbnails.get(key) === pending ? download(environmentId, themeId) : null,
  ).then(settle, () => settle(null));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useThemeThumbnail(
  environmentId: EnvironmentId,
  themeId: string,
): ThemeThumbnail | undefined {
  return useSyncExternalStore(subscribe, () =>
    thumbnails.get(thumbnailKey(environmentId, themeId)),
  );
}
