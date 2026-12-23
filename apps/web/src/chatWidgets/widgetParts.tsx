import { minuteTick } from "@t3tools/client-runtime/clock";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useNavigate } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { useSyncExternalStore } from "react";

import { useOwnerWindow } from "../lib/ownerWindow";
import { cn } from "../lib/utils";
import { visibleClock } from "../lib/visibleClock";
import { buildThreadRouteParams } from "../threadRoutes";

/** The current time, to the minute. */
export function useMinuteNow(): number {
  const clock = visibleClock(minuteTick, useOwnerWindow());
  const minute = useSyncExternalStore(clock.subscribe, clock.getSnapshot, clock.getSnapshot);
  return Date.parse(`${minute}:00Z`);
}

export function useOpenThread() {
  const navigate = useNavigate();
  return (ref: ScopedThreadRef) =>
    void navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(ref) });
}

/** A whole-width clickable row inside a widget. */
export function ChatWidgetRow({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "-mx-1.5 flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-md px-1.5 py-1 text-start outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-accent/70 aria-[current=true]:bg-accent/60",
        className,
      )}
      {...props}
    />
  );
}
