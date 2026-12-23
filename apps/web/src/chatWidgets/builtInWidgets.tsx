import type { BuiltInChatWidgetId } from "@t3tools/contracts/chatWidget";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { msg } from "gt-react";
import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export interface BuiltInChatWidgetProps {
  readonly threadRef: ScopedThreadRef | null;
}

export const builtInChatWidgets: Record<
  BuiltInChatWidgetId,
  {
    readonly name: string;
    readonly description: string;
    /** Has controls, so it takes the pointer instead of leaving the wheel to the chat. */
    readonly interactive: boolean;
    readonly Component: LazyExoticComponent<ComponentType<BuiltInChatWidgetProps>>;
  }
> = {
  waiting: {
    name: msg("Waiting on you"),
    description: msg("Threads that need an answer or an approval. Click one to open it."),
    interactive: true,
    Component: lazy(() => import("./WaitingWidget")),
  },
  agents: {
    name: msg("Running agents"),
    description: msg("Threads working right now, and how long each has been going."),
    interactive: true,
    Component: lazy(() => import("./AgentsWidget")),
  },
  usage: {
    name: msg("Usage limits"),
    description: msg("A ring for every subscription, filled by its tightest limit."),
    interactive: true,
    Component: lazy(() => import("./UsageWidget")),
  },
  thread: {
    name: msg("Thread"),
    description: msg("The open thread's status, model, and branch."),
    interactive: false,
    Component: lazy(() => import("./ThreadWidget")),
  },
  "pull-requests": {
    name: msg("Pull requests"),
    description: msg("Open pull requests linked to your threads, with their checks."),
    interactive: true,
    Component: lazy(() => import("./PullRequestsWidget")),
  },
  scheduled: {
    name: msg("Coming up"),
    description: msg("The next scheduled tasks and when they run."),
    interactive: true,
    Component: lazy(() => import("./ScheduledWidget")),
  },
  timer: {
    name: msg("Focus timer"),
    description: msg("25 minutes of focus, then a 5 minute break."),
    interactive: true,
    Component: lazy(() => import("./TimerWidget")),
  },
  notes: {
    name: msg("Quick notes"),
    description: msg("A scratchpad kept on this device."),
    interactive: true,
    Component: lazy(() => import("./NotesWidget")),
  },
  clock: {
    name: msg("Clock"),
    description: msg("The time and date."),
    interactive: false,
    Component: lazy(() => import("./ClockWidget")),
  },
};
