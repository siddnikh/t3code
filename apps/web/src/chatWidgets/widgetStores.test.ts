import { secondTick } from "@t3tools/client-runtime/clock";
import { describe, expect, it, vi } from "vite-plus/test";

import {
  pauseTimer,
  resetTimer,
  startTimer,
  subscribeTimerTicks,
  timerRemainingMs,
} from "./widgetStores";

describe("focus timer", () => {
  it("keeps the time left across a pause and finishes at zero", () => {
    const started = startTimer(resetTimer("focus"), 10_500);
    // A clock floored to the second must not show more time than the timer holds.
    expect(timerRemainingMs(started, 10_000)).toBe(25 * 60_000);
    const paused = pauseTimer(started, 70_500);
    expect(timerRemainingMs(paused, 999_999)).toBe(24 * 60_000);
    const resumed = startTimer(paused, 100_000);
    expect(timerRemainingMs(resumed, 100_000 + 24 * 60_000 + 5)).toBe(0);
  });
});

describe("focus timer ticks", () => {
  it("stops the clock once the timer ends, and never starts it for an ended one", () => {
    vi.useFakeTimers({ now: 10_500 });
    try {
      const listener = vi.fn();
      const unsubscribe = subscribeTimerTicks(secondTick, 13_200)(listener);
      vi.advanceTimersByTime(10_000);
      // 11 s, 12 s, 13 s, then 14 s: the first tick past the end draws the finished timer.
      expect(listener).toHaveBeenCalledTimes(4);
      expect(vi.getTimerCount()).toBe(0);
      unsubscribe();

      subscribeTimerTicks(secondTick, 13_200)(listener);
      subscribeTimerTicks(secondTick, null)(listener);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
