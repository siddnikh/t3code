import type { ClockStore } from "@t3tools/client-runtime/clock";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { resolveStorage } from "../lib/storage";

export type TimerMode = "focus" | "break";

export const TIMER_DURATION_MS: Record<TimerMode, number> = {
  focus: 25 * 60_000,
  break: 5 * 60_000,
};

export interface TimerState {
  readonly mode: TimerMode;
  /** When the running timer ends, so it stays right through reloads and hidden windows. */
  readonly endsAt: number | null;
  readonly remainingMs: number;
}

export function startTimer(state: TimerState, now: number): TimerState {
  const remainingMs = state.remainingMs > 0 ? state.remainingMs : TIMER_DURATION_MS[state.mode];
  return { mode: state.mode, endsAt: now + remainingMs, remainingMs };
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  return { mode: state.mode, endsAt: null, remainingMs: timerRemainingMs(state, now) };
}

export function resetTimer(mode: TimerMode): TimerState {
  return { mode, endsAt: null, remainingMs: TIMER_DURATION_MS[mode] };
}

export function timerRemainingMs(state: TimerState, now: number): number {
  // The clock a view reads is floored to the second, so it can trail a timer started just now.
  return state.endsAt === null
    ? state.remainingMs
    : Math.min(state.remainingMs, Math.max(0, state.endsAt - now));
}

/** Subscribes to `clock` until it reaches `endsAt`, so a finished or idle timer arms nothing. */
export function subscribeTimerTicks(clock: ClockStore<number>, endsAt: number | null) {
  return (listener: () => void): (() => void) => {
    if (endsAt === null || clock.getSnapshot() >= endsAt) return () => undefined;
    const stop: () => void = clock.subscribe(() => {
      listener();
      if (clock.getSnapshot() >= endsAt) stop();
    });
    return stop;
  };
}

const storage = () =>
  createJSONStorage(() =>
    resolveStorage(typeof window !== "undefined" ? window.localStorage : undefined),
  );

export const useFocusTimerStore = create<{
  readonly timer: TimerState;
  readonly setTimer: (timer: TimerState) => void;
}>()(
  persist((set) => ({ timer: resetTimer("focus"), setTimer: (timer) => set({ timer }) }), {
    name: "t3code:chat-widget-timer:v1",
    storage: storage(),
  }),
);

export const QUICK_NOTES_MAX_LENGTH = 4000;

export const useQuickNotesStore = create<{
  readonly text: string;
  readonly setText: (text: string) => void;
}>()(
  persist(
    (set) => ({
      text: "",
      setText: (text) => set({ text: text.slice(0, QUICK_NOTES_MAX_LENGTH) }),
    }),
    { name: "t3code:chat-widget-notes:v1", storage: storage() },
  ),
);
