import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { createContext } from "react";
import { createStore } from "zustand";

import type { ChatWidgetSlotRect, ChatWidgetSlotRects } from "./chatWidgetSlots";

interface ChatWidgetPlacement {
  /** The chat canvas the widgets sit beside; null while the window shows no chat. */
  readonly canvas: HTMLElement | null;
  readonly threadRef: ScopedThreadRef | null;
  /** The free columns in window coordinates; null hides that column. */
  readonly slots: ChatWidgetSlotRects;
  /** Where each column last was, so one that loses its room stays laid out and keeps its frames. */
  readonly lastSlots: ChatWidgetSlotRects;
}

const NO_SLOTS: ChatWidgetSlotRects = { left: null, right: null };

const sameRect = (a: ChatWidgetSlotRect | null, b: ChatWidgetSlotRect | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height);

const sameThread = (a: ScopedThreadRef | null, b: ScopedThreadRef | null) =>
  a === b || (a !== null && b !== null && scopedThreadKey(a) === scopedThreadKey(b));

/** One per window: the chat in it says where widgets fit, and the window's widget host draws them. */
export const createChatWidgetPlacementStore = () =>
  createStore<ChatWidgetPlacement>()(() => ({
    canvas: null,
    threadRef: null,
    slots: NO_SLOTS,
    lastSlots: NO_SLOTS,
  }));

export type ChatWidgetPlacementStore = ReturnType<typeof createChatWidgetPlacementStore>;

export const ChatWidgetPlacementContext = createContext<ChatWidgetPlacementStore | null>(null);

export function placeChatWidgets(
  store: ChatWidgetPlacementStore,
  next: Pick<ChatWidgetPlacement, "canvas" | "threadRef" | "slots">,
): void {
  const current = store.getState();
  if (
    current.canvas === next.canvas &&
    sameThread(current.threadRef, next.threadRef) &&
    sameRect(current.slots.left, next.slots.left) &&
    sameRect(current.slots.right, next.slots.right)
  ) {
    return;
  }
  store.setState({
    ...next,
    lastSlots: {
      left: next.slots.left ?? current.lastSlots.left,
      right: next.slots.right ?? current.lastSlots.right,
    },
  });
}

/** Hides the widgets once `canvas` is gone, unless another chat took its place meanwhile. */
export function releaseChatWidgets(store: ChatWidgetPlacementStore, canvas: HTMLElement): void {
  if (store.getState().canvas === canvas) store.setState({ canvas: null, slots: NO_SLOTS });
}
