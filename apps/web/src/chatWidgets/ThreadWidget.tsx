import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import * as Atom from "effect/reactivity/Atom";
import { EMPTY_SERVER_PROVIDERS, environmentProvidersIgnoringCheckedAtAtom } from "../state/server";
import { environmentThreadShells } from "../state/threads";
import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { ChatWidgetElapsed } from "./chatWidgetStatus";
import { buildChatWidgetThread } from "./chatWidgetSnapshot.logic";
import { ThreadView } from "./ThreadView";

const NO_THREAD_ATOM = Atom.make<EnvironmentThreadShell | null>(null);
const NO_PROVIDERS_ATOM = Atom.make(EMPTY_SERVER_PROVIDERS);

export default function ThreadWidget({ threadRef }: BuiltInChatWidgetProps) {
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
  const busy = thread?.status === "running" || thread?.status === "waiting";
  return (
    <ThreadView
      thread={thread}
      elapsed={
        shell !== null && busy && thread.turnStartedAt !== null ? (
          <ChatWidgetElapsed environmentId={shell.environmentId} startedAt={thread.turnStartedAt} />
        ) : null
      }
    />
  );
}
