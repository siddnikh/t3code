import type { ChatWidgetView } from "@t3tools/contracts/chatWidget";
import { useGT } from "gt-react";

export type BundledViewWidgetId = "agent-pulse" | "limits";

// Values the view fills in, not copy.
const RUNNING = "{activity.running}";
const WAITING = "{activity.waiting}";
const TITLE = "{thread.title}";
const STATUS = "{thread.status}";
const MODEL = "{thread.model}";
const LABEL = "{item.label}";
const PERCENT = "{item.leftPercent}";

/**
 * The docs' example JSON widgets, shipped with the app so that no file has to be copied. Built
 * in code so their text is translated.
 */
export function useBundledWidgetView(id: BundledViewWidgetId): {
  readonly name: string;
  readonly view: ChatWidgetView;
} {
  const gt = useGT();
  const noThread = gt`No thread open`;
  if (id === "agent-pulse") {
    return {
      name: gt`Agent pulse`,
      view: [
        {
          type: "row",
          children: [
            { type: "stat", value: RUNNING, label: gt`Running` },
            { type: "stat", value: WAITING, label: gt`Waiting` },
          ],
        },
        { type: "divider" },
        {
          type: "row",
          children: [
            { type: "dot" },
            { type: "text", text: TITLE, fallback: noThread, grow: true },
            { type: "text", text: STATUS, tone: "muted" },
            { type: "elapsed" },
          ],
        },
      ],
    };
  }
  return {
    name: gt`Limits`,
    view: [
      { type: "text", text: MODEL, fallback: noThread, tone: "muted" },
      {
        type: "usage",
        children: [
          {
            type: "row",
            children: [
              { type: "text", text: LABEL, grow: true },
              // The placeholder goes in as a value so that translation leaves its braces alone.
              { type: "text", text: gt`${{ percent: PERCENT }}% left`, tone: "muted" },
            ],
          },
          { type: "bar", percent: "item.leftPercent" },
        ],
      },
    ],
  };
}
