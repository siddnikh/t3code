import type {
  BuiltInChatWidgetId,
  ChatWidgetSnapshot,
  ChatWidgetView,
} from "@t3tools/contracts/chatWidget";
import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { useGT } from "gt-react";
import { useState } from "react";

import { type BundledViewWidgetId, useBundledWidgetView } from "./bundledViews";
import { ClockView } from "./ClockView";
import DataWidget from "./DataWidget";
import { NotesView } from "./NotesView";
import { PullRequestsView } from "./PullRequestsView";
import { ScheduledView } from "./ScheduledView";
import { ThreadListView } from "./ThreadListView";
import { ThreadView } from "./ThreadView";
import { TimerView } from "./TimerView";
import { UsageRingsView } from "./UsageRingsView";
import { resetTimer } from "./widgetStores";

const noop = () => undefined;
const SAMPLE_ENVIRONMENT = EnvironmentId.make("preview");
const MINUTE = 60_000;

/** A built-in widget drawn with made-up data, so a choice can be seen before it is placed. */
export default function ChatWidgetPreview({ id }: { readonly id: BuiltInChatWidgetId }) {
  const gt = useGT();
  const [now] = useState(() => Date.now());
  const later = (minutes: number) => new Date(now + minutes * MINUTE).toISOString();
  const project = gt`Sample project`;
  const threads = [
    { key: "a", title: gt`Fix the login redirect` },
    { key: "b", title: gt`Add export to CSV` },
  ].map((thread) => ({
    ...thread,
    environmentId: SAMPLE_ENVIRONMENT,
    detail: project,
    startedAt: null,
    current: false,
  }));
  switch (id) {
    case "waiting":
    case "agents":
      return (
        <ThreadListView
          label={id === "waiting" ? gt`Waiting on you` : gt`Running agents`}
          status={id === "waiting" ? "waiting" : "running"}
          items={threads}
          emptyText=""
          emptyHint=""
          onOpen={noop}
        />
      );
    case "usage": {
      const sample = (key: string, name: string, used: number) => {
        const window = {
          id: "weekly",
          kind: "weekly" as const,
          label: gt`Weekly`,
          usedPercent: used,
          resetsAt: later(2 * 24 * 60),
        };
        return {
          key,
          name,
          driver: "claudeAgent",
          accentColor: undefined,
          state: "ready" as const,
          windows: [window],
          tightest: window,
          message: null,
        };
      };
      return (
        <UsageRingsView
          subscriptions={[sample("a", gt`Work`, 62), sample("b", gt`Personal`, 28)]}
          loading={false}
          showUsed={false}
          now={now}
          onOpenProviders={noop}
        />
      );
    }
    case "thread":
      return (
        <ThreadView
          thread={{
            title: gt`Fix the login redirect`,
            status: "running",
            provider: null,
            model: gt`Sample model`,
            branch: "fix/login",
            turnStartedAt: null,
          }}
          elapsed={null}
        />
      );
    case "pull-requests":
      return (
        <PullRequestsView
          items={[
            {
              key: "a",
              threadKey: "a",
              number: 12,
              title: gt`Fix the login redirect`,
              repository: "sample/app",
              draft: false,
              checks: "passing",
              current: false,
            },
          ]}
          onOpen={noop}
        />
      );
    case "scheduled":
      return (
        <ScheduledView
          items={[{ key: "a", title: gt`Nightly dependency check`, nextRunAt: later(90) }]}
          status="ready"
          now={now}
          onOpen={noop}
        />
      );
    case "timer":
      return (
        <TimerView
          timer={resetTimer("focus")}
          now={now}
          onStart={noop}
          onPause={noop}
          onReset={noop}
          onSwitch={noop}
        />
      );
    case "notes":
      return <NotesView text={gt`Ask about the staging keys.`} onChange={noop} />;
    case "clock":
      return <ClockView iso={new Date(now).toISOString()} />;
    case "agent-pulse":
    case "limits":
      return <BundledViewPreview id={id} />;
  }
}

function BundledViewPreview({ id }: { readonly id: BundledViewWidgetId }) {
  const { name, view } = useBundledWidgetView(id);
  return <ChatWidgetViewPreview name={name} view={view} />;
}

/** A widget drawn from a view, filled with a made-up thread. */
export function ChatWidgetViewPreview({
  name,
  view,
}: {
  readonly name: string;
  readonly view: ChatWidgetView;
}) {
  const gt = useGT();
  const snapshot: ChatWidgetSnapshot = {
    version: 1,
    appearance: "light",
    palette: {},
    thread: {
      title: gt`Fix the login redirect`,
      status: "running",
      provider: null,
      model: gt`Sample model`,
      branch: "fix/login",
      turnStartedAt: null,
    },
    usage: [{ label: gt`Weekly`, usedPercent: 62, resetsAt: null }],
    activity: { running: 2, waiting: 1 },
  };
  return <DataWidget name={name} view={view} snapshot={snapshot} threadRef={null} />;
}
