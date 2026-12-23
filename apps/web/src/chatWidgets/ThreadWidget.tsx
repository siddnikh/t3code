import { useAtomValue } from "@effect/atom-react";
import { toServerClock } from "@t3tools/client-runtime/clock";
import {
  formatWorkingDurationLabel,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import type { ChatWidgetThreadStatus } from "@t3tools/contracts/chatWidget";
import { Atom } from "effect/reactivity";
import { useGT, useMessages } from "gt-react";
import { GitBranchIcon } from "lucide-react";

import { tickTextContent } from "../lib/tickTextContent";
import { cn } from "../lib/utils";
import { EMPTY_SERVER_PROVIDERS, environmentProvidersIgnoringCheckedAtAtom } from "../state/server";
import { environmentThreadShells } from "../state/threads";
import { textDirection } from "../textDirection";
import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import { buildChatWidgetThread } from "./chatWidgetSnapshot.logic";

const NO_THREAD_ATOM = Atom.make<EnvironmentThreadShell | null>(null);
const NO_PROVIDERS_ATOM = Atom.make(EMPTY_SERVER_PROVIDERS);

const STATUS_DOT: Record<ChatWidgetThreadStatus, string> = {
  idle: "bg-muted-foreground/40",
  running: "bg-primary",
  waiting: "bg-warning",
  error: "bg-destructive",
};

function useStatusLabel(status: ChatWidgetThreadStatus): string {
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

function Elapsed({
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

export default function ThreadWidget({ threadRef }: BuiltInChatWidgetProps) {
  const gt = useGT();
  const shell = useAtomValue(
    threadRef === null ? NO_THREAD_ATOM : environmentThreadShells.quietThreadShellAtom(threadRef),
  );
  const providers =
    useAtomValue(
      threadRef === null
        ? NO_PROVIDERS_ATOM
        : environmentProvidersIgnoringCheckedAtAtom(threadRef.environmentId),
    ) ?? EMPTY_SERVER_PROVIDERS;
  const thread = shell === null ? null : buildChatWidgetThread(shell, providers);
  const statusLabel = useStatusLabel(thread?.status ?? "idle");
  if (shell === null || thread === null) {
    return (
      <ChatWidgetCard aria-label={gt`Thread`}>
        <span className="text-muted-foreground">{gt`No thread open`}</span>
      </ChatWidgetCard>
    );
  }
  const busy = thread.status === "running" || thread.status === "waiting";
  return (
    <ChatWidgetCard aria-label={gt`Thread`}>
      <ChatWidgetLabel dir={textDirection(thread.title)}>{thread.title}</ChatWidgetLabel>
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          aria-hidden
          className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT[thread.status])}
        />
        <span className="truncate text-foreground">{statusLabel}</span>
        {busy && thread.turnStartedAt !== null ? (
          <Elapsed environmentId={shell.environmentId} startedAt={thread.turnStartedAt} />
        ) : null}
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
