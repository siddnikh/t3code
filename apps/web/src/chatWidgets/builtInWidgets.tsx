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
    readonly Component: LazyExoticComponent<ComponentType<BuiltInChatWidgetProps>>;
  }
> = {
  clock: { name: msg("Clock"), Component: lazy(() => import("./ClockWidget")) },
  thread: { name: msg("Thread"), Component: lazy(() => import("./ThreadWidget")) },
  usage: { name: msg("Usage limits"), Component: lazy(() => import("./UsageWidget")) },
};
