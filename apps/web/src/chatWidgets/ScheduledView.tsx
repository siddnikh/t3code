import { useGT, useMessages } from "gt-react";

import { scheduledRelativeLabel } from "../components/settings/scheduledTasksSettings.logic";
import { textDirection } from "../textDirection";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import { ChatWidgetRow } from "./widgetParts";

export interface ScheduledItem {
  readonly key: string;
  readonly title: string;
  readonly nextRunAt: string;
}

const LIMIT = 4;

export function ScheduledView({
  items,
  status,
  now,
  onOpen,
}: {
  readonly items: ReadonlyArray<ScheduledItem>;
  readonly status: "loading" | "ready" | "failed";
  readonly now: number;
  readonly onOpen: (key: string | null) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const hidden = items.length - LIMIT;
  return (
    <ChatWidgetCard aria-label={gt`Coming up`}>
      <ChatWidgetLabel>{gt`Coming up`}</ChatWidgetLabel>
      {items.length > 0 ? (
        items.slice(0, LIMIT).map((item) => (
          <ChatWidgetRow key={item.key} onClick={() => onOpen(item.key)}>
            <span dir={textDirection(item.title)} className="truncate text-foreground">
              {item.title}
            </span>
            <span className="truncate text-muted-foreground tabular-nums">
              {scheduledRelativeLabel(item.nextRunAt, now, m)}
            </span>
          </ChatWidgetRow>
        ))
      ) : status === "loading" ? (
        <span className="text-muted-foreground">{gt`Loading scheduled tasks…`}</span>
      ) : (
        <>
          <span className="text-foreground">
            {status === "failed" ? gt`Couldn't load scheduled tasks` : gt`Nothing scheduled`}
          </span>
          <ChatWidgetRow onClick={() => onOpen(null)}>
            <span className="text-primary">{gt`Open scheduled tasks`}</span>
          </ChatWidgetRow>
        </>
      )}
      {hidden > 0 ? (
        <span className="text-muted-foreground">{gt`+${{ count: hidden }} more`}</span>
      ) : null}
    </ChatWidgetCard>
  );
}
