import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId, ScheduledTaskId } from "@t3tools/contracts/baseSchemas";
import { useNavigate } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";

import { environmentAtomList, environmentIdsKey } from "../state/environmentAtomList";
import { environmentPresentations } from "../state/presentation";
import { serverEnvironment } from "../state/server";
import { type ScheduledItem, ScheduledView } from "./ScheduledView";
import { useMinuteNow } from "./widgetParts";

const scheduledTasksAtom = environmentAtomList("web-chat-widget-scheduled", (environmentId) =>
  serverEnvironment.scheduledTasksLive({ environmentId, input: {} }),
);

export default function ScheduledWidget() {
  const presentations = useAtomValue(environmentPresentations.presentationsAtom);
  const now = useMinuteNow();
  const navigate = useNavigate();
  const connected = [...presentations].flatMap(([environmentId, presentation]) =>
    presentation.connection.phase === "connected" && presentation.serverConfig !== null
      ? [environmentId]
      : [],
  );
  const queries = useAtomValue(scheduledTasksAtom(environmentIdsKey(connected)));
  const targets = new Map<
    string,
    { readonly environmentId: EnvironmentId; readonly taskId: ScheduledTaskId }
  >();
  const items: ScheduledItem[] = [];
  const loading =
    connected.length === 0 ||
    queries.some(
      (query) => query._tag !== "Failure" && AsyncResult.getOrElse(query, () => null) === null,
    );
  let failed = false;
  queries.forEach((query, index) => {
    const environmentId = connected[index]!;
    if (query._tag === "Failure") failed = true;
    const data = AsyncResult.getOrElse(query, () => null);
    if (data === null) return;
    for (const task of data.tasks) {
      if (!task.enabled || task.nextRunAt === null) continue;
      const key = `${environmentId}:${task.id}`;
      targets.set(key, { environmentId, taskId: task.id });
      items.push({ key, title: task.title, nextRunAt: task.nextRunAt });
    }
  });
  return (
    <ScheduledView
      items={items.toSorted((left, right) => left.nextRunAt.localeCompare(right.nextRunAt))}
      status={loading ? "loading" : failed ? "failed" : "ready"}
      now={now}
      onOpen={(key) =>
        void navigate({
          to: "/settings/scheduled-tasks",
          search: (key === null ? undefined : targets.get(key)) ?? {},
        })
      }
    />
  );
}
