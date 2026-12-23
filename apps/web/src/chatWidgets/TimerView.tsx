import { useGT } from "gt-react";
import { PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react";

import { Button } from "../components/ui/button";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import {
  TIMER_DURATION_MS,
  type TimerMode,
  timerRemainingMs,
  type TimerState,
} from "./widgetStores";

function formatTimer(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function TimerView({
  timer,
  now,
  onStart,
  onPause,
  onReset,
  onSwitch,
}: {
  readonly timer: TimerState;
  readonly now: number;
  readonly onStart: () => void;
  readonly onPause: () => void;
  readonly onReset: () => void;
  readonly onSwitch: (mode: TimerMode) => void;
}) {
  const gt = useGT();
  const remaining = timerRemainingMs(timer, now);
  const done = remaining === 0;
  const running = timer.endsAt !== null && !done;
  const focus = timer.mode === "focus";
  const otherMode: TimerMode = focus ? "break" : "focus";
  return (
    <ChatWidgetCard aria-label={gt`Focus timer`}>
      <ChatWidgetLabel>{focus ? gt`Focus` : gt`Break`}</ChatWidgetLabel>
      <div className="flex min-w-0 items-center gap-2">
        <span
          role="timer"
          className="font-medium text-2xl text-foreground tabular-nums leading-none"
        >
          {formatTimer(remaining)}
        </span>
        <span role="status" className="truncate text-muted-foreground">
          {done
            ? focus
              ? gt`Done. Take a break.`
              : gt`Break over.`
            : !running && remaining < TIMER_DURATION_MS[timer.mode]
              ? gt`Paused`
              : null}
        </span>
      </div>
      <div aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${100 - (remaining / TIMER_DURATION_MS[timer.mode]) * 100}%` }}
        />
      </div>
      <div className="flex min-w-0 items-center gap-1.5">
        {done ? (
          <Button size="xs" onClick={() => onSwitch(otherMode)}>
            {focus ? gt`Start break` : gt`Start focus`}
          </Button>
        ) : (
          <>
            <Button size="xs" onClick={running ? onPause : onStart}>
              {running ? <PauseIcon aria-hidden /> : <PlayIcon aria-hidden />}
              {running ? gt`Pause` : gt`Start`}
            </Button>
            <Button size="xs" variant="ghost-muted" onClick={() => onSwitch(otherMode)}>
              {focus ? gt`Break` : gt`Focus`}
            </Button>
          </>
        )}
        <Button
          size="icon-xs"
          variant="ghost-muted"
          className="ms-auto"
          aria-label={gt`Reset timer`}
          onClick={onReset}
        >
          <RotateCcwIcon aria-hidden />
        </Button>
      </div>
    </ChatWidgetCard>
  );
}
