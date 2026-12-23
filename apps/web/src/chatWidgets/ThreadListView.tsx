import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { useGT } from "gt-react";

import { cn } from "../lib/utils";
import { textDirection } from "../textDirection";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import { CHAT_WIDGET_STATUS_DOT, ChatWidgetElapsed } from "./chatWidgetStatus";
import { ChatWidgetRow } from "./widgetParts";

export interface ThreadListItem {
  readonly key: string;
  readonly environmentId: EnvironmentId;
  readonly title: string;
  readonly detail: string | null;
  readonly startedAt: string | null;
  readonly current: boolean;
}

const THREAD_LIST_LIMIT = 5;

export function ThreadListView({
  label,
  status,
  items,
  emptyText,
  emptyHint,
  onOpen,
}: {
  readonly label: string;
  readonly status: "waiting" | "running";
  readonly items: ReadonlyArray<ThreadListItem>;
  readonly emptyText: string;
  readonly emptyHint: string;
  readonly onOpen: (key: string) => void;
}) {
  const gt = useGT();
  const hidden = items.length - THREAD_LIST_LIMIT;
  return (
    <ChatWidgetCard aria-label={label}>
      <ChatWidgetLabel className="flex items-center gap-1.5">
        <span
          aria-hidden
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            items.length > 0 ? CHAT_WIDGET_STATUS_DOT[status] : CHAT_WIDGET_STATUS_DOT.idle,
          )}
        />
        <span className="truncate">{label}</span>
        <span className="ms-auto tabular-nums">{items.length}</span>
      </ChatWidgetLabel>
      {items.length === 0 ? (
        <>
          <span className="text-foreground">{emptyText}</span>
          <span className="text-muted-foreground">{emptyHint}</span>
        </>
      ) : (
        items.slice(0, THREAD_LIST_LIMIT).map((item) => (
          <ChatWidgetRow
            key={item.key}
            aria-current={item.current || undefined}
            onClick={() => onOpen(item.key)}
          >
            <span dir={textDirection(item.title)} className="truncate text-foreground">
              {item.title}
            </span>
            <span className="flex min-w-0 gap-1.5 text-muted-foreground">
              <span className="truncate">{item.detail}</span>
              {item.startedAt === null ? null : (
                <ChatWidgetElapsed environmentId={item.environmentId} startedAt={item.startedAt} />
              )}
            </span>
          </ChatWidgetRow>
        ))
      )}
      {hidden > 0 ? (
        <span className="text-muted-foreground">{gt`+${{ count: hidden }} more`}</span>
      ) : null}
    </ChatWidgetCard>
  );
}
