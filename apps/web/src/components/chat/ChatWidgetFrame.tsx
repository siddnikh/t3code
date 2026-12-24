import {
  CHAT_WIDGET_MAX_HEIGHT,
  CHAT_WIDGET_MIN_HEIGHT,
  ChatWidgetFrameMessage,
  type ChatWidgetHostMessage,
  type ChatWidgetSnapshot,
  type EnvironmentWidget,
} from "@t3tools/contracts/chatWidget";
import { buildChatWidgetDocument } from "@t3tools/shared/chatWidgetDocument";
import * as Schema from "effect/Schema";
import { T } from "gt-react";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";

import { useEnvironmentWidgetHtml } from "~/chatWidgets/environmentWidgets";
import { subscribeDesktopWindowHidden, windowShown } from "~/lib/visibleClock";

const isFrameMessage = Schema.is(ChatWidgetFrameMessage);

// A widget without controls redraws from its next snapshot, so a long-hidden one can be unloaded.
const UNLOAD_HIDDEN_AFTER_MS = 5 * 60_000;

/** Runs `callback` once the page is idle, so frames never compete with the thread's first paint. */
function whenIdle(view: Window, callback: () => void): () => void {
  if (typeof view.requestIdleCallback !== "function") {
    const timer = view.setTimeout(callback, 200);
    return () => view.clearTimeout(timer);
  }
  const handle = view.requestIdleCallback(callback, { timeout: 2_000 });
  return () => view.cancelIdleCallback(handle);
}

const clampHeight = (height: number) =>
  Number.isFinite(height)
    ? Math.round(Math.min(CHAT_WIDGET_MAX_HEIGHT, Math.max(CHAT_WIDGET_MIN_HEIGHT, height)))
    : CHAT_WIDGET_MIN_HEIGHT;

/**
 * One HTML widget. Its frame is made the first time the widget scrolls into a shown slot, and
 * torn down if the widget's document unloads, as when it tries to navigate itself.
 */
export function ChatWidgetFrame({
  widget,
  snapshot,
  slotVisible,
}: {
  widget: EnvironmentWidget;
  snapshot: ChatWidgetSnapshot | null;
  /** False while the slot is kept mounted but hidden, so its frame keeps its state. */
  slotVisible: boolean;
}) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const visible = slotVisible && inView && pageVisible;
  const [seen, setSeen] = useState(false);
  const [stoppedRevision, setStoppedRevision] = useState<string | null>(null);
  const stopped = stoppedRevision === widget.revision;
  // Asking only while visible also retries a failed download each time the widget comes back.
  const fetchedHtml = useEnvironmentWidgetHtml(seen && visible && !stopped ? widget : null);
  // The fetch can drop back to null (cache eviction, environment reconnect); the frame keeps its page.
  const [latched, setLatched] = useState<{ revision: string; html: string } | null>(null);
  if (fetchedHtml !== null && latched?.revision !== widget.revision) {
    setLatched({ revision: widget.revision, html: fetchedHtml });
  }
  const html = latched?.revision === widget.revision ? latched.html : fetchedHtml;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- observes whether the widget is on screen and its window is shown
  useEffect(() => {
    if (box === null) return;
    const ownerDocument = box.ownerDocument;
    const view = ownerDocument.defaultView ?? window;
    const observer = new view.IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      if (entry) setInView(entry.isIntersecting);
    });
    observer.observe(box);
    const onVisibilityChange = () => setPageVisible(windowShown(view));
    onVisibilityChange();
    ownerDocument.addEventListener("visibilitychange", onVisibilityChange);
    const stopDesktopHidden = subscribeDesktopWindowHidden(onVisibilityChange);
    return () => {
      observer.disconnect();
      ownerDocument.removeEventListener("visibilitychange", onVisibilityChange);
      stopDesktopHidden();
    };
  }, [box]);
  const interactive = widget.interactive === true;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- loads the frame at the page's next idle moment, and unloads it on a timer once hidden
  useEffect(() => {
    const view = box?.ownerDocument.defaultView;
    if (!view) return;
    if (visible) return seen ? undefined : whenIdle(view, () => setSeen(true));
    if (!seen || interactive) return;
    const timer = view.setTimeout(() => {
      setSeen(false);
      setLatched(null);
    }, UNLOAD_HIDDEN_AFTER_MS);
    return () => view.clearTimeout(timer);
  }, [box, visible, seen, interactive]);
  const placeholderHeight = widget.height ?? CHAT_WIDGET_MIN_HEIGHT;
  return (
    <div ref={setBox}>
      {stopped ? (
        <div className="px-3 py-2 text-muted-foreground text-xs">
          <T>Widget stopped</T>
        </div>
      ) : html === null ? (
        <div style={{ height: placeholderHeight }} />
      ) : (
        <ChatWidgetDocument
          key={widget.revision}
          html={html}
          title={widget.name}
          fixedHeight={widget.height}
          snapshot={snapshot}
          visible={visible}
          onStop={() => setStoppedRevision(widget.revision)}
        />
      )}
    </div>
  );
}

