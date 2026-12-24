import { useAtomValue } from "@effect/atom-react";
import { DEFAULT_UNIFIED_SETTINGS, type ThemeMotion } from "@t3tools/contracts/settings";
import { msg, useGT, useMessages, type Msg } from "gt-react";
import { type CSSProperties, useSyncExternalStore } from "react";

import { useCustomThemes } from "../../hooks/useCustomThemes";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useTheme } from "../../hooks/useTheme";
import { themeServerEnvironmentThemesAtom } from "../../state/server";
import { subscribeThemeFreezeFailed, themeFreezeFailed } from "../../themeBackground";
import { getThemeDefinition, resolveThemeHalf } from "../../themePalette";
import { REDUCED_MOTION_QUERY } from "../../themeMotion";
import { Toggle } from "../ui/toggle";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { SettingResetButton, SettingsRow, SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";
import { themeMotionReach } from "./themeMotionReach";
import { useScopedSettings, useUpdateScopedSettings } from "./useScopedSettings";

const STOPS: ReadonlyArray<ThemeMotion> = ["still", "calm", "lively"];

const STOP_LABELS: Record<ThemeMotion, string | Msg> = {
  still: msg({ context: "theme motion level" })`Still`,
  calm: msg({ context: "theme motion level" })`Calm`,
  lively: msg({ context: "theme motion level" })`Lively`,
};

export function ThemeMotionSection() {
  const gt = useGT();
  const m = useMessages();
  const searchableSetting = useSearchableSetting();
  const { themeMotion, themeFrozen } = useScopedSettings();
  const freezeFailed = useSyncExternalStore(subscribeThemeFreezeFailed, themeFreezeFailed);
  const updateSettings = useUpdateScopedSettings();
  const { theme, themeHalves, resolvedTheme } = useTheme();
  const published = useAtomValue(themeServerEnvironmentThemesAtom);
  const customThemes = useCustomThemes();
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const painted = resolveThemeHalf(theme, themeHalves, resolvedTheme);
  const reach = themeMotionReach(
    customThemes.some((custom) => custom.id === painted)
      ? undefined
      : published?.find((entry) => entry.id === painted),
    getThemeDefinition(painted)?.css,
  );
  const description = themeFrozen
    ? freezeFailed
      ? gt`Couldn’t make a still picture of this wallpaper, so it isn’t shown. Turn Freeze off and on to try again.`
      : gt`Frozen: the wallpaper is one still picture and theme animations are stopped.`
    : reducedMotion
      ? gt`Your system asks for reduced motion, so themes stay still.`
      : {
          all: gt`How much this theme’s background and animations move.`,
          "no-lively": gt`This theme has no livelier background, so Lively looks the same as Calm.`,
          "no-still": gt`This theme has no still background, so Still shows the Calm one.`,
          animations: gt`Still stops this theme’s animations. Nothing else changes between levels.`,
          none: gt`This theme looks the same at every level.`,
        }[reach];
  const stop = STOPS.indexOf(themeMotion);
  const ratio = stop / (STOPS.length - 1);

  return (
    <SettingsSection id="theme-motion-section" title={gt`Motion`}>
      <SettingsRow
        {...searchableSetting("theme-motion")}
        description={description}
        resetAction={
          themeMotion !== DEFAULT_UNIFIED_SETTINGS.themeMotion || themeFrozen ? (
            <SettingResetButton
              ariaLabel={gt`Reset theme motion to default`}
              onClick={() =>
                updateSettings({
                  themeMotion: DEFAULT_UNIFIED_SETTINGS.themeMotion,
                  themeFrozen: DEFAULT_UNIFIED_SETTINGS.themeFrozen,
                })
              }
            />
          ) : null
        }
        control={
          <div className="flex w-full items-center gap-3 sm:w-72">
            <output
              className="min-w-14 rounded-md bg-muted px-2 py-1 text-center text-xs font-medium text-foreground"
              htmlFor="theme-motion-slider"
            >
              {m(STOP_LABELS[themeMotion])}
            </output>
            <Tooltip>
              <TooltipTrigger render={<span className="flex min-w-0 flex-1 items-center" />}>
                <input
                  aria-label={gt`Theme motion`}
                  aria-valuetext={m(STOP_LABELS[themeMotion])}
                  className="settings-slider w-full"
                  id="theme-motion-slider"
                  max={STOPS.length - 1}
                  min={0}
                  onChange={(event) => {
                    const next = STOPS[Number(event.currentTarget.value)];
                    if (next) updateSettings({ themeMotion: next });
                  }}
                  step={1}
                  style={
                    {
                      "--settings-slider-progress": `${ratio * 100}%`,
                      "--settings-slider-fill-offset": `${0.5 - ratio}rem`,
                    } as CSSProperties
                  }
                  type="range"
                  value={stop}
                />
              </TooltipTrigger>
              <TooltipPopup>
                {gt`Some themes keep moving at the Still level. Use Freeze for a completely static wallpaper.`}
              </TooltipPopup>
            </Tooltip>
            <Toggle
              onPressedChange={(pressed) => updateSettings({ themeFrozen: pressed })}
              pressed={themeFrozen}
              size="sm"
              variant="outline"
            >
              {gt`Freeze`}
            </Toggle>
          </div>
        }
      />
    </SettingsSection>
  );
}
