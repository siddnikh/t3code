import { minuteTick } from "@t3tools/client-runtime/clock";
import { useGT } from "gt-react";
import { useSyncExternalStore } from "react";

import { useClientSettings } from "../hooks/useSettings";
import { useFormattingLocale } from "../i18n/I18nProvider";
import { useOwnerWindow } from "../lib/ownerWindow";
import { visibleClock } from "../lib/visibleClock";
import { formatShortTimestamp } from "../timestampFormat";
import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { ChatWidgetCard } from "./ChatWidgetCard";

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

function formatDate(date: Date, locale: string | undefined): string {
  const key = locale ?? "";
  let formatter = dateFormatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    });
    dateFormatters.set(key, formatter);
  }
  // A formatter keeps the zone it was built in, so it formats the wall-clock date as UTC.
  return formatter.format(new Date(date.getTime() - date.getTimezoneOffset() * 60_000));
}

export default function ClockWidget(_props: BuiltInChatWidgetProps) {
  const gt = useGT();
  const clock = visibleClock(minuteTick, useOwnerWindow());
  const minute = useSyncExternalStore(clock.subscribe, clock.getSnapshot, clock.getSnapshot);
  const timestampFormat = useClientSettings((settings) => settings.timestampFormat);
  const locale = useFormattingLocale();
  const iso = `${minute}:00.000Z`;
  return (
    <ChatWidgetCard aria-label={gt`Clock`}>
      <time
        dateTime={iso}
        className="font-medium text-2xl text-foreground tabular-nums leading-none"
      >
        {formatShortTimestamp(iso, timestampFormat, locale)}
      </time>
      <span className="truncate text-muted-foreground">{formatDate(new Date(iso), locale)}</span>
    </ChatWidgetCard>
  );
}
