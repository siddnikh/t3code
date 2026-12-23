import { toServerClock } from "@t3tools/client-runtime/clock";
import {
  formatWorkingDurationLabel,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import type { ChatWidgetThreadStatus } from "@t3tools/contracts/chatWidget";
import { useGT, useMessages } from "gt-react";

import { tickTextContent } from "../lib/tickTextContent";

export const CHAT_WIDGET_STATUS_DOT: Record<ChatWidgetThreadStatus, string> = {
  idle: "bg-muted-foreground/40",
  running: "bg-primary",
  waiting: "bg-warning",
  error: "bg-destructive",
};

export function useChatWidgetStatusLabel(status: ChatWidgetThreadStatus): string {
  const gt = useGT();
  switch (status) {
    case "running":
      return gt`Working`;
    case "waiting":
      return gt`Needs you`;
    case "error":
      return gt`Failed`;
    default:
      return gt`Idle`;
  }
}

export function ChatWidgetElapsed({
  environmentId,
  startedAt,
}: {
  readonly environmentId: EnvironmentThreadShell["environmentId"];
  readonly startedAt: string;
}) {
  const m = useMessages();
  const startedMs = Date.parse(startedAt);
  return (
    <span
      className="ms-auto shrink-0 tabular-nums"
      ref={tickTextContent(
        (nowMs) => formatWorkingDurationLabel(toServerClock(environmentId, nowMs) - startedMs, m),
        true,
      )}
    />
  );
}
