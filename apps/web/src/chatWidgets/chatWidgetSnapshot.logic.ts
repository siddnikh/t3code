import {
  resolveThreadConnectionStatus,
  resolveThreadWorkingStartedAt,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import { getProviderClient } from "@t3tools/client-runtime/provider-clients";
import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import type { ChatWidgetSnapshot, ChatWidgetThreadStatus } from "@t3tools/contracts/chatWidget";
import type { UsageLimitsReport } from "@t3tools/contracts/providerUsageLimits";
import type { ServerProvider } from "@t3tools/contracts/server";
import { formatModelSlugName } from "@t3tools/shared/model";
import { limitsNotice } from "@t3tools/shared/usageLimitsCopy";

import { getTriggerDisplayModelName } from "../components/chat/providerIconUtils";

export const CHAT_WIDGET_PALETTE_VARIABLES = [
  "background",
  "foreground",
  "card",
  "muted",
  "muted-foreground",
  "primary",
  "primary-foreground",
  "border",
  "accent",
  "warning",
  "destructive",
] as const;

export type ChatWidgetThreadShell = Pick<
  EnvironmentThreadShell,
  | "title"
  | "branch"
  | "modelSelection"
  | "latestRun"
  | "runtime"
  | "hasPendingApprovals"
  | "hasPendingUserInput"
  | "pendingSubagentRequest"
  | "pendingGuestMessageCount"
  | "blockedOnThreadWait"
  | "connectionPhase"
  | "remoteWorking"
  | "pendingBackgroundTasks"
>;

/**
 * Mirrors the window title's reading: a guest waiting does not hide the agent's work, and a
 * thread whose machine is out of reach reports nothing it cannot confirm.
 */
export function chatWidgetThreadStatus(thread: ChatWidgetThreadShell): ChatWidgetThreadStatus {
  if (resolveThreadConnectionStatus(thread) !== null) return "idle";
  switch (resolveThreadListStatus({ ...thread, pendingGuestMessageCount: 0 })) {
    case "approval":
    case "input":
    case "action":
      return "waiting";
    case "preparing":
    case "working":
      return "running";
    case "waiting":
      // Waiting on a child thread is still this turn.
      return thread.runtime?.status === "running" ? "running" : "idle";
    case "failed":
    case "limited":
      return "error";
    default:
      return "idle";
  }
}

/** A user-chosen name, unless it looks like an email address. */
function publicName(name: string | null | undefined): string | null {
  const trimmed = name?.trim();
  return trimmed && !trimmed.includes("@") ? trimmed : null;
}

function driverLabel(driver: ServerProvider["driver"]): string {
  return getProviderClient(driver)?.label ?? driver;
}

/** Names an account without its label, which is often the login's email address. */
export function chatWidgetAccountName(
  account: Pick<UsageLimitsReport["accounts"][number], "displayName" | "driver">,
): string {
  return publicName(account.displayName) ?? driverLabel(account.driver);
}

export function chatWidgetThreadProviderInstanceId(thread: ChatWidgetThreadShell) {
  return thread.runtime?.providerInstanceId ?? thread.modelSelection.instanceId;
}

export function buildChatWidgetThread(
  thread: ChatWidgetThreadShell,
  providers: ReadonlyArray<ServerProvider>,
): NonNullable<ChatWidgetSnapshot["thread"]> {
  const status = chatWidgetThreadStatus(thread);
  const instanceId = chatWidgetThreadProviderInstanceId(thread);
  const provider = providers.find((entry) => entry.instanceId === instanceId) ?? null;
  const slug = thread.modelSelection.model;
  const model = provider?.models.find((entry) => entry.slug === slug);
  return {
    title: thread.title,
    status,
    provider:
      publicName(provider?.displayName) ??
      publicName(thread.runtime?.providerName) ??
      (provider === null ? null : driverLabel(provider.driver)),
    model: model
      ? getTriggerDisplayModelName(model, provider?.driver)
      : slug
        ? formatModelSlugName(slug)
        : null,
    branch: thread.branch,
    turnStartedAt: status === "idle" ? null : resolveThreadWorkingStartedAt(thread),
  };
}

/** Widgets are untrusted pages, so account labels never reach them. */
export function buildChatWidgetUsage(
  report: UsageLimitsReport | null,
): ChatWidgetSnapshot["usage"] {
  if (report === null) return [];
  const readable = report.accounts.filter((account) => limitsNotice(account.limits) === null);
  return readable.flatMap((account) => {
    const prefix = readable.length > 1 ? `${chatWidgetAccountName(account)} · ` : "";
    return account.limits.windows.map((window) => ({
      label: `${prefix}${window.label}`,
      usedPercent: Number.isFinite(window.usedPercent) ? window.usedPercent : null,
      resetsAt: window.resetsAt ?? null,
    }));
  });
}

export function countChatWidgetActivity(
  threads: ReadonlyArray<ChatWidgetThreadShell>,
): ChatWidgetSnapshot["activity"] {
  let running = 0;
  let waiting = 0;
  for (const thread of threads) {
    const status = chatWidgetThreadStatus(thread);
    if (status === "running") running += 1;
    else if (status === "waiting") waiting += 1;
  }
  return { running, waiting };
}

export function sameChatWidgetActivity(
  left: ChatWidgetSnapshot["activity"],
  right: ChatWidgetSnapshot["activity"],
): boolean {
  return left.running === right.running && left.waiting === right.waiting;
}

/** Snapshots are small plain JSON, posted to frames only when this says they changed. */
export function sameChatWidgetJson(left: unknown, right: unknown): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}
