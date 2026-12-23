import { useGT } from "gt-react";

import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { useBundledWidgetView } from "./bundledViews";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import { useChatWidgetSnapshot } from "./chatWidgetSnapshot";
import DataWidget from "./DataWidget";

export function AgentPulseWidget({ threadRef }: BuiltInChatWidgetProps) {
  const { name, view } = useBundledWidgetView("agent-pulse");
  const snapshot = useChatWidgetSnapshot(threadRef, true);
  return snapshot === null ? null : (
    <DataWidget name={name} view={view} snapshot={snapshot} threadRef={threadRef} />
  );
}

export function LimitsWidget({ threadRef }: BuiltInChatWidgetProps) {
  const gt = useGT();
  const { name, view } = useBundledWidgetView("limits");
  const snapshot = useChatWidgetSnapshot(threadRef, true);
  if (snapshot === null) return null;
  if (snapshot.usage.length === 0) {
    return (
      <ChatWidgetCard aria-label={name}>
        <ChatWidgetLabel>{name}</ChatWidgetLabel>
        <p className="text-muted-foreground">
          {snapshot.thread === null
            ? gt`Open a thread to see its provider's limits.`
            : gt`This thread's provider has not reported any limits.`}
        </p>
      </ChatWidgetCard>
    );
  }
  return <DataWidget name={name} view={view} snapshot={snapshot} threadRef={threadRef} />;
}
