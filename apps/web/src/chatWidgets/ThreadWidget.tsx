import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import * as Atom from "effect/reactivity/Atom";
import { useGT } from "gt-react";
import { GitBranchIcon } from "lucide-react";

import { cn } from "../lib/utils";
import { EMPTY_SERVER_PROVIDERS, environmentProvidersIgnoringCheckedAtAtom } from "../state/server";
import { environmentThreadShells } from "../state/threads";
import { textDirection } from "../textDirection";
import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import {
  CHAT_WIDGET_STATUS_DOT,
  ChatWidgetElapsed,
  useChatWidgetStatusLabel,
} from "./chatWidgetStatus";
import { buildChatWidgetThread } from "./chatWidgetSnapshot.logic";

const NO_THREAD_ATOM = Atom.make<EnvironmentThreadShell | null>(null);
const NO_PROVIDERS_ATOM = Atom.make(EMPTY_SERVER_PROVIDERS);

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
  const statusLabel = useChatWidgetStatusLabel(thread?.status ?? "idle");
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
          className={cn("size-1.5 shrink-0 rounded-full", CHAT_WIDGET_STATUS_DOT[thread.status])}
        />
        <span className="truncate text-foreground">{statusLabel}</span>
        {busy && thread.turnStartedAt !== null ? (
          <ChatWidgetElapsed environmentId={shell.environmentId} startedAt={thread.turnStartedAt} />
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
