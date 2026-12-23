import { normalizeProviderAccentColor } from "@t3tools/client-runtime/state/provider-instance-display";
import { remainingPercent, usageLimitDisplayPercent } from "@t3tools/shared/usageLimits";
import { formatResetsIn } from "@t3tools/shared/usageLimitsCopy";
import { useGT, useMessages } from "gt-react";
import { TriangleAlertIcon } from "lucide-react";

import { textDirection } from "../textDirection";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import type { UsageSubscription } from "./usageRings.logic";
import { ChatWidgetRow } from "./widgetParts";

const RING_COLORS = [
  "var(--primary)",
  "var(--success)",
  "var(--warning)",
  "var(--foreground)",
  "var(--destructive)",
];
const MAX_RINGS = RING_COLORS.length;
const SIZE = 120;
const CENTER = SIZE / 2;
const STROKE = 9;
const GAP = 2;
const LOW_PERCENT = 10;

const ringRadius = (index: number) => CENTER - STROKE / 2 - index * (STROKE + GAP);

function colorOf(subscription: UsageSubscription, index: number): string {
  return (
    normalizeProviderAccentColor(subscription.accentColor) ??
    RING_COLORS[index % RING_COLORS.length]!
  );
}

/** Concentric rings, outermost first. Each carries its legend number, so colour is never alone. */
function Rings({
  subscriptions,
  showUsed,
}: {
  readonly subscriptions: ReadonlyArray<UsageSubscription>;
  readonly showUsed: boolean;
}) {
  return (
    <svg aria-hidden viewBox={`0 0 ${SIZE} ${SIZE}`} className="mx-auto size-32 shrink-0">
      {subscriptions.slice(0, MAX_RINGS).map((subscription, index) => {
        const radius = ringRadius(index);
        const percent =
          subscription.tightest === null
            ? null
            : usageLimitDisplayPercent(remainingPercent(subscription.tightest), showUsed);
        const color = colorOf(subscription, index);
        return (
          <g key={subscription.key}>
            <circle
              cx={CENTER}
              cy={CENTER}
              r={radius}
              fill="none"
              stroke={percent === null ? "var(--muted-foreground)" : color}
              strokeWidth={percent === null ? 2 : STROKE}
              strokeOpacity={percent === null ? 0.5 : 0.2}
              strokeDasharray={percent === null ? "3 4" : undefined}
            />
            {percent !== null && percent > 0 ? (
              <circle
                cx={CENTER}
                cy={CENTER}
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth={STROKE}
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={`${percent} 100`}
                transform={`rotate(-90 ${CENTER} ${CENTER})`}
              />
            ) : null}
            <circle cx={CENTER} cy={CENTER - radius} r={4.5} fill="var(--card)" />
            <text
              x={CENTER}
              y={CENTER - radius}
              textAnchor="middle"
              dominantBaseline="central"
              fill="var(--card-foreground)"
              fontSize={7}
              fontWeight={600}
            >
              {index + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function LegendRow({
  subscription,
  index,
  now,
  showUsed,
}: {
  readonly subscription: UsageSubscription;
  readonly index: number;
  readonly now: number;
  readonly showUsed: boolean;
}) {
  const gt = useGT();
  const m = useMessages();
  const { tightest } = subscription;
  const percentLabel = (window: NonNullable<UsageSubscription["tightest"]>) => {
    const remaining = remainingPercent(window);
    const used = usageLimitDisplayPercent(remaining, true);
    return showUsed ? gt`${{ used }}% used` : gt`${{ remaining }}% left`;
  };
  const others = subscription.windows.filter((window) => window.id !== tightest?.id);
  const resetsIn = tightest === null ? null : formatResetsIn(tightest, now, m);
  return (
    <li className="flex min-w-0 gap-2">
      <span
        aria-hidden
        className="flex size-4 shrink-0 items-center justify-center rounded-full border-2 font-medium text-3xs text-foreground tabular-nums leading-none"
        style={{ borderColor: tightest === null ? "var(--border)" : colorOf(subscription, index) }}
      >
        {index + 1}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-w-0 items-center gap-2">
          <span dir={textDirection(subscription.name)} className="truncate text-foreground">
            {subscription.name}
          </span>
          {tightest === null ? (
            <span className="ms-auto shrink-0 text-muted-foreground">
              {subscription.state === "signed-out" ? gt`Signed out` : gt`No data`}
            </span>
          ) : (
            <span className="ms-auto flex shrink-0 items-center gap-1 font-medium text-foreground tabular-nums">
              {remainingPercent(tightest) <= LOW_PERCENT ? (
                <TriangleAlertIcon
                  role="img"
                  aria-label={gt`Almost out`}
                  className="size-3 text-warning-foreground"
                />
              ) : null}
              {percentLabel(tightest)}
            </span>
          )}
        </div>
        {tightest !== null ? (
          <span className="truncate text-muted-foreground tabular-nums">
            {resetsIn === null ? tightest.label : `${tightest.label} · ${resetsIn}`}
          </span>
        ) : null}
        {others.length > 0 ? (
          <span className="text-muted-foreground/80 tabular-nums">
            {others.map((window) => `${window.label} ${percentLabel(window)}`).join(" · ")}
          </span>
        ) : null}
        {subscription.message !== null ? (
          <span className="text-muted-foreground">{subscription.message}</span>
        ) : null}
      </div>
    </li>
  );
}

export function UsageRingsView({
  subscriptions,
  loading,
  showUsed,
  now,
  onOpenProviders,
}: {
  readonly subscriptions: ReadonlyArray<UsageSubscription>;
  readonly loading: boolean;
  readonly showUsed: boolean;
  readonly now: number;
  readonly onOpenProviders: () => void;
}) {
  const gt = useGT();
  const signedOut = subscriptions.some((subscription) => subscription.state === "signed-out");
  return (
    <ChatWidgetCard aria-label={gt`Usage limits`}>
      <ChatWidgetLabel>{gt`Usage limits`}</ChatWidgetLabel>
      {subscriptions.length === 0 ? (
        <span className="text-muted-foreground">
          {loading ? gt`Loading limits…` : gt`No subscription reports limits yet.`}
        </span>
      ) : (
        <>
          <Rings subscriptions={subscriptions} showUsed={showUsed} />
          <ol className="flex min-w-0 flex-col gap-1.5">
            {subscriptions.map((subscription, index) => (
              <LegendRow
                key={subscription.key}
                subscription={subscription}
                index={index}
                now={now}
                showUsed={showUsed}
              />
            ))}
          </ol>
        </>
      )}
      {signedOut || (!loading && subscriptions.length === 0) ? (
        <ChatWidgetRow onClick={onOpenProviders}>
          <span className="text-primary">
            {signedOut ? gt`Sign in under Providers` : gt`Set up a provider`}
          </span>
        </ChatWidgetRow>
      ) : null}
    </ChatWidgetCard>
  );
}
