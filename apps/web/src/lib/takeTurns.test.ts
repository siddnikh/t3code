import { describe, expect, it, vi } from "vite-plus/test";

import { takeTurns } from "./takeTurns";

describe("takeTurns", () => {
  it("runs two tasks at a time, moving on when one fails", async () => {
    const inTurn = takeTurns(2);
    const failures: Array<(error: Error) => void> = [];
    const task = () => new Promise<void>((_resolve, reject) => failures.push(reject));
    const runs = [1, 2, 3, 4].map(() => inTurn(task).catch(() => "failed"));
    expect(failures).toHaveLength(2);

    failures[0]!(new Error("offline"));
    await vi.waitFor(() => expect(failures).toHaveLength(3));
    failures[1]!(new Error("offline"));
    failures[2]!(new Error("offline"));
    await vi.waitFor(() => expect(failures).toHaveLength(4));
    failures[3]!(new Error("offline"));
    expect(await Promise.all(runs)).toEqual(["failed", "failed", "failed", "failed"]);
  });
});
