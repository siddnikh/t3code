import { describe, expect, it } from "vite-plus/test";

import { resolveChatWidgetSlots } from "./chatWidgetSlots";

const container = { width: 1600, height: 900 };
const centered = { left: 416, width: 768 };
const shifted = { left: 300, width: 768 };
const base = {
  container,
  layout: { chat: centered, htmlPreview: centered, frame: null },
  timelineGutter: 0,
  findBar: null,
  detailsCard: null,
} satisfies Parameters<typeof resolveChatWidgetSlots>[0];

describe("resolveChatWidgetSlots", () => {
  it.each([
    [
      "fills both gutters, capped and clear of the minimap",
      base,
      {
        left: { left: 72, top: 12, width: 320, height: 876 },
        right: { left: 1238, top: 12, width: 320, height: 876 },
      },
    ],
    [
      "follows a chat lane shifted by its insets",
      { ...base, layout: { ...base.layout, chat: shifted, htmlPreview: shifted } },
      {
        left: { left: 72, top: 12, width: 204, height: 876 },
        right: { left: 1180, top: 12, width: 320, height: 876 },
      },
    ],
    [
      "yields to the wide HTML preview lane",
      { ...base, layout: { ...base.layout, htmlPreview: { left: 200, width: 1200 } } },
      { left: null, right: null },
    ],
    [
      "stops short of the scrollbar and an open details card",
      { ...base, timelineGutter: 4, detailsCard: { left: 1400 } },
      { left: { left: 72, top: 12, width: 320, height: 876 }, right: null },
    ],
    [
      "keeps the right gutter free while the details card waits for a transition",
      { ...base, detailsCard: "reserved" as const },
      { left: { left: 72, top: 12, width: 320, height: 876 }, right: null },
    ],
    [
      "drops below the find bar and above a mini player in its gutter",
      {
        ...base,
        findBar: { left: 1300, right: 1588, bottom: 60 },
        layout: { ...base.layout, frame: { x: 1220, y: 600, width: 360, height: 288 } },
      },
      {
        left: { left: 72, top: 12, width: 320, height: 876 },
        right: { left: 1238, top: 72, width: 320, height: 516 },
      },
    ],
    [
      "shows nothing before the canvas is measured",
      { ...base, container: { width: 0, height: 0 } },
      { left: null, right: null },
    ],
  ])("%s", (_name, input, expected) => {
    expect(resolveChatWidgetSlots(input)).toEqual(expected);
  });
});
