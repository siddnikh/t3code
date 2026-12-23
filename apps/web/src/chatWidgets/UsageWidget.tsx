import { useAtomValue } from "@effect/atom-react";
import type { LimitPresentations } from "@t3tools/shared/usageLimits";
import { useNavigate } from "@tanstack/react-router";
import * as Atom from "effect/reactivity/Atom";
import { useMessages } from "gt-react";

import { useClientSettings } from "../hooks/useSettings";
import { environmentPresentations } from "../state/presentation";
import { sameChatWidgetJson } from "./chatWidgetSnapshot.logic";
import { UsageRingsView } from "./UsageRingsView";
import { collectUsageSubscriptions } from "./usageRings.logic";
import { useMinuteNow } from "./widgetParts";

// A fresh read that changes no number must not redraw the rings.
const usagePresentationsAtom = Atom.make((get): LimitPresentations =>
  get(environmentPresentations.presentationsWithProvidersAtom),
).pipe(
  Atom.withEquality<LimitPresentations>((previous, next) =>
    sameChatWidgetJson(usageShape(previous), usageShape(next)),
  ),
  Atom.withLabel("web-chat-widget-usage-presentations"),
);

function usageShape(presentations: LimitPresentations): unknown {
  return [...presentations].map(([environmentId, presentation]) => [
    environmentId,
    presentation.entry.target.label,
    presentation.serverConfig === null
      ? null
      : [
          presentation.serverConfig.providers.map((provider) => [
            provider.instanceId,
            provider.enabled,
            provider.installed,
            provider.displayName,
            provider.accentColor,
            provider.auth,
            { ...provider.usageLimits, checkedAt: undefined },
          ]),
          presentation.serverConfig.usageLimitSources,
        ],
  ]);
}

export default function UsageWidget() {
  const presentations = useAtomValue(usagePresentationsAtom);
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const now = useMinuteNow();
  const navigate = useNavigate();
  const m = useMessages();
  return (
    <UsageRingsView
      subscriptions={collectUsageSubscriptions(presentations, m)}
      loading={
        ![...presentations.values()].some((presentation) => presentation.serverConfig !== null)
      }
      showUsed={showUsed}
      now={now}
      onOpenProviders={() => void navigate({ to: "/settings/providers" })}
    />
  );
}
