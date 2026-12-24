import { secondTick } from "@t3tools/client-runtime/clock";
import { useSyncExternalStore } from "react";

import { useOwnerWindow } from "../lib/ownerWindow";
import { visibleClock } from "../lib/visibleClock";
import { TimerView } from "./TimerView";
import {
  pauseTimer,
  resetTimer,
  startTimer,
  subscribeTimerTicks,
  useFocusTimerStore,
} from "./widgetStores";

export default function TimerWidget() {
  const timer = useFocusTimerStore((state) => state.timer);
  const setTimer = useFocusTimerStore((state) => state.setTimer);
  const clock = visibleClock(secondTick, useOwnerWindow());
  const now = useSyncExternalStore(subscribeTimerTicks(clock, timer.endsAt), clock.getSnapshot);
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
