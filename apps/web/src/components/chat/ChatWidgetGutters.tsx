import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { use, useLayoutEffect, useRef } from "react";

import { useChatWidgetLayout } from "~/chatWidgets/useChatWidgetLayout";
import { HiddenThreadContext } from "./backgroundThread";
import type { ChatCanvasMeasurements, resolveChatCanvasModel } from "./canvasStore";
import {
  ChatWidgetPlacementContext,
  placeChatWidgets,
  releaseChatWidgets,
  type ChatWidgetPlacementStore,
} from "./chatWidgetPlacement";
import { resolveChatWidgetSlots, type ChatWidgetSlotRect } from "./chatWidgetSlots";

interface ChatWidgetGuttersProps {
  canvasRef: React.RefObject<HTMLElement | null>;
  threadRef: ScopedThreadRef | null;
  model: ReturnType<typeof resolveChatCanvasModel>;
  measurements: ChatCanvasMeasurements;
  detailsCardOpen: boolean;
}

/**
 * Tells the window's widget host which columns beside this chat are free. It draws nothing: the
 * chat can remount when another one opens, and the widgets must not.
 */
export function ChatWidgetGutters(props: ChatWidgetGuttersProps) {
  const store = use(ChatWidgetPlacementContext);
  const widgetLayout = useChatWidgetLayout();
  if (store === null || widgetLayout === null) return null;
  return <ChatWidgetSlotPublisher {...props} store={store} />;
}

function ChatWidgetSlotPublisher({
  store,
  canvasRef,
  threadRef,
  model,
  measurements,
  detailsCardOpen,
}: ChatWidgetGuttersProps & { store: ChatWidgetPlacementStore }) {
  // A thread kept mounted under Settings or Usage is laid out but covered.
  const hiddenThread = use(HiddenThreadContext);
  const placedCanvas = useRef<HTMLElement | null>(null);
  // A chat that just mounted has no size until its canvas measures, later in the same commit.
  const measured = measurements.width > 0 || measurements.height > 0;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- hands this chat's free columns to the widget host, which is mounted outside the chat
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || !measured) return;
    placedCanvas.current = canvas;
    const { origin } = measurements;
    const inWindow = (rect: ChatWidgetSlotRect | null) =>
      rect && { ...rect, left: rect.left + origin.left, top: rect.top + origin.top };
    const slots = hiddenThread
      ? null
      : resolveChatWidgetSlots({
          container: model.container,
          layout: model.layout,
          timelineGutter: measurements.timelineGutter,
          findBar: measurements.findBar,
          detailsCard: detailsCardOpen
            ? model.preferredDetailsCard
              ? { left: model.preferredDetailsCard.x }
              : "reserved"
            : null,
        });
    placeChatWidgets(store, {
      canvas,
      threadRef,
      slots: { left: inWindow(slots?.left ?? null), right: inWindow(slots?.right ?? null) },
    });
  }, [store, canvasRef, threadRef, model, measurements, measured, detailsCardOpen, hiddenThread]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- hides the widgets when this chat leaves the window
  useLayoutEffect(
    () => () => {
      const canvas = placedCanvas.current;
      // The chat replacing this one places the widgets before microtasks run, so they never blink.
      if (canvas !== null) queueMicrotask(() => releaseChatWidgets(store, canvas));
    },
    [store],
  );
  return null;
}