export function ChatWidgetDocument(props: {
  html: string;
  title: string;
  fixedHeight: number | undefined;
  snapshot: ChatWidgetSnapshot | null;
  visible: boolean;
  onStop: () => void;
}) {
  // A new srcdoc would load a second document, which reads as the widget navigating itself.
  const [srcDoc] = useState(() => buildChatWidgetDocument(props.html));
  const frameRef = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const [port, setPort] = useState<MessagePort | null>(null);
  const [reportedHeight, setReportedHeight] = useState(CHAT_WIDGET_MIN_HEIGHT);
  const onFrameMessage = useEffectEvent((event: MessageEvent) => {
    const message: unknown = event.data;
    if (!isFrameMessage(message)) return;
    if (message.type === "t3-widget:resize") {
      if (props.fixedHeight === undefined) setReportedHeight(clampHeight(message.height));
      return;
    }
    const offered = event.ports[0];
    if (offered === undefined) return;
    if (ready.current) {
      offered.close();
      props.onStop();
      return;
    }
    ready.current = true;
    setPort(offered);
  });
  // Attached at commit: the document can report before passive effects run.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- listens for the widget frame's own messages on the window that shows it
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (frame === null) return;
    const view = frame.ownerDocument.defaultView ?? window;
    const onMessage = (event: MessageEvent) => {
      if (event.source === frame.contentWindow) onFrameMessage(event);
    };
    view.addEventListener("message", onMessage);
    return () => view.removeEventListener("message", onMessage);
  }, []);
  const onPortMessage = useEffectEvent((event: MessageEvent) => {
    const message: unknown = event.data;
    if (
      typeof message === "object" &&
      message !== null &&
      Reflect.get(message, "type") === "t3-widget:closed"
    ) {
      props.onStop();
    }
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- listens on the widget document's port, which reports when that document unloads, and closes it with the frame
  useEffect(() => {
    if (port === null) return;
    const onMessage = (event: MessageEvent) => onPortMessage(event);
    port.addEventListener("message", onMessage);
    port.start();
    return () => {
      port.removeEventListener("message", onMessage);
      port.close();
    };
  }, [port]);
  const sentSnapshot = useRef<ChatWidgetSnapshot | null>(null);
  // Declared before the visibility message, so a widget shown again is current when it resumes.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- pushes each new snapshot to the sandboxed widget, holding them back while it is unseen
  useEffect(() => {
    if (port === null || props.snapshot === null || props.snapshot === sentSnapshot.current) return;
    if (!props.visible && sentSnapshot.current !== null) return;
    sentSnapshot.current = props.snapshot;
    const message: ChatWidgetHostMessage = { type: "t3-widget:snapshot", snapshot: props.snapshot };
    port.postMessage(message);
  }, [port, props.snapshot, props.visible]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tells the sandboxed widget when it can pause its timers
  useEffect(() => {
    if (port === null) return;
    const message: ChatWidgetHostMessage = { type: "t3-widget:visibility", visible: props.visible };
    port.postMessage(message);
  }, [port, props.visible]);
  return (
    <iframe
      ref={frameRef}
      srcDoc={srcDoc}
      title={props.title}
      // Scripts only: an opaque origin with no forms, popups or top navigation.
      sandbox="allow-scripts"
      className="block w-full border-0 scheme-light"
      style={{ height: props.fixedHeight ?? reportedHeight }}
    />
  );
}
