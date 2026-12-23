import type { BuiltInChatWidgetId } from "@t3tools/contracts/chatWidget";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { msg } from "gt-react";
import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export interface BuiltInChatWidgetProps {
  readonly threadRef: ScopedThreadRef | null;
}

/** The library's groups, in the order it lists them. */
export const CHAT_WIDGET_CATEGORIES = ["threads", "usage", "planning", "focus", "custom"] as const;
export type ChatWidgetCategory = (typeof CHAT_WIDGET_CATEGORIES)[number];

export const chatWidgetCategoryNames: Record<ChatWidgetCategory, string> = {
  threads: msg("Threads and agents"),
  usage: msg("Usage"),
  planning: msg("Planning"),
  focus: msg("Focus"),
  custom: msg("Your widgets"),
};

export const builtInChatWidgets: Record<
  BuiltInChatWidgetId,
  {
    readonly name: string;
    readonly description: string;
    readonly category: Exclude<ChatWidgetCategory, "custom">;
    /** Has controls, so it takes the pointer instead of leaving the wheel to the chat. */
    readonly interactive: boolean;
    readonly Component: LazyExoticComponent<ComponentType<BuiltInChatWidgetProps>>;
  }
> = {
  waiting: {
    name: msg("Waiting on you"),
    description: msg("Threads that need an answer or an approval. Click one to open it."),
    category: "threads",
    interactive: true,
    Component: lazy(() => import("./WaitingWidget")),
  },
  agents: {
    name: msg("Running agents"),
    description: msg("Threads working right now, and how long each has been going."),
    category: "threads",
    interactive: true,
    Component: lazy(() => import("./AgentsWidget")),
  },
  "agent-pulse": {
    name: msg("Agent pulse"),
    description: msg("How many threads are running or waiting, and the open thread's status."),
    category: "threads",
    interactive: false,
    Component: lazy(() =>
      import("./bundledViewWidgets").then((module) => ({ default: module.AgentPulseWidget })),
    ),
  },
  usage: {
    name: msg("Usage limits"),
    description: msg("A ring for every subscription, filled by its tightest limit."),
    category: "usage",
    interactive: true,
    Component: lazy(() => import("./UsageWidget")),
  },
  limits: {
    name: msg("Limits"),
    description: msg("Bars for what is left on the open thread's provider only."),
    category: "usage",
    interactive: false,
    Component: lazy(() =>
      import("./bundledViewWidgets").then((module) => ({ default: module.LimitsWidget })),
    ),
  },
  thread: {
    name: msg("Thread"),
    description: msg("The open thread's status, model, and branch."),
    category: "threads",
    interactive: false,
    Component: lazy(() => import("./ThreadWidget")),
  },
  "pull-requests": {
    name: msg("Pull requests"),
    description: msg("Open pull requests linked to your threads, with their checks."),
    category: "planning",
    interactive: true,
    Component: lazy(() => import("./PullRequestsWidget")),
  },
  scheduled: {
    name: msg("Coming up"),
    description: msg("The next scheduled tasks and when they run."),
    category: "planning",
    interactive: true,
    Component: lazy(() => import("./ScheduledWidget")),
  },
  timer: {
    name: msg("Focus timer"),
    description: msg("25 minutes of focus, then a 5 minute break."),
    category: "focus",
    interactive: true,
    Component: lazy(() => import("./TimerWidget")),
  },
  notes: {
    name: msg("Quick notes"),
    description: msg("A scratchpad kept on this device."),
    category: "focus",
    interactive: true,
    Component: lazy(() => import("./NotesWidget")),
  },
  clock: {
    name: msg("Clock"),
    description: msg("The time and date."),
    category: "focus",
    interactive: false,
    Component: lazy(() => import("./ClockWidget")),
  },
};
