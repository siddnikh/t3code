import { useAtomValue } from "@effect/atom-react";
import { parseScopedThreadKey, scopedThreadKey } from "@t3tools/client-runtime/environment";
import {
  threadPullRequestUpdatedAtMs,
  visibleThreadPullRequests,
} from "@t3tools/shared/threadPullRequests";

import { environmentThreadShells } from "../state/threads";
import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { type PullRequestItem, PullRequestsView } from "./PullRequestsView";
import { useOpenThread } from "./widgetParts";

export default function PullRequestsWidget({ threadRef }: BuiltInChatWidgetProps) {
  const threads = useAtomValue(environmentThreadShells.navigationThreadShellsAtom);
  const open = useOpenThread();
  const currentKey = threadRef === null ? null : scopedThreadKey(threadRef);
  // One row per pull request; the open thread's link wins over other threads'.
  const byPullRequest = new Map<string, PullRequestItem & { readonly updatedAt: number }>();
  for (const thread of threads) {
    const threadKey = scopedThreadKey({
      environmentId: thread.environmentId,
      threadId: thread.id,
    });
    for (const link of visibleThreadPullRequests(thread.pullRequests)) {
      if (link.snapshot !== null && link.snapshot.state !== "open") continue;
      const key = `${link.host}/${link.repository}#${link.number}`;
      if (byPullRequest.has(key) && threadKey !== currentKey) continue;
      byPullRequest.set(key, {
        key,
        threadKey,
        number: link.number,
        title: link.snapshot?.title ?? null,
        repository: link.repository,
        draft: link.snapshot?.isDraft === true,
        checks: link.snapshot?.checksState ?? null,
        current: threadKey === currentKey,
        updatedAt: threadPullRequestUpdatedAtMs(link),
      });
    }
  }
  const items = [...byPullRequest.values()].toSorted(
    (left, right) =>
      Number(right.current) - Number(left.current) || right.updatedAt - left.updatedAt,
  );
  return (
    <PullRequestsView
      items={items}
      onOpen={(threadKey) => {
        const ref = parseScopedThreadKey(threadKey);
        if (ref !== null) open(ref);
      }}
    />
  );
}
