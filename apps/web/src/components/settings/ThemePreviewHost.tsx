import { useAtomValue } from "@effect/atom-react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useEffect, useRef } from "react";

import { previewTheme, usePreviewedTheme } from "../../hooks/useTheme";
import { useNativeTitlebarHeight } from "../../lib/windowControlsOverlay";
import { registerCommands } from "../../shortcuts/dispatcher";
import { themeServerEnvironmentThemesAtom } from "../../state/server";
import { isAppModalPage } from "../sidebar/mainAppLocation";
import { Button } from "../ui/button";
import { galleryThemes, useSelectGalleryTheme } from "./galleryThemes";
import { useThemeEditorStore } from "./themeEditorStore";

// An open popup or dialog takes Escape before the preview does.
const ESCAPE_OWNERS = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

// Toasts have dialog roles, but one on screen must not let Escape through to stop a running turn.
function isEscapeClaimedByPopup(): boolean {
  return Array.from(document.querySelectorAll(ESCAPE_OWNERS)).some(
    (element) => !element.closest('[data-slot^="toast"]'),
  );
}

export function ThemePreviewHost() {
  const themeId = usePreviewedTheme();
  return themeId === null ? null : <ThemePreviewBar themeId={themeId} />;
}

function ThemePreviewBar({ themeId }: { themeId: string }) {
  const gt = useGT();
  const navigate = useNavigate();
  const select = useSelectGalleryTheme();
  const titlebarHeight = useNativeTitlebarHeight();
  const themes = galleryThemes(useAtomValue(themeServerEnvironmentThemesAtom) ?? []);
  const index = themes.findIndex((theme) => theme.id === themeId);
  const onModalPage = useLocation({ select: (location) => isAppModalPage(location.pathname) });
  const editing = useThemeEditorStore((store) => store.session !== null);
  // The preview starts from Settings, so only coming back to a modal page ends it.
  const leftSettingsRef = useRef(false);

  const back = () => {
    previewTheme(null);
    void navigate({ to: "/settings/appearance" });
  };
  const backRef = useRef(back);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the latest handler for the key listener
  useEffect(() => {
    backRef.current = back;
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the preview ends when Settings, the theme editor, or a removed theme replaces it
  useEffect(() => {
    if (!onModalPage) leftSettingsRef.current = true;
    if ((onModalPage && leftSettingsRef.current) || editing || index === -1) previewTheme(null);
  }, [onModalPage, editing, index]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- claims Escape ahead of app commands such as stopping a turn
  useEffect(
    () =>
      registerCommands(
        {},
        {
          capture: true,
          onKeyDown: (event) => {
            if (event.key !== "Escape" || event.isComposing || event.keyCode === 229) return false;
            if (isEscapeClaimedByPopup()) return false;
            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat) backRef.current();
            return true;
          },
        },
      ),
    [],
  );

  const theme = themes[index];
  if (theme === undefined) return null;
  const step = (offset: number) => {
    const next = themes[(index + offset + themes.length) % themes.length];
    if (next) previewTheme(next.id);
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3 [-webkit-app-region:no-drag]"
      style={{ top: `calc(max(env(safe-area-inset-top), ${titlebarHeight}px) + 3.5rem)` }}
    >
      <div
        aria-label={gt`Theme preview`}
        className="pointer-events-auto flex max-w-full items-center gap-1 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg"
        data-theme-preview-bar=""
        role="toolbar"
      >
        <Button
          aria-label={gt`Previous theme`}
          disabled={themes.length < 2}
          size="icon-sm"
          variant="ghost"
          onClick={() => step(-1)}
        >
          <ChevronLeftIcon />
        </Button>
        <span aria-live="polite" className="min-w-0 truncate text-center text-sm sm:min-w-36">
          <span dir="auto">{theme.name}</span>
          <span className="ml-2 text-xs text-muted-foreground tabular-nums">
            {index + 1}/{themes.length}
          </span>
        </span>
        <Button
          aria-label={gt`Next theme`}
          disabled={themes.length < 2}
          size="icon-sm"
          variant="ghost"
          onClick={() => step(1)}
        >
          <ChevronRightIcon />
        </Button>
        <Button size="sm" onClick={() => select(themeId)}>
          {gt`Keep`}
        </Button>
        <Button size="sm" variant="outline" onClick={back}>
          {gt`Back`}
        </Button>
      </div>
    </div>
  );
}
