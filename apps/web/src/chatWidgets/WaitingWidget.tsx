import { useGT } from "gt-react";

import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { ThreadListView } from "./ThreadListView";
import { useStatusThreads } from "./useStatusThreads";

const noStart = () => null;

export default function WaitingWidget({ threadRef }: BuiltInChatWidgetProps) {
  const gt = useGT();
  const { items, onOpen } = useStatusThreads("waiting", threadRef, noStart);
  return (
    <ThreadListView
      label={gt`Waiting on you`}
      status="waiting"
      items={items}
      emptyText={gt`Nothing needs you`}
      emptyHint={gt`Threads that ask a question or need approval appear here.`}
      onOpen={onOpen}
    />
  );
}
