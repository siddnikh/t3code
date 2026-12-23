import { minuteTick } from "@t3tools/client-runtime/clock";
import { useSyncExternalStore } from "react";

import { useOwnerWindow } from "../lib/ownerWindow";
import { visibleClock } from "../lib/visibleClock";
import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { ClockView } from "./ClockView";

export default function ClockWidget(_props: BuiltInChatWidgetProps) {
  const clock = visibleClock(minuteTick, useOwnerWindow());
  const minute = useSyncExternalStore(clock.subscribe, clock.getSnapshot, clock.getSnapshot);
  return <ClockView iso={`${minute}:00.000Z`} />;
}
