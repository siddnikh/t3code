import type {
  ServerProviderUsageLimits,
  ServerProviderUsageWindow,
} from "@t3tools/contracts/providerUsageLimits";
import {
  collectHttpQuotaSources,
  collectLimitAccounts,
  type LimitPresentations,
  planUsageWindows,
  providersWithLimits,
} from "@t3tools/shared/usageLimits";
import { limitsNotice } from "@t3tools/shared/usageLimitsCopy";

import type { MessageResolver } from "~/i18n/messages";
import { chatWidgetAccountName } from "./chatWidgetSnapshot.logic";

export interface UsageSubscription {
  readonly key: string;
  readonly name: string;
  readonly driver: string;
  readonly accentColor: string | undefined;
  readonly state: "ready" | "signed-out" | "no-data";
  readonly windows: ReadonlyArray<ServerProviderUsageWindow>;
  /** The limit the ring shows: the general one closest to running out. */
  readonly tightest: ServerProviderUsageWindow | null;
  /** Why there is no data. */
  readonly message: string | null;
}

/** Listed as signed out even though a signed-out provider reports no limits at all. */
const SUBSCRIPTION_DRIVERS: ReadonlySet<string> = new Set(["claudeAgent", "codex"]);

/** A model's own allowance or a spend cap behind plan windows does not stop the account. */
function tightestUsageWindow(
  driver: string,
  windows: ReadonlyArray<ServerProviderUsageWindow>,
): ServerProviderUsageWindow | null {
  const plan = planUsageWindows(driver, windows);
  const hasClaudePlan =
    driver === "claudeAgent" && plan.some(({ id }) => id === "five_hour" || id === "seven_day");
  const general = plan.filter(
    (window) =>
      !window.id.startsWith("seven_day_") &&
      window.modelIds === undefined &&
      !(hasClaudePlan && window.id === "monthly_spend"),
  );
  return (general.length > 0 ? general : plan).reduce<ServerProviderUsageWindow | null>(
    (tightest, window) =>
      tightest === null || window.usedPercent > tightest.usedPercent ? window : tightest,
    null,
  );
}

function ready(
  input: Pick<UsageSubscription, "key" | "name" | "driver" | "accentColor"> & {
    readonly windows: ReadonlyArray<ServerProviderUsageWindow>;
  },
): UsageSubscription {
  return {
    ...input,
    state: "ready",
    tightest: tightestUsageWindow(input.driver, input.windows),
    message: null,
  };
}

/** Two accounts can share a name, such as one signed in on two machines under different logins. */
function numberRepeatedNames(
  subscriptions: ReadonlyArray<UsageSubscription>,
): ReadonlyArray<UsageSubscription> {
  const seen = new Map<string, number>();
  return subscriptions.map((subscription) => {
    const count = (seen.get(subscription.name) ?? 0) + 1;
    seen.set(subscription.name, count);
    return count === 1 ? subscription : { ...subscription, name: `${subscription.name} ${count}` };
  });
}

/**
 * Every subscription across the connected machines: those with limits, then those set up here
 * that are signed out or report nothing. No account email leaves this function.
 */
export function collectUsageSubscriptions(
  presentations: LimitPresentations,
  resolve: MessageResolver,
): ReadonlyArray<UsageSubscription> {
  const accounts = collectLimitAccounts(presentations);
  const subscriptions: UsageSubscription[] = accounts.map((account) =>
    ready({
      key: account.key,
      name: chatWidgetAccountName({
        displayName: account.displayName ?? undefined,
        driver: account.driver,
      }),
      driver: account.driver,
      accentColor: account.accentColor,
      windows: account.limits.windows,
    }),
  );
  for (const source of collectHttpQuotaSources(presentations)) {
    for (const account of source.quotaAccounts ?? []) {
      if (account.windows.length === 0) continue;
      subscriptions.push(
        ready({
          key: `${source.key}:${account.id}`,
          name: account.label.includes("@") ? source.label : account.label,
          driver: "http",
          accentColor: undefined,
          windows: account.windows,
        }),
      );
    }
  }

  const emails = new Set(
    accounts.flatMap((account) =>
      account.email ? [`${account.driver}:${account.email.toLowerCase()}`] : [],
    ),
  );
  const unread = new Map<string, UsageSubscription>();
  for (const [environmentId, presentation] of presentations) {
    const providers = presentation.serverConfig?.providers ?? [];
    const withLimits = new Set(providersWithLimits(providers));
    for (const provider of providers) {
      if (!provider.enabled || !provider.installed || provider.availability === "unavailable") {
        continue;
      }
      const limits: ServerProviderUsageLimits | undefined = provider.usageLimits;
      // Readable limits are already listed above, as the account they belong to.
      if (withLimits.has(provider) && limits && limitsNotice(limits) === null) continue;
      const signedOut = provider.auth.status === "unauthenticated";
      if (limits?.unavailable?.reason === "unsupported" && !signedOut) continue;
      if (!SUBSCRIPTION_DRIVERS.has(provider.driver) && limits === undefined) continue;
      const email = provider.auth.email?.toLowerCase();
      if (email && emails.has(`${provider.driver}:${email}`)) continue;
      const key = `${provider.driver}:${email ?? provider.displayName ?? provider.instanceId}`;
      if (unread.has(key)) continue;
      unread.set(key, {
        key: `${environmentId}:${provider.instanceId}`,
        name: chatWidgetAccountName(provider),
        driver: provider.driver,
        accentColor: provider.accentColor,
        state: signedOut ? "signed-out" : "no-data",
        windows: [],
        tightest: null,
        message: signedOut || limits === undefined ? null : limitsNotice(limits, resolve),
      });
    }
  }
  return numberRepeatedNames([...subscriptions, ...unread.values()]);
}
