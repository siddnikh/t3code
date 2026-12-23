import { useAtomValue } from "@effect/atom-react";
import { parseScopedThreadKey, scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ChatWidgetThreadStatus } from "@t3tools/contracts/chatWidget";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";

import { useProjects } from "../state/entities";
import { environmentThreadShells } from "../state/threads";
import { chatWidgetThreadStatus } from "./chatWidgetSnapshot.logic";
import type { ThreadListItem } from "./ThreadListView";
import { useOpenThread } from "./widgetParts";

/** Listed threads in one status, most recently updated first. */
export function useStatusThreads(
  status: ChatWidgetThreadStatus,
  currentRef: ScopedThreadRef | null,
  startedAt: (thread: EnvironmentThreadShell) => string | null,
) {
  const threads = useAtomValue(environmentThreadShells.navigationThreadShellsAtom);
  const projects = useProjects();
  const open = useOpenThread();
  const currentKey = currentRef === null ? null : scopedThreadKey(currentRef);
  const items: ReadonlyArray<ThreadListItem> = threads
    .filter((thread) => chatWidgetThreadStatus(thread) === status)
    .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .map((thread) => {
      const key = scopedThreadKey({ environmentId: thread.environmentId, threadId: thread.id });
      return {
        key,
        environmentId: thread.environmentId,
        title: thread.title,
        detail:
          projects.find(
            (project) =>
              project.environmentId === thread.environmentId && project.id === thread.projectId,
          )?.title ?? null,
        startedAt: startedAt(thread),
        current: key === currentKey,
      };
    });
  return {
    items,
    onOpen: (key: string) => {
      const ref = parseScopedThreadKey(key);
      if (ref !== null) open(ref);
    },
  };
}
