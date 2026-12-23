import { RunId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { UsageLimitsReport } from "@t3tools/contracts/providerUsageLimits";
import { describe, expect, it } from "vite-plus/test";

import {
  buildChatWidgetThread,
  buildChatWidgetUsage,
  chatWidgetThreadStatus,
  countChatWidgetActivity,
  type ChatWidgetThreadShell,
} from "./chatWidgetSnapshot.logic";
import { fillChatWidgetViewText } from "./chatWidgetView.logic";

const instanceId = ProviderInstanceId.make("codex");
const runId = RunId.make("run-1");
const startedAt = "2026-12-20T10:00:00.000Z";

function thread(overrides: Partial<ChatWidgetThreadShell> = {}): ChatWidgetThreadShell {
  return {
    title: "Fix the build",
    branch: "fix/build",
    modelSelection: { instanceId, model: "gpt-5.5" },
    latestRun: null,
    runtime: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    pendingSubagentRequest: null,
    pendingGuestMessageCount: 0,
    blockedOnThreadWait: false,
    connectionPhase: undefined,
    remoteWorking: false,
    pendingBackgroundTasks: [],
    ...overrides,
  };
}

function runtime(status: NonNullable<ChatWidgetThreadShell["runtime"]>["status"]) {
  return {
    status,
    activeRunId: runId,
    activityStartedAt: startedAt,
    providerInstanceId: instanceId,
    providerName: "Codex",
    lastError: null,
    updatedAt: startedAt,
  };
}

describe("chatWidgetThreadStatus", () => {
  it("maps list statuses onto the four widget statuses", () => {
    expect(chatWidgetThreadStatus(thread())).toBe("idle");
    expect(chatWidgetThreadStatus(thread({ runtime: runtime("running") }))).toBe("running");
    expect(
      chatWidgetThreadStatus(thread({ runtime: runtime("running"), hasPendingApprovals: true })),
    ).toBe("waiting");
    expect(
      chatWidgetThreadStatus(thread({ runtime: runtime("running"), blockedOnThreadWait: true })),
    ).toBe("running");
    expect(chatWidgetThreadStatus(thread({ runtime: runtime("failed") }))).toBe("error");
    // A guest message waits on the owner, not the agent.
    expect(chatWidgetThreadStatus(thread({ pendingGuestMessageCount: 2 }))).toBe("idle");
  });

  it("claims nothing for a thread whose machine is out of reach", () => {
    expect(
      chatWidgetThreadStatus(
        thread({
          runtime: runtime("running"),
          hasPendingApprovals: true,
          connectionPhase: "offline",
        }),
      ),
    ).toBe("idle");
  });
});

describe("buildChatWidgetThread", () => {
  it("reports the turn start only while the thread is busy", () => {
    expect(buildChatWidgetThread(thread({ runtime: runtime("running") }), [])).toEqual({
      title: "Fix the build",
      status: "running",
      provider: "Codex",
      model: "GPT-5.5",
      branch: "fix/build",
      turnStartedAt: startedAt,
    });
    expect(buildChatWidgetThread(thread(), []).turnStartedAt).toBeNull();
  });
});

describe("buildChatWidgetUsage", () => {
  const limits = (usedPercent: number) => ({
    checkedAt: startedAt,
    windows: [
      {
        id: "five_hour",
        kind: "session" as const,
        label: "5 hours",
        usedPercent,
        resetsAt: "2026-12-20T15:00:00.000Z",
      },
    ],
  });

  it("never passes account labels to widgets", () => {
    const report: UsageLimitsReport = {
      createdAt: startedAt,
      notices: [],
      accounts: [
        {
          id: "a",
          driver: ProviderDriverKind.make("codex"),
          label: "someone@example.com",
          displayName: "Work",
          limits: limits(40),
        },
        {
          id: "b",
          driver: ProviderDriverKind.make("codex"),
          label: "other@example.com",
          displayName: "me@example.com",
          limits: limits(10),
        },
      ],
    };
    expect(buildChatWidgetUsage(report)).toEqual([
      { label: "Work · 5 hours", usedPercent: 40, resetsAt: "2026-12-20T15:00:00.000Z" },
      { label: "Codex · 5 hours", usedPercent: 10, resetsAt: "2026-12-20T15:00:00.000Z" },
    ]);
    expect(JSON.stringify(buildChatWidgetUsage(report))).not.toContain("@");
  });
});

describe("countChatWidgetActivity", () => {
  it("counts busy and waiting threads", () => {
    expect(
      countChatWidgetActivity([
        thread({ runtime: runtime("running") }),
        thread({ runtime: runtime("running"), hasPendingUserInput: true }),
        thread(),
      ]),
    ).toEqual({ running: 1, waiting: 1 });
  });
});

describe("fillChatWidgetViewText", () => {
  it("fills values once and gives nothing when one is missing", () => {
    const snapshot = {
      version: 1 as const,
      appearance: "dark" as const,
      palette: {},
      thread: buildChatWidgetThread(thread({ title: "Fix {thread.branch}", branch: null }), []),
      usage: [],
      activity: { running: 2, waiting: 0 },
    };
    const fill = (text: string) => fillChatWidgetViewText(text, snapshot, null, "Idle");
    expect(fill("{thread.title}: {activity.running}, {thread.status}")).toBe(
      "Fix {thread.branch}: 2, Idle",
    );
    expect(fill("On {thread.branch}")).toBeNull();
    expect(fill("{item.leftPercent}% left")).toBeNull();
  });
});
