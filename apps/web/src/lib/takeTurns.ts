/** Runs at most `limit` tasks at once; the rest wait their turn, oldest first. */
export function takeTurns(limit: number) {
  let running = 0;
  const queued: Array<() => void> = [];
  return async <A>(task: () => Promise<A>): Promise<A> => {
    while (running >= limit) {
      await new Promise<void>((resolve) => queued.push(resolve));
    }
    running += 1;
    try {
      return await task();
    } finally {
      running -= 1;
      queued.shift()?.();
    }
  };
}
