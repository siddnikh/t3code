import type { ChatWidgetSnapshot, ChatWidgetViewValue } from "@t3tools/contracts/chatWidget";

export type ChatWidgetViewItem = ChatWidgetSnapshot["usage"][number];

function readValue(
  name: ChatWidgetViewValue,
  snapshot: ChatWidgetSnapshot,
  item: ChatWidgetViewItem | null,
  statusLabel: string,
): string | number | null {
  switch (name) {
    case "thread.title":
      return snapshot.thread?.title ?? null;
    case "thread.status":
      return snapshot.thread === null ? null : statusLabel;
    case "thread.provider":
      return snapshot.thread?.provider ?? null;
    case "thread.model":
      return snapshot.thread?.model ?? null;
    case "thread.branch":
      return snapshot.thread?.branch ?? null;
    case "activity.running":
      return snapshot.activity.running;
    case "activity.waiting":
      return snapshot.activity.waiting;
    case "item.label":
      return item?.label ?? null;
    case "item.usedPercent":
    case "item.leftPercent":
      return chatWidgetViewPercent(name, item);
  }
}

export function chatWidgetViewPercent(
  name: "item.usedPercent" | "item.leftPercent",
  item: ChatWidgetViewItem | null,
): number | null {
  if (item === null || item.usedPercent === null) return null;
  const used = Math.min(100, Math.max(0, Math.round(item.usedPercent)));
  return name === "item.usedPercent" ? used : 100 - used;
}

/** Fills in a view's text, or null when a value it names is missing. */
export function fillChatWidgetViewText(
  text: string,
  snapshot: ChatWidgetSnapshot,
  item: ChatWidgetViewItem | null,
  statusLabel: string,
): string | null {
  let missing = false;
  // One pass, so a thread title that itself contains `{...}` is left alone.
  const filled = text.replace(/\{([^{}]+)\}/g, (_, name: string) => {
    const value = readValue(name as ChatWidgetViewValue, snapshot, item, statusLabel);
    if (value === null) missing = true;
    return String(value);
  });
  return missing ? null : filled;
}
