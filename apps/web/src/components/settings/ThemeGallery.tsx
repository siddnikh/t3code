import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { useGT } from "gt-react";
import { CheckIcon } from "lucide-react";
import { useState } from "react";

import { useAssetUrlRefresh, useAssetUrlState } from "../../assets/assetUrls";
import { useTheme } from "../../hooks/useTheme";
import { cn } from "../../lib/utils";
import { localEnvironmentIdAtom } from "../../state/primaryEnvironment";
import { themeServerEnvironmentThemesAtom } from "../../state/server";
import { getThemeDefinition, resolveThemeHalf, singleAppearanceOf } from "../../themePalette";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { Spinner } from "../ui/spinner";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { SettingsSection } from "./settingsLayout";
import { galleryThemes, type GalleryTheme } from "./galleryThemes";

/** Mount with a key of the file's revision, so a replaced screenshot starts over. */
function PreviewImage({
  environmentId,
  themeId,
  revision,
}: {
  environmentId: EnvironmentId;
  themeId: string;
  revision: string;
}) {
  const gt = useGT();
  const resource = { _tag: "environment-theme-preview", themeId } as const;
  const minted = useAssetUrlState(environmentId, resource, revision);
  const mintAgain = useAssetUrlRefresh(environmentId, resource);
  const [retriedUrl, setRetriedUrl] = useState<string | null>(null);
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const url = retriedUrl ?? (minted._tag === "Success" ? minted.url : null);
  const failed = url === null ? minted._tag === "Failure" : url === brokenUrl;

  if (failed) {
    return (
      <div className="flex size-full flex-col items-center justify-center gap-2 p-3 text-center text-xs text-muted-foreground">
        {gt`Couldn’t load the screenshot.`}
        <Button
          disabled={retrying}
          size="xs"
          variant="outline"
          onClick={(event) => {
            event.stopPropagation();
            setRetrying(true);
            mintAgain()
              .then(
                (next) => {
                  setRetriedUrl(next);
                  setBrokenUrl(null);
                },
                () => {},
              )
              .finally(() => setRetrying(false));
          }}
        >
          {retrying ? <Spinner /> : null}
          {gt`Retry`}
        </Button>
      </div>
    );
  }
  return (
    <>
      {url !== null && url === loadedUrl ? null : <Skeleton className="absolute inset-0" />}
      {url === null ? null : (
        <img
          alt=""
          className={cn("size-full object-cover object-top", url !== loadedUrl && "opacity-0")}
          src={url}
          onError={() => setBrokenUrl(url)}
          onLoad={() => setLoadedUrl(url)}
        />
      )}
    </>
  );
}

function ThemeGalleryCard({
  environmentId,
  theme,
  selected,
  onSelect,
}: {
  environmentId: EnvironmentId;
  theme: GalleryTheme;
  selected: boolean;
  onSelect: () => void;
}) {
  const gt = useGT();
  const { id, published } = theme;
  const name = published?.name ?? id;
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border/70 bg-card/60 transition-colors",
        published ? "hover:bg-accent/10 has-[>button:active]:opacity-80" : "border-dashed",
        selected && "bg-accent/30 ring-2 ring-ring ring-inset",
      )}
      data-theme-gallery-card={id}
    >
      <div
        className="relative m-1.5 aspect-16/10 overflow-hidden rounded-lg bg-muted/40"
        onClick={published ? onSelect : undefined}
      >
        {published?.preview ? (
          <PreviewImage
            environmentId={environmentId}
            key={published.preview}
            revision={published.preview}
            themeId={id}
          />
        ) : (
          <div className="flex size-full items-center justify-center p-3 text-center text-xs text-muted-foreground">
            {published
              ? gt`No screenshot yet. Add ${{ file: `${id}.preview.png` }} to the themes folder.`
              : gt`Not installed. Add ${{ file: `${id}.json` }} to the themes folder.`}
          </div>
        )}
      </div>
      <button
        aria-pressed={selected}
        className="flex w-full items-center justify-between gap-2 px-3 pt-1 pb-3 text-left text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset enabled:cursor-pointer disabled:text-muted-foreground"
        disabled={!published}
        type="button"
        onClick={onSelect}
      >
        <span className="truncate" dir="auto">
          {name}
        </span>
        {selected ? (
          <span className="flex shrink-0 items-center gap-1 text-xs">
            <CheckIcon aria-hidden className="size-3.5" />
            {gt`Selected`}
          </span>
        ) : null}
      </button>
    </div>
  );
}

export function ThemeGallery() {
  const gt = useGT();
  const environmentId = useAtomValue(localEnvironmentIdAtom);
  const published = useAtomValue(themeServerEnvironmentThemesAtom);
  const { theme, themeHalves, resolvedTheme, appearanceMode, setTheme, setAppearanceMode } =
    useTheme();
  const themes = galleryThemes(published ?? []);
  if (environmentId === null || themes.length === 0) return null;
  const painted = resolveThemeHalf(theme, themeHalves, resolvedTheme);

  // A one-appearance theme paints that appearance anyway, so a fixed light or dark choice follows it.
  const select = (id: string) => {
    if (!setTheme(id)) return false;
    const definition = getThemeDefinition(id);
    const only = definition ? singleAppearanceOf(definition) : null;
    return only === null || appearanceMode === "system" || setAppearanceMode(only);
  };

  return (
    <SettingsSection id="theme-gallery" title={gt`Theme gallery`} variant="plain">
      <div
        className="grid w-full gap-3"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))" }}
      >
        {themes.map((entry) => (
          <ThemeGalleryCard
            environmentId={environmentId}
            key={entry.id}
            selected={painted === entry.id}
            theme={entry}
            onSelect={() => {
              if (!select(entry.id)) {
                toastManager.add(
                  stackedThreadToast({
                    type: "error",
                    title: gt`Couldn’t save theme selection`,
                    description: gt`Try again.`,
                  }),
                );
              }
            }}
          />
        ))}
      </div>
    </SettingsSection>
  );
}
