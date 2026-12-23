import { resolveThreadWorkingStartedAt } from "@t3tools/client-runtime/state/models";
import { useGT } from "gt-react";

import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { ThreadListView } from "./ThreadListView";
import { useStatusThreads } from "./useStatusThreads";

export default function AgentsWidget({ threadRef }: BuiltInChatWidgetProps) {
  const gt = useGT();
  const { items, onOpen } = useStatusThreads("running", threadRef, resolveThreadWorkingStartedAt);
  return (
    <ThreadListView
      label={gt`Running agents`}
      status="running"
      items={items}
      emptyText={gt`No agents running`}
      emptyHint={gt`Send a message in any thread and it shows up here.`}
      onOpen={onOpen}
    />
  );
}
