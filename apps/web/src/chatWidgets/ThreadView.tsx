import type { ChatWidgetSnapshot } from "@t3tools/contracts/chatWidget";
import { useGT } from "gt-react";
import { GitBranchIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "../lib/utils";
import { textDirection } from "../textDirection";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import { CHAT_WIDGET_STATUS_DOT, useChatWidgetStatusLabel } from "./chatWidgetStatus";

export function ThreadView({
  thread,
  elapsed,
}: {
  readonly thread: ChatWidgetSnapshot["thread"];
  readonly elapsed: ReactNode;
}) {
  const gt = useGT();
  const statusLabel = useChatWidgetStatusLabel(thread?.status ?? "idle");
  if (thread === null) {
    return (
      <ChatWidgetCard aria-label={gt`Thread`}>
        <span className="text-muted-foreground">{gt`No thread open`}</span>
      </ChatWidgetCard>
    );
  }
  return (
    <ChatWidgetCard aria-label={gt`Thread`}>
      <ChatWidgetLabel dir={textDirection(thread.title)}>{thread.title}</ChatWidgetLabel>
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          aria-hidden
          className={cn("size-1.5 shrink-0 rounded-full", CHAT_WIDGET_STATUS_DOT[thread.status])}
        />
        <span className="truncate text-foreground">{statusLabel}</span>
        {elapsed}
      </div>
      {thread.model !== null ? (
        <span className="truncate text-muted-foreground">
          {thread.provider !== null ? `${thread.model} · ${thread.provider}` : thread.model}
        </span>
      ) : null}
      {thread.branch !== null ? (
        <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
          <GitBranchIcon aria-hidden className="size-3 shrink-0" />
          <span dir="ltr" className="truncate font-mono">
            {thread.branch}
          </span>
        </span>
      ) : null}
    </ChatWidgetCard>
  );
}
