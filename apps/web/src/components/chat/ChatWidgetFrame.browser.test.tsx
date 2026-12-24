import type { ChatWidgetSnapshot } from "@t3tools/contracts/chatWidget";
import { describe, expect, it, vi } from "vite-plus/test";

import { render } from "../../../test/render";
import { ChatWidgetDocument } from "./ChatWidgetFrame";

// The height shows both the latest snapshot and how many have arrived.
const SIZED = `<script>let received = 0;
t3widget.onSnapshot((snapshot) => {
  received += 1;
  document.body.style.height = snapshot.activity.running * 100 + received + "px";
});</script>`;
const NAVIGATES = `<script>location.href = "data:text/html,<p>elsewhere</p>";</script>`;

const snapshot = (running: number): ChatWidgetSnapshot => ({
  version: 1,
  appearance: "light",
  palette: {},
  thread: null,
  usage: [],
  activity: { running, waiting: 0 },
});

describe("ChatWidgetDocument", () => {
  it("sends a widget snapshots only while it is seen, and follows its height without reloading it", async () => {
    const onStop = vi.fn();
    const document = (running: number, visible: boolean) => (
      <ChatWidgetDocument
        html={SIZED}
        title="Probe"
        fixedHeight={undefined}
        snapshot={snapshot(running)}
        visible={visible}
        onStop={onStop}
      />
    );
    await using screen = await render(document(2, true), {
      router: false, // The frame reads no route.
    });
    const frame = screen.container.querySelector("iframe");
    expect(frame?.getAttribute("sandbox")).toBe("allow-scripts");
    await vi.waitFor(() => expect(frame?.style.height).toBe("201px"));
    await screen.rerender(document(3, false));
    await screen.rerender(document(4, false));
    await screen.rerender(document(4, true));
    // Only the latest of the two held back arrives.
    await vi.waitFor(() => expect(frame?.style.height).toBe("402px"));
    expect(screen.container.querySelector("iframe")).toBe(frame);
    expect(onStop).not.toHaveBeenCalled();
  });

  it("stops a widget that tries to navigate itself", async () => {
    const onStop = vi.fn();
    await using _screen = await render(
      <ChatWidgetDocument
        html={NAVIGATES}
        title="Probe"
        fixedHeight={undefined}
        snapshot={snapshot(1)}
        visible
        onStop={onStop}
      />,
      { router: false }, // The frame reads no route.
    );
    await vi.waitFor(() => expect(onStop).toHaveBeenCalled(), { timeout: 5_000 });
  });
});
