import { CHAT_WIDGET_MIN_HEIGHT } from "@t3tools/contracts/chatWidget";
import type { PreviewMiniPlayerFrame } from "../preview/previewMiniPlayerLayout";

export interface ChatWidgetSlotRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface ChatWidgetSlotRects {
  readonly left: ChatWidgetSlotRect | null;
  readonly right: ChatWidgetSlotRect | null;
}

interface Lane {
  readonly left: number;
  readonly width: number;
}

const GAP = 12;
const CHAT_MARGIN = 24;
const CHAT_WIDGET_SLOT_MIN_WIDTH = 200;
const CHAT_WIDGET_SLOT_MAX_WIDTH = 320;
// TimelineMinimap's hit area along the canvas's start edge (w-18).
const TIMELINE_MINIMAP_STRIP = 72;

const NO_SLOTS: ChatWidgetSlotRects = { left: null, right: null };

/**
 * The free columns beside the chat. Widgets yield to everything else on the canvas: the chat
 * lane and the wide HTML preview lane, the inline details card, the preview mini player, the find
 * bar, the timeline minimap and the scrollbar.
 */
export function resolveChatWidgetSlots({
  container,
  layout,
  timelineGutter,
  findBar,
  detailsCard,
}: {
  container: { readonly width: number; readonly height: number };
  layout: {
    readonly chat: Lane;
    readonly htmlPreview: Lane;
    readonly frame: PreviewMiniPlayerFrame | null;
  };
  timelineGutter: number;
  findBar: { readonly left: number; readonly right: number; readonly bottom: number } | null;
  /**
   * The open inline details card. "reserved" while it waits out a panel transition with no
   * settled position yet.
   */
  detailsCard: { readonly left: number } | "reserved" | null;
}): ChatWidgetSlotRects {
  if (container.width <= 0 || container.height <= 0) return NO_SLOTS;
  const { chat, htmlPreview, frame } = layout;
  const coreLeft = Math.min(chat.left, htmlPreview.left);
  const coreRight = Math.max(chat.left + chat.width, htmlPreview.left + htmlPreview.width);
  let endEdge = container.width - timelineGutter * 2 - GAP;
  if (detailsCard !== null && detailsCard !== "reserved") {
    endEdge = Math.min(endEdge, detailsCard.left - GAP);
  }
  const measuredFindBar =
    findBar && (findBar.left !== 0 || findBar.right !== 0 || findBar.bottom !== 0) ? findBar : null;
  const resolve = (start: number, end: number): ChatWidgetSlotRect | null => {
    let top = GAP;
    if (measuredFindBar && measuredFindBar.left < end && measuredFindBar.right > start) {
      top = Math.max(top, measuredFindBar.bottom + GAP);
    }
    const bottom = container.height - GAP;
    const candidates: Array<{ start: number; end: number; top: number; bottom: number }> = [];
    if (frame && frame.x < end && frame.x + frame.width > start) {
      candidates.push(
        { start, end: frame.x - GAP, top, bottom },
        { start: frame.x + frame.width + GAP, end, top, bottom },
        { start, end, top, bottom: frame.y - GAP },
        { start, end, top: Math.max(top, frame.y + frame.height + GAP), bottom },
      );
    } else {
      candidates.push({ start, end, top, bottom });
    }
    let best: ChatWidgetSlotRect | null = null;
    for (const candidate of candidates) {
      const width = candidate.end - candidate.start;
      const height = candidate.bottom - candidate.top;
      if (width < CHAT_WIDGET_SLOT_MIN_WIDTH || height < CHAT_WIDGET_MIN_HEIGHT) continue;
      const shownWidth = Math.min(width, CHAT_WIDGET_SLOT_MAX_WIDTH);
      if (best && best.width * best.height >= Math.floor(shownWidth) * Math.floor(height)) continue;
      best = {
        left: Math.round(candidate.start + (width - shownWidth) / 2),
        top: Math.round(candidate.top),
        width: Math.floor(shownWidth),
        height: Math.floor(height),
      };
    }
    return best;
  };
  return {
    left: resolve(TIMELINE_MINIMAP_STRIP, coreLeft - CHAT_MARGIN),
    right: detailsCard === "reserved" ? null : resolve(coreRight + CHAT_MARGIN, endEdge),
  };
}
