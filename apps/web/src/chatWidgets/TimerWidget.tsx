import { secondTick } from "@t3tools/client-runtime/clock";
import { useSyncExternalStore } from "react";

import { useOwnerWindow } from "../lib/ownerWindow";
import { visibleClock } from "../lib/visibleClock";
import { TimerView } from "./TimerView";
import { pauseTimer, resetTimer, startTimer, useFocusTimerStore } from "./widgetStores";

const NEVER = () => () => undefined;

export default function TimerWidget() {
  const timer = useFocusTimerStore((state) => state.timer);
  const setTimer = useFocusTimerStore((state) => state.setTimer);
  const clock = visibleClock(secondTick, useOwnerWindow());
  // Ticks only while running, so an idle timer costs nothing.
  const now = useSyncExternalStore(
    timer.endsAt === null ? NEVER : clock.subscribe,
    clock.getSnapshot,
  );
  return (
    <TimerView
      timer={timer}
      now={now}
      onStart={() => setTimer(startTimer(timer, Date.now()))}
      onPause={() => setTimer(pauseTimer(timer, Date.now()))}
      onReset={() => setTimer(resetTimer(timer.mode))}
      onSwitch={(mode) => setTimer(startTimer(resetTimer(mode), Date.now()))}
    />
  );
}
