import {
  BuiltInChatWidgetId,
  type ChatWidgetLayout,
  type ChatWidgetRef,
  type ChatWidgetSnapshot,
} from "@t3tools/contracts/chatWidget";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ClientSettings } from "@t3tools/contracts/settings";
import * as Schema from "effect/Schema";
import { lazy, Suspense, use, useState } from "react";

import { builtInChatWidgets } from "~/chatWidgets/builtInWidgets";
import { useChatWidgetSnapshot } from "~/chatWidgets/chatWidgetSnapshot";
import { useEnvironmentWidgets } from "~/chatWidgets/environmentWidgets";
import { useClientSettings } from "~/hooks/useSettings";
import { cn } from "~/lib/utils";
import { HiddenThreadContext } from "./backgroundThread";
import type { resolveChatCanvasModel } from "./canvasStore";
import { ChatWidgetFrame } from "./ChatWidgetFrame";
import {
  resolveChatWidgetSlots,
  type ChatWidgetSlotRect,
  type ChatWidgetSlotRects,
} from "./chatWidgetSlots";

const DataWidget = lazy(() => import("~/chatWidgets/DataWidget"));

const selectChatWidgetLayout = (settings: ClientSettings) => settings.chatWidgetLayout;
const isBuiltInChatWidgetId = Schema.is(BuiltInChatWidgetId);
const BUILT_IN_PREFIX = "builtin:";
const CUSTOM_PREFIX = "custom:";
const SIDES = ["left", "right"] as const;
const NO_SLOTS: ChatWidgetSlotRects = { left: null, right: null };

interface ChatWidgetGuttersProps {
  threadRef: ScopedThreadRef | null;
  model: ReturnType<typeof resolveChatCanvasModel>;
  timelineGutter: number;
  findBar: { readonly left: number; readonly right: number; readonly bottom: number } | null;
  detailsCardOpen: boolean;
}

/** Widgets in the free columns beside the chat. With none placed it renders and reads nothing else. */
export function ChatWidgetGutters(props: ChatWidgetGuttersProps) {
  const widgetLayout = useClientSettings(selectChatWidgetLayout);
  if (widgetLayout.left.length === 0 && widgetLayout.right.length === 0) return null;
  return <ChatWidgetColumns {...props} widgetLayout={widgetLayout} />;
}

const sameRect = (a: ChatWidgetSlotRect | null, b: ChatWidgetSlotRect | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height);

const hasCustomWidget = (refs: ReadonlyArray<ChatWidgetRef>) =>
  refs.some((ref) => ref.startsWith(CUSTOM_PREFIX));

function ChatWidgetColumns({
  threadRef,
  model,
  timelineGutter,
  findBar,
  detailsCardOpen,
  widgetLayout,
}: ChatWidgetGuttersProps & { widgetLayout: ChatWidgetLayout }) {
  // A thread kept mounted under Settings or Usage is laid out but covered.
  const hiddenThread = use(HiddenThreadContext);
  const slots = hiddenThread
    ? NO_SLOTS
    : resolveChatWidgetSlots({
        container: model.container,
        layout: model.layout,
        timelineGutter,
        findBar,
        detailsCard: detailsCardOpen
          ? model.preferredDetailsCard
            ? { left: model.preferredDetailsCard.x }
            : "reserved"
          : null,
      });
  // A column that loses its room stays mounted where it last was, hidden, so its frames keep their
  // state while the details card, a preview or a thread switch takes the space for a while.
  const [shownRects, setShownRects] = useState<ChatWidgetSlotRects>(slots);
  const nextShownRects = {
    left: slots.left ?? shownRects.left,
    right: slots.right ?? shownRects.right,
  };
  if (
    !sameRect(nextShownRects.left, shownRects.left) ||
    !sameRect(nextShownRects.right, shownRects.right)
  ) {
    setShownRects(nextShownRects);
  }
  const customWidgetShown =
    (slots.left !== null && hasCustomWidget(widgetLayout.left)) ||
    (slots.right !== null && hasCustomWidget(widgetLayout.right));
  const snapshot = useChatWidgetSnapshot(threadRef, customWidgetShown);
  return SIDES.map((side) => {
    const rect = nextShownRects[side];
    const refs = widgetLayout[side];
    const shown = slots[side] !== null;
    if (rect === null || refs.length === 0 || (!shown && !hasCustomWidget(refs))) return null;
    return (
      <div
        key={side}
        data-chat-widget-slot={side}
        aria-hidden={shown ? undefined : true}
        className={cn(
          "pointer-events-none absolute flex flex-col gap-3 overflow-y-auto overscroll-contain",
          !shown && "invisible",
        )}
        style={{ left: rect.left, top: rect.top, width: rect.width, maxHeight: rect.height }}
      >
        {refs.map((ref, index) => (
          <ChatWidget
            // oxlint-disable-next-line react/no-array-index-key -- refs can repeat, and moving an iframe's node reloads it, which the frame would take for the widget navigating itself; a fresh mount is clean
            key={`${index}:${ref}`}
            widgetRef={ref}
            threadRef={threadRef}
            snapshot={snapshot}
            shown={shown}
          />
        ))}
      </div>
    );
  });
}

function ChatWidget({
  widgetRef,
  threadRef,
  snapshot,
  shown,
}: {
  widgetRef: ChatWidgetRef;
  threadRef: ScopedThreadRef | null;
  snapshot: ChatWidgetSnapshot | null;
  shown: boolean;
}) {
  if (widgetRef.startsWith(CUSTOM_PREFIX)) {
    return (
      <CustomChatWidget
        id={widgetRef.slice(CUSTOM_PREFIX.length)}
        threadRef={threadRef}
        snapshot={snapshot}
        shown={shown}
      />
    );
  }
  const id = widgetRef.slice(BUILT_IN_PREFIX.length);
  if (!shown || !isBuiltInChatWidgetId(id)) return null;
  const { Component } = builtInChatWidgets[id];
  return (
    <div className="shrink-0">
      <Suspense fallback={null}>
        <Component threadRef={threadRef} />
      </Suspense>
    </div>
  );
}

function CustomChatWidget({
  id,
  threadRef,
  snapshot,
  shown,
}: {
  id: string;
  threadRef: ScopedThreadRef | null;
  snapshot: ChatWidgetSnapshot | null;
  shown: boolean;
}) {
  const widget = useEnvironmentWidgets().find((candidate) => candidate.id === id);
  if (widget === undefined) return null;
  if (widget.view !== undefined) {
    if (!shown || snapshot === null) return null;
    return (
      <div className="shrink-0">
        <Suspense fallback={null}>
          <DataWidget
            key={widget.revision}
            name={widget.name}
            view={widget.view}
            snapshot={snapshot}
            threadRef={threadRef}
          />
        </Suspense>
      </div>
    );
  }
  return (
    <div
      className={cn(
        "shrink-0 overflow-hidden rounded-lg border bg-card",
        widget.interactive === true && "pointer-events-auto",
      )}
    >
      <ChatWidgetFrame widget={widget} snapshot={snapshot} slotVisible={shown} />
    </div>
  );
}
