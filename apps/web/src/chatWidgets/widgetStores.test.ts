import { describe, expect, it } from "vite-plus/test";

import { pauseTimer, resetTimer, startTimer, timerRemainingMs } from "./widgetStores";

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
