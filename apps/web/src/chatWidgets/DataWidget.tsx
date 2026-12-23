import type {
  ChatWidgetSnapshot,
  ChatWidgetView,
  ChatWidgetViewLeaf,
  ChatWidgetViewLine,
  ChatWidgetViewTone,
} from "@t3tools/contracts/chatWidget";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";

import { cn } from "../lib/utils";
import { textDirection } from "../textDirection";
import { ChatWidgetCard } from "./ChatWidgetCard";
import {
  CHAT_WIDGET_STATUS_DOT,
  ChatWidgetElapsed,
  useChatWidgetStatusLabel,
} from "./chatWidgetStatus";
import {
  type ChatWidgetViewItem,
  chatWidgetViewPercent,
  fillChatWidgetViewText,
} from "./chatWidgetView.logic";

const TEXT_TONE: Record<Exclude<ChatWidgetViewTone, "status">, string> = {
  default: "text-foreground",
  muted: "text-muted-foreground",
  primary: "text-primary",
  warning: "text-warning",
  destructive: "text-destructive",
};
const FILL_TONE: Record<Exclude<ChatWidgetViewTone, "status">, string> = {
  default: "bg-foreground",
  muted: "bg-muted-foreground/40",
  primary: "bg-primary",
  warning: "bg-warning",
  destructive: "bg-destructive",
};
const STATUS_TEXT = {
  idle: TEXT_TONE.muted,
  running: TEXT_TONE.primary,
  waiting: TEXT_TONE.warning,
  error: TEXT_TONE.destructive,
};

interface ViewData {
  readonly snapshot: ChatWidgetSnapshot;
  readonly threadRef: ScopedThreadRef | null;
  readonly statusLabel: string;
  readonly item: ChatWidgetViewItem | null;
}

function Leaf({ leaf, data }: { readonly leaf: ChatWidgetViewLeaf; readonly data: ViewData }) {
  const { snapshot, threadRef, statusLabel, item } = data;
  const status = snapshot.thread?.status ?? "idle";
  const fill = (text: string) => fillChatWidgetViewText(text, snapshot, item, statusLabel);
  const background = (tone: ChatWidgetViewTone) =>
    tone === "status" ? CHAT_WIDGET_STATUS_DOT[status] : FILL_TONE[tone];
  switch (leaf.type) {
    case "text": {
      const text = fill(leaf.text) ?? (leaf.fallback === undefined ? null : fill(leaf.fallback));
      if (text === null) return null;
      const tone = leaf.tone ?? "default";
      return (
        <span
          dir={textDirection(text)}
          className={cn(
            "min-w-0 truncate tabular-nums",
            leaf.size === "large" && "font-medium text-2xl leading-none",
            leaf.mono === true && "font-mono",
            leaf.grow === true && "flex-1",
            tone === "status" ? STATUS_TEXT[status] : TEXT_TONE[tone],
          )}
        >
          {text}
        </span>
      );
    }
    case "stat": {
      const value = fill(leaf.value);
      if (value === null) return null;
      return (
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-medium text-2xl text-foreground tabular-nums leading-none">
            {value}
          </span>
          <span className="truncate text-muted-foreground">{fill(leaf.label)}</span>
        </div>
      );
    }
    case "dot":
      return (
        <span
          aria-hidden
          className={cn("size-1.5 shrink-0 rounded-full", background(leaf.tone ?? "status"))}
        />
      );
    case "bar": {
      const percent = chatWidgetViewPercent(leaf.percent, item);
      if (percent === null) return null;
      return (
        <div aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full", background(leaf.tone ?? "primary"))}
            style={{ width: `${percent}%` }}
          />
        </div>
      );
    }
    case "elapsed": {
      const startedAt = snapshot.thread?.turnStartedAt ?? null;
      if (startedAt === null || threadRef === null) return null;
      return <ChatWidgetElapsed environmentId={threadRef.environmentId} startedAt={startedAt} />;
    }
  }
}

function Lines({
  lines,
  data,
}: {
  readonly lines: ReadonlyArray<ChatWidgetViewLine>;
  readonly data: ViewData;
}) {
  return lines.map((line, index) =>
    line.type === "row" ? (
      // oxlint-disable-next-line react/no-array-index-key -- a view's lines never reorder; an edited file is a new revision and a new mount
      <div key={index} className="flex min-w-0 items-center gap-1.5 empty:hidden">
        <Lines lines={line.children} data={data} />
      </div>
    ) : (
      // oxlint-disable-next-line react/no-array-index-key -- as above
      <Leaf key={index} leaf={line} data={data} />
    ),
  );
}

/** A `.json` widget: a fixed set of elements drawn here, so it costs no frame, script or fetch. */
export default function DataWidget({
  name,
  view,
  snapshot,
  threadRef,
}: {
  readonly name: string;
  readonly view: ChatWidgetView;
  readonly snapshot: ChatWidgetSnapshot;
  readonly threadRef: ScopedThreadRef | null;
}) {
  const statusLabel = useChatWidgetStatusLabel(snapshot.thread?.status ?? "idle");
  const data = { snapshot, threadRef, statusLabel, item: null };
  return (
    <ChatWidgetCard aria-label={name}>
      {view.map((block, index) => {
        const key = `${index}:${block.type}`;
        if (block.type === "divider") return <hr key={key} className="my-1 border-border" />;
        if (block.type !== "usage") return <Lines key={key} lines={[block]} data={data} />;
        return snapshot.usage.map((item, itemIndex) => (
          // oxlint-disable-next-line react/no-array-index-key -- two accounts can share a label
          <div key={`${key}:${itemIndex}:${item.label}`} className="flex min-w-0 flex-col gap-1">
            <Lines lines={block.children} data={{ ...data, item }} />
          </div>
        ));
      })}
    </ChatWidgetCard>
  );
}
