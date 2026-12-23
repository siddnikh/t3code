import { useAtomValue } from "@effect/atom-react";
import {
  BuiltInChatWidgetId,
  type ChatWidgetLayout,
  type ChatWidgetRef,
  type ChatWidgetSlot,
  type ChatWidgetSnapshot,
} from "@t3tools/contracts/chatWidget";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import * as Schema from "effect/Schema";
import { useGT } from "gt-react";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type DragEvent as ReactDragEvent,
  type ReactNode,
} from "react";
import { useStore } from "zustand";

import { builtInChatWidgets } from "~/chatWidgets/builtInWidgets";
import { useChatWidgetSnapshot } from "~/chatWidgets/chatWidgetSnapshot";
import { useEnvironmentWidgets } from "~/chatWidgets/environmentWidgets";
import { useChatWidgetLayout } from "~/chatWidgets/useChatWidgetLayout";
import { cn } from "~/lib/utils";
import { localEnvironmentIdAtom } from "~/state/primaryEnvironment";
import { ChatWidgetFrame } from "./ChatWidgetFrame";
import {
  ChatWidgetPlacementContext,
  createChatWidgetPlacementStore,
  type ChatWidgetPlacementStore,
} from "./chatWidgetPlacement";
import type { ChatWidgetSlotRect } from "./chatWidgetSlots";

const DataWidget = lazy(() => import("~/chatWidgets/DataWidget"));

const isBuiltInChatWidgetId = Schema.is(BuiltInChatWidgetId);
const BUILT_IN_PREFIX = "builtin:";
const CUSTOM_PREFIX = "custom:";
const SIDES = ["left", "right"] as const;

const hasCustomWidget = (refs: ReadonlyArray<ChatWidgetRef>) =>
  refs.some((ref) => ref.startsWith(CUSTOM_PREFIX));

/**
 * Owns the widgets of one window, beside `children` and outside every chat: moving an iframe in
 * the document, or mounting it again with the next chat, would reload it. The window's chat only
 * says where they go.
 */
export function ChatWidgetHost({ children }: { children: ReactNode }) {
  const [store] = useState(createChatWidgetPlacementStore);
  const widgetLayout = useChatWidgetLayout();
  return (
    <ChatWidgetPlacementContext value={store}>
      {children}
      {widgetLayout === null ? null : (
        <ChatWidgetColumns store={store} widgetLayout={widgetLayout} />
      )}
    </ChatWidgetPlacementContext>
  );
}

function ChatWidgetColumns({
  store,
  widgetLayout,
}: {
  store: ChatWidgetPlacementStore;
  widgetLayout: ChatWidgetLayout;
}) {
  const { threadRef, slots, lastSlots } = useStore(store);
  const customWidgetShown =
    (slots.left !== null && hasCustomWidget(widgetLayout.left)) ||
    (slots.right !== null && hasCustomWidget(widgetLayout.right));
  const snapshot = useChatWidgetSnapshot(threadRef, customWidgetShown);
  return SIDES.map((side) => {
    const rect = lastSlots[side];
    const refs = widgetLayout[side];
    const shown = slots[side] !== null;
    if (rect === null || refs.length === 0 || (!shown && !hasCustomWidget(refs))) return null;
    return (
      <ChatWidgetColumn key={side} side={side} rect={rect} shown={shown} store={store}>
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
      </ChatWidgetColumn>
    );
  });
}

function ChatWidgetColumn({
  side,
  rect,
  shown,
  store,
  children,
}: {
  side: ChatWidgetSlot;
  rect: ChatWidgetSlotRect;
  shown: boolean;
  store: ChatWidgetPlacementStore;
  children: ReactNode;
}) {
  const gt = useGT();
  const columnRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  // Not a resize observer: the column is resized from the chat canvas's own resize callback, and
  // observing its size from there reports a ResizeObserver loop error.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- observes whether the stack is taller than its column
  useEffect(() => {
    const column = columnRef.current;
    const stack = stackRef.current;
    if (column === null || stack === null) return;
    const view = column.ownerDocument.defaultView ?? window;
    const observer = new view.IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (entry) setOverflows(entry.intersectionRatio < 1);
      },
      { root: column, threshold: 1 },
    );
    observer.observe(stack);
    return () => observer.disconnect();
  }, []);
  // A widget that takes the pointer covers the chat's drop target, and an unhandled file drop
  // makes the browser open the file.
  const forwardDrag = (event: ReactDragEvent) => {
    const forwarded = new DragEvent(event.type, event.nativeEvent);
    if (store.getState().canvas?.dispatchEvent(forwarded) === false) event.preventDefault();
  };
  return (
    <div
      ref={columnRef}
      data-chat-widget-slot={side}
      data-overflows={overflows || undefined}
      aria-hidden={shown ? undefined : true}
      {...(overflows
        ? {
            role: "region",
            "aria-label": gt`Chat widgets`,
            // Space scrolls the stack instead of typing into the composer.
            "aria-keyshortcuts": "Space Shift+Space",
            tabIndex: 0,
          }
        : {})}
      onDragEnter={forwardDrag}
      onDragOver={forwardDrag}
      onDragLeave={forwardDrag}
      onDrop={forwardDrag}
      className={cn(
        "group/chat-widgets pointer-events-none fixed overflow-y-auto overscroll-contain rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        !shown && "invisible",
      )}
      style={{ left: rect.left, top: rect.top, width: rect.width, maxHeight: rect.height }}
    >
      <div ref={stackRef} className="flex flex-col gap-3">
        {children}
      </div>
    </div>
  );
}

/** Takes the pointer only in a stack that scrolls; otherwise the wheel stays with the chat. */
function ChatWidgetBox({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("shrink-0 group-data-overflows/chat-widgets:pointer-events-auto", className)}
      {...props}
    />
  );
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
  const { Component, interactive } = builtInChatWidgets[id];
  return (
    <ChatWidgetBox className={interactive ? "pointer-events-auto" : undefined}>
      <Suspense fallback={null}>
        <Component threadRef={threadRef} />
      </Suspense>
    </ChatWidgetBox>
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
  const environmentId = useAtomValue(localEnvironmentIdAtom);
  const widget = useEnvironmentWidgets().find((candidate) => candidate.id === id);
  if (widget === undefined) return null;
  if (widget.view !== undefined) {
    if (!shown || snapshot === null) return null;
    return (
      <ChatWidgetBox>
        <Suspense fallback={null}>
          <DataWidget
            key={widget.revision}
            name={widget.name}
            view={widget.view}
            snapshot={snapshot}
            threadRef={threadRef}
          />
        </Suspense>
      </ChatWidgetBox>
    );
  }
  return (
    <ChatWidgetBox
      className={cn(
        "overflow-hidden rounded-lg border bg-card",
        widget.interactive === true ? "pointer-events-auto" : "*:pointer-events-none",
      )}
    >
      <ChatWidgetFrame
        key={environmentId}
        widget={widget}
        snapshot={snapshot}
        slotVisible={shown}
      />
    </ChatWidgetBox>
  );
}
