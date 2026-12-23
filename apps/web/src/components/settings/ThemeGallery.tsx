import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { EnvironmentTheme } from "@t3tools/contracts/server";
import { useGT } from "gt-react";
import { CheckIcon } from "lucide-react";
import { useState } from "react";

import { previewTheme, useTheme } from "../../hooks/useTheme";
import { cn } from "../../lib/utils";
import { localEnvironmentIdAtom } from "../../state/primaryEnvironment";
import { themeServerEnvironmentThemesAtom } from "../../state/server";
import { resolveThemeHalf } from "../../themePalette";
import { useNavigateToMainApp } from "../sidebar/mainAppLocation";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { galleryThemes, useSelectGalleryTheme } from "./galleryThemes";
import { SettingsSection } from "./settingsLayout";
import { requestThemeThumbnail, useThemeThumbnail } from "./themeThumbnails";

/** Downloads its screenshot only once it is near the visible part of the gallery. */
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
  const thumbnail = useThemeThumbnail(environmentId, themeId);
  const loadWhenNear = (node: HTMLDivElement) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        requestThemeThumbnail(environmentId, themeId, revision);
      },
      { root: node.closest("[data-theme-gallery-scroll]"), rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  };

  return (
    <div className="size-full" ref={loadWhenNear}>
      {thumbnail?.failed ? (
        <div className="flex size-full flex-col items-center justify-center gap-2 p-3 text-center text-xs text-muted-foreground">
          {gt`Couldn’t load the screenshot.`}
          <Button
            size="xs"
            variant="outline"
            onClick={(event) => {
              event.stopPropagation();
              requestThemeThumbnail(environmentId, themeId, revision, { retry: true });
            }}
          >
            {gt`Retry`}
          </Button>
        </div>
      ) : thumbnail?.url ? (
        <img
          alt=""
          className="size-full object-cover object-top"
          decoding="async"
          src={thumbnail.url}
        />
      ) : (
        <Skeleton className="size-full" />
      )}
    </div>
  );
}

// A card picked at the edge of the scrolling gallery would otherwise hide its actions.
function scrollIntoView(node: HTMLDivElement | null) {
  node?.scrollIntoView({ block: "nearest" });
}

function ThemeGalleryCard({
  environmentId,
  theme,
  selected,
  picked,
  onPick,
  onPreview,
  onUse,
}: {
  environmentId: EnvironmentId;
  theme: EnvironmentTheme & { readonly preview: string };
  selected: boolean;
  /** Clicked but not saved: offers Preview and Use. */
  picked: boolean;
  onPick: () => void;
  onPreview: () => void;
  onUse: () => void;
}) {
  const gt = useGT();
  const { id, name, preview } = theme;
  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-border/70 bg-card/60 transition-colors hover:bg-accent/10",
        picked && "bg-accent/20 ring-2 ring-ring/50 ring-inset",
        selected && "bg-accent/30 ring-2 ring-ring ring-inset",
      )}
      data-theme-gallery-card={id}
    >
      <div
        className="m-1.5 aspect-16/10 cursor-pointer overflow-hidden rounded-lg bg-muted/40 active:opacity-80"
        onClick={onPick}
      >
        <PreviewImage environmentId={environmentId} revision={preview} themeId={id} />
      </div>
      <button
        aria-pressed={selected || picked}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 pt-1 pb-3 text-left text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:opacity-80"
        type="button"
        onClick={onPick}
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
      {picked ? (
        <div className="flex flex-wrap gap-2 px-3 pb-3" ref={scrollIntoView}>
          <Button size="xs" onClick={onPreview}>
            {gt`Preview`}
          </Button>
          <Button size="xs" variant="outline" onClick={onUse}>
            {gt`Use`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function ThemeGallery() {
  const gt = useGT();
  const environmentId = useAtomValue(localEnvironmentIdAtom);
  const published = useAtomValue(themeServerEnvironmentThemesAtom);
  const { theme, themeHalves, resolvedTheme } = useTheme();
  const select = useSelectGalleryTheme();
  const navigateToMainApp = useNavigateToMainApp();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const themes = galleryThemes(published ?? []);
  if (environmentId === null || themes.length === 0) return null;
  const painted = resolveThemeHalf(theme, themeHalves, resolvedTheme);

  return (
    <SettingsSection id="theme-gallery" title={gt`Theme gallery`} variant="plain">
      {/* Scrolls by itself, so a long gallery leaves the settings below it in reach. */}
      <div
        className="grid max-h-[28rem] w-full gap-3 overflow-y-auto p-0.5"
        data-theme-gallery-scroll=""
        style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 12rem), 1fr))" }}
      >
        {themes.map((entry) => (
          <ThemeGalleryCard
            environmentId={environmentId}
            key={entry.id}
            picked={pickedId === entry.id && painted !== entry.id}
            selected={painted === entry.id}
            theme={entry}
            onPick={() => setPickedId(entry.id)}
            onPreview={() => {
              previewTheme(entry.id);
              void navigateToMainApp();
            }}
            onUse={() => {
              if (select(entry.id)) setPickedId(null);
            }}
          />
        ))}
      </div>
    </SettingsSection>
  );
}
