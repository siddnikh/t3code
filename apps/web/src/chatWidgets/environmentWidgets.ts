import { useAtomValue } from "@effect/atom-react";
import { resolveAssetUrl } from "@t3tools/client-runtime/state/assets";
import { executeAtomQuery } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { CHAT_WIDGET_HTML_MAX_BYTES, type EnvironmentWidget } from "@t3tools/contracts/chatWidget";
import * as Atom from "effect/reactivity/Atom";
import { useEffect, useSyncExternalStore } from "react";

import { appAtomRegistry } from "../rpc/atomRegistry";
import { assetEnvironment } from "../state/assets";
import { localEnvironmentIdAtom } from "../state/primaryEnvironment";
import { serverEnvironment } from "../state/server";
import { environmentSession } from "../state/session";

const EMPTY_ENVIRONMENT_WIDGETS: ReadonlyArray<EnvironmentWidget> = [];

/** Only the local machine publishes widgets to this client, like environment themes. */
const environmentWidgetsAtom = Atom.make((get): ReadonlyArray<EnvironmentWidget> => {
  const environmentId = get(localEnvironmentIdAtom);
  if (environmentId === null) return EMPTY_ENVIRONMENT_WIDGETS;
  return (
    get(serverEnvironment.configValueAtom(environmentId))?.environmentWidgets ??
    EMPTY_ENVIRONMENT_WIDGETS
  );
}).pipe(Atom.withLabel("web-chat-environment-widgets"));

export function useEnvironmentWidgets(): ReadonlyArray<EnvironmentWidget> {
  return useAtomValue(environmentWidgetsAtom);
}

// Two slots of six widgets, plus room for the revisions they replace.
const HTML_CACHE_LIMIT = 24;
const htmlCache = new Map<string, string>();
const loading = new Set<string>();
const listeners = new Map<() => void, string>();

function subscribeHtml(key: string, listener: () => void): () => void {
  listeners.set(listener, key);
  return () => listeners.delete(listener);
}

function storeHtml(key: string, html: string): void {
  htmlCache.delete(key);
  htmlCache.set(key, html);
  if (htmlCache.size > HTML_CACHE_LIMIT) {
    // A shown widget must keep its HTML, or its frame would empty until it remounts.
    const shown = new Set(listeners.values());
    for (const cached of htmlCache.keys()) {
      if (htmlCache.size <= HTML_CACHE_LIMIT) break;
      if (!shown.has(cached)) htmlCache.delete(cached);
    }
  }
  for (const listener of listeners.keys()) listener();
}

async function fetchWidgetHtml(
  environmentId: EnvironmentId,
  widgetId: EnvironmentWidget["id"],
): Promise<string | null> {
  const minted = await executeAtomQuery(
    appAtomRegistry,
    assetEnvironment.createUrl({
      environmentId,
      input: { resource: { _tag: "environment-widget", widgetId } },
    }),
    { label: "chat widget", reportFailure: false, refresh: true },
  );
  const connection = appAtomRegistry.get(
    environmentSession.preparedConnectionValueAtom(environmentId),
  );
  if (minted._tag !== "Success" || connection._tag === "None") return null;
  const url = resolveAssetUrl(connection.value.httpBaseUrl, minted.value.relativeUrl);
  if (url === null) return null;
  const response = await fetch(url);
  if (!response.ok) return null;
  const html = await response.text();
  return html.length > CHAT_WIDGET_HTML_MAX_BYTES ? null : html;
}

function loadHtml(key: string, environmentId: EnvironmentId, widgetId: EnvironmentWidget["id"]) {
  if (htmlCache.has(key) || loading.has(key)) return;
  loading.add(key);
  // A failure is not cached, so the next mount or revision tries again.
  void fetchWidgetHtml(environmentId, widgetId)
    .then(
      (html) => {
        if (html !== null) storeHtml(key, html);
      },
      () => undefined,
    )
    .finally(() => loading.delete(key));
}

/** The widget's HTML, fetched once per revision; null while it loads or after it failed. */
export function useEnvironmentWidgetHtml(widget: EnvironmentWidget | null): string | null {
  const environmentId = useAtomValue(localEnvironmentIdAtom);
  const key =
    widget === null || environmentId === null
      ? null
      : JSON.stringify([environmentId, widget.id, widget.revision]);
  const readHtml = () => (key === null ? null : (htmlCache.get(key) ?? null));
  const subscribe = (listener: () => void) =>
    key === null ? () => undefined : subscribeHtml(key, listener);
  const html = useSyncExternalStore(subscribe, readHtml, readHtml);
  const widgetId = widget?.id ?? null;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- starts the download into the shared module cache, which outlives this component
  useEffect(() => {
    if (key === null || environmentId === null || widgetId === null) return;
    loadHtml(key, environmentId, widgetId);
  }, [key, environmentId, widgetId]);
  return html;
}
