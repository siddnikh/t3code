import { useAtomValue } from "@effect/atom-react";
import { parseScopedThreadKey, scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ChatWidgetSnapshot } from "@t3tools/contracts/chatWidget";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { UsageLimitsReport } from "@t3tools/contracts/providerUsageLimits";
import { themeColorToHex } from "@t3tools/shared/themeColors";
import { collectProviderUsageLimits } from "@t3tools/shared/usageLimits";
import * as Atom from "effect/reactivity/Atom";

import { getRenderedAppearance, subscribeRenderedAppearance } from "../hooks/useTheme";
import {
  EMPTY_SERVER_PROVIDERS,
  environmentProvidersIgnoringCheckedAtAtom,
  serverEnvironment,
} from "../state/server";
import { environmentThreadShells } from "../state/threads";
import {
  buildChatWidgetThread,
  buildChatWidgetUsage,
  CHAT_WIDGET_PALETTE_VARIABLES,
  chatWidgetThreadProviderInstanceId,
  countChatWidgetActivity,
  sameChatWidgetActivity,
  sameChatWidgetJson,
} from "./chatWidgetSnapshot.logic";

interface ChatWidgetTheme {
  readonly appearance: ChatWidgetSnapshot["appearance"];
  readonly palette: ChatWidgetSnapshot["palette"];
}

function readChatWidgetTheme(): ChatWidgetTheme {
  const appearance = getRenderedAppearance();
  if (typeof document === "undefined") return { appearance, palette: {} };
  const style = getComputedStyle(document.documentElement);
  const palette: Record<string, string> = {};
  for (const name of CHAT_WIDGET_PALETTE_VARIABLES) {
    const value = style.getPropertyValue(`--${name}`).trim();
    if (value !== "") palette[name] = themeColorToHex(value) ?? value;
  }
  return { appearance, palette };
}

// Theme listeners run after the new palette is painted, so the root's variables are current.
const chatWidgetThemeAtom = Atom.make((get): ChatWidgetTheme => {
  get.addFinalizer(subscribeRenderedAppearance(() => get.setSelf(readChatWidgetTheme())));
  return readChatWidgetTheme();
}).pipe(Atom.withEquality(sameChatWidgetJson), Atom.withLabel("web-chat-widget-theme"));

const chatWidgetActivityAtom = Atom.make((get) =>
  countChatWidgetActivity(get(environmentThreadShells.navigationThreadShellsAtom)),
).pipe(Atom.withEquality(sameChatWidgetActivity), Atom.withLabel("web-chat-widget-activity"));

// createdAt is stamped on every read, so it alone never makes a new report.
function sameUsageReport(
  previous: UsageLimitsReport | null,
  next: UsageLimitsReport | null,
): boolean {
  if (previous === null || next === null) return previous === next;
  return sameChatWidgetJson(
    { accounts: previous.accounts, notices: previous.notices },
    { accounts: next.accounts, notices: next.notices },
  );
}

/** The usage limits the thread's provider reports, as the composer shows them. */
export const chatWidgetUsageReportAtom = Atom.family((key: string) =>
  Atom.make((get): UsageLimitsReport | null => {
    const ref = parseScopedThreadKey(key);
    if (ref === null) return null;
    const thread = get(environmentThreadShells.quietThreadShellAtom(ref));
    if (thread === null) return null;
    const providers =
      get(environmentProvidersIgnoringCheckedAtAtom(ref.environmentId)) ?? EMPTY_SERVER_PROVIDERS;
    const sources = get(serverEnvironment.configValueAtom(ref.environmentId))?.usageLimitSources;
    return collectProviderUsageLimits(
      chatWidgetThreadProviderInstanceId(thread),
      providers,
      sources ?? [],
      Date.now(),
      thread.modelSelection.model,
    );
  }).pipe(Atom.withEquality(sameUsageReport), Atom.withLabel(`web-chat-widget-usage:${key}`)),
);

export function chatWidgetThreadKey(threadRef: ScopedThreadRef | null): string {
  return threadRef === null ? "" : scopedThreadKey(threadRef);
}

const chatWidgetSnapshotAtom = Atom.family((key: string) =>
  Atom.make((get): ChatWidgetSnapshot => {
    const { appearance, palette } = get(chatWidgetThemeAtom);
    const ref = parseScopedThreadKey(key);
    const shell = ref === null ? null : get(environmentThreadShells.quietThreadShellAtom(ref));
    const providers =
      ref === null
        ? EMPTY_SERVER_PROVIDERS
        : (get(environmentProvidersIgnoringCheckedAtAtom(ref.environmentId)) ??
          EMPTY_SERVER_PROVIDERS);
    return {
      version: 1,
      appearance,
      palette,
      thread: shell === null ? null : buildChatWidgetThread(shell, providers),
      usage: buildChatWidgetUsage(get(chatWidgetUsageReportAtom(key))),
      activity: get(chatWidgetActivityAtom),
    };
  }).pipe(Atom.withEquality(sameChatWidgetJson), Atom.withLabel(`web-chat-widget-snapshot:${key}`)),
);

const DISABLED_SNAPSHOT_ATOM = Atom.make<ChatWidgetSnapshot | null>(null).pipe(
  Atom.withLabel("web-chat-widget-snapshot:disabled"),
);

/** What custom widgets see. Null, and subscribed to nothing, while no widget is shown. */
export function useChatWidgetSnapshot(
  threadRef: ScopedThreadRef | null,
  enabled: boolean,
): ChatWidgetSnapshot | null {
  return useAtomValue(
    enabled ? chatWidgetSnapshotAtom(chatWidgetThreadKey(threadRef)) : DISABLED_SNAPSHOT_ATOM,
  );
}
