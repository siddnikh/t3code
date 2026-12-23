import { useAtomValue } from "@effect/atom-react";
import { minuteTick } from "@t3tools/client-runtime/clock";
import { normalizeProviderAccentColor } from "@t3tools/client-runtime/state/provider-instance-display";
import type { UsageLimitsReport } from "@t3tools/contracts/providerUsageLimits";
import { paceOf, remainingPercent, usageLimitDisplayPercent } from "@t3tools/shared/usageLimits";
import { formatResetsIn, limitsNotice } from "@t3tools/shared/usageLimitsCopy";
import { useGT, useMessages } from "gt-react";
import { useSyncExternalStore } from "react";

import { barColor, PaceIcon } from "../components/usage/UsageLimits";
import { useClientSettings } from "../hooks/useSettings";
import { useOwnerWindow } from "../lib/ownerWindow";
import { visibleClock } from "../lib/visibleClock";
import type { BuiltInChatWidgetProps } from "./builtInWidgets";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import { chatWidgetThreadKey, chatWidgetUsageReportAtom } from "./chatWidgetSnapshot";
import { chatWidgetAccountName } from "./chatWidgetSnapshot.logic";

type UsageAccount = UsageLimitsReport["accounts"][number];

function AccountWindows({
  account,
  now,
  showUsed,
}: {
  readonly account: UsageAccount;
  readonly now: number;
  readonly showUsed: boolean;
}) {
  const gt = useGT();
  const m = useMessages();
  const notice = limitsNotice(account.limits, m);
  if (notice !== null) return <span className="text-muted-foreground">{notice}</span>;
  const color = normalizeProviderAccentColor(account.accentColor) ?? barColor(account.driver);
  return account.limits.windows.map((window) => {
    const remaining = remainingPercent(window);
    const displayed = usageLimitDisplayPercent(remaining, showUsed);
    const pace = paceOf(window, now);
    const resetsIn = formatResetsIn(window, now, m);
    return (
      <div key={window.id} className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-muted-foreground">{window.label}</span>
          <span className="ms-auto shrink-0 font-medium text-foreground tabular-nums">
            {showUsed ? gt`${{ used: displayed }}% used` : gt`${{ remaining }}% left`}
          </span>
        </div>
        <div aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full"
            style={{ width: `${displayed}%`, backgroundColor: color }}
          />
        </div>
        {resetsIn !== null || pace !== null ? (
          <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground tabular-nums">
            {pace !== null ? <PaceIcon pace={pace} /> : null}
            <span className="truncate">{resetsIn}</span>
          </div>
        ) : null}
      </div>
    );
  });
}

export default function UsageWidget({ threadRef }: BuiltInChatWidgetProps) {
  const gt = useGT();
  const report = useAtomValue(chatWidgetUsageReportAtom(chatWidgetThreadKey(threadRef)));
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const clock = visibleClock(minuteTick, useOwnerWindow());
  const minute = useSyncExternalStore(clock.subscribe, clock.getSnapshot, clock.getSnapshot);
  const now = Date.parse(`${minute}:00Z`);
  return (
    <ChatWidgetCard aria-label={gt`Usage limits`}>
      <ChatWidgetLabel>{gt`Usage limits`}</ChatWidgetLabel>
      {report === null || (report.accounts.length === 0 && report.notices.length === 0) ? (
        <span className="text-muted-foreground">
          {threadRef === null ? gt`No thread open` : gt`This agent reports no limits`}
        </span>
      ) : (
        <>
          {report.accounts.map((account) => (
            <div key={account.id} className="flex min-w-0 flex-col gap-2">
              {report.accounts.length > 1 ? (
                <span className="truncate text-muted-foreground">
                  {chatWidgetAccountName(account)}
                </span>
              ) : null}
              <AccountWindows account={account} now={now} showUsed={showUsed} />
            </div>
          ))}
          {report.notices.map((notice) => (
            <span key={notice} className="text-muted-foreground">
              {notice}
            </span>
          ))}
        </>
      )}
    </ChatWidgetCard>
  );
}
