import * as NodeVM from "node:vm";
import { describe, expect, it } from "vite-plus/test";

import {
  buildChatWidgetDocument,
  buildChatWidgetInnerDocument,
  CHAT_WIDGET_CONTENT_SECURITY_POLICY,
} from "./chatWidgetDocument.ts";

const policyMeta = `<meta http-equiv="Content-Security-Policy" content="${CHAT_WIDGET_CONTENT_SECURITY_POLICY}">`;

it("escapes the widget into a sandboxed frame under the shell's policy", () => {
  const html = `<p title="a&quot;b">"&amp;</p>`;
  const shell = buildChatWidgetDocument(html);
  expect(shell.startsWith(`<!doctype html>${policyMeta}`)).toBe(true);
  const srcdoc = /<iframe sandbox="allow-scripts" srcdoc="([^"]*)"><\/iframe>$/.exec(shell)![1]!;
  expect(srcdoc.replace(/&quot;/g, '"').replace(/&amp;/g, "&")).toBe(
    buildChatWidgetInnerDocument(html),
  );
});

describe("buildChatWidgetInnerDocument", () => {
  it.each([
    ["a fragment", "<p>hi</p><script>x()</script>"],
    ["a full document", "\uFEFF<!DOCTYPE html><html lang=en><head><script>x()</script></head>"],
    ["a decoy head in a comment", "<!-- <head> --><html><head><script>x()</script>"],
    [
      "a widget policy of its own",
      `<head><meta http-equiv="Content-Security-Policy" content="default-src *"><script>x()</script>`,
    ],
  ])("puts the policy ahead of %s", (_name, html) => {
    const document = buildChatWidgetInnerDocument(html);
    expect(document.startsWith(`<!doctype html>${policyMeta}`)).toBe(true);
    const authorStart = document.indexOf("</script>") + "</script>".length;
    expect(document.slice(authorStart)).toBe(html.replace(/^\uFEFF?<!DOCTYPE html>/i, ""));
  });

  it("hands the host a port before any widget code and replays state to late listeners, and holds timers while hidden", () => {
    const script = /<script>([\s\S]*?)<\/script>/.exec(buildChatWidgetInnerDocument(""))![1]!;
    type Port = { onmessage?: (event: unknown) => void; postMessage: (message: unknown) => void };
    const posted: Array<{ message: unknown; port: Port | undefined }> = [];
    const fromWidget: unknown[] = [];
    const listeners = new Map<string, (event: unknown) => void>();
    const armed = new Map<number, () => void>();
    let nextNative = 1;
    const arm = (callback: () => void) => {
      armed.set(nextNative, callback);
      return nextNative++;
    };
    const context = NodeVM.createContext({
      setTimeout: arm,
      clearTimeout: (id: number) => armed.delete(id),
      cancelAnimationFrame: (id: number) => armed.delete(id),
      MessageChannel: class {
        port1 = { postMessage: (message: unknown) => fromWidget.push(message), close: () => {} };
        port2 = this.port1;
      },
      requestAnimationFrame: arm,
      console,
      document: {
        documentElement: {
          scrollHeight: 80,
          clientHeight: 80,
          toggleAttribute: () => {},
          getBoundingClientRect: () => ({ height: 80 }),
        },
      },
    });
    Object.assign(context, {
      window: Object.assign(context, {
        parent: {
          postMessage: (message: unknown, _origin: string, ports?: Port[]) =>
            posted.push({ message, port: ports?.[0] }),
        },
        addEventListener: (type: string, listener: (event: unknown) => void) => {
          listeners.set(type, listener);
        },
      }),
    });
    NodeVM.runInContext(script, context);
    expect(posted.map((entry) => entry.message)).toEqual([{ type: "t3-widget:ready" }]);
    const port = posted[0]!.port!;
    const snapshot = { version: 1 };
    port.onmessage?.({ data: { type: "t3-widget:snapshot", snapshot } });
    port.onmessage?.({ data: { type: "t3-widget:visibility", visible: false } });
    const seen: unknown[] = [];
    NodeVM.runInContext(
      "t3widget.onSnapshot((value) => seen.push(value)); t3widget.onVisibility((value) => seen.push(value))",
      Object.assign(context, { seen }),
    );
    expect(seen).toEqual([snapshot, false]);

    NodeVM.runInContext(
      "setInterval(() => seen.push('tick'), 1000); requestAnimationFrame(() => {}); clearTimeout(setTimeout(() => {}, 5))",
      context,
    );
    expect(armed.size).toBe(0);
    port.onmessage?.({ data: { type: "t3-widget:visibility", visible: true } });
    expect(armed.size).toBe(2);
    const [[tickId, tick]] = [...armed] as [[number, () => void]];
    armed.delete(tickId);
    tick();
    expect(seen).toEqual([snapshot, false, true, "tick"]);
    expect(armed.size).toBe(2);
    port.onmessage?.({ data: { type: "t3-widget:visibility", visible: false } });
    expect(armed.size).toBe(0);

    listeners.get("load")?.({});
    expect(posted.at(-1)?.message).toEqual({ type: "t3-widget:resize", height: 80 });
    listeners.get("pagehide")?.({ isTrusted: false });
    expect(fromWidget).toEqual([]);
    listeners.get("pagehide")?.({ isTrusted: true });
    expect(fromWidget).toEqual([{ type: "t3-widget:closed" }]);
  });
});
