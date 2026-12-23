import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import type { LimitPresentations } from "@t3tools/shared/usageLimits";
import { mSource } from "gt-react";
import { describe, expect, it } from "vite-plus/test";

import { collectUsageSubscriptions } from "./usageRings.logic";

const window = (id: string, usedPercent: number) => ({
  id,
  kind: "weekly" as const,
  label: id,
  usedPercent,
});

function provider(input: {
  instance: string;
  driver: string;
  name: string;
  email?: string;
  used?: ReadonlyArray<ReturnType<typeof window>>;
  signedOut?: boolean;
}): ServerProvider {
  return {
    instanceId: ProviderInstanceId.make(input.instance),
    driver: ProviderDriverKind.make(input.driver),
    displayName: input.name,
    enabled: true,
    installed: true,
    version: null,
    status: "ready",
    auth: {
      status: input.signedOut ? "unauthenticated" : "authenticated",
      ...(input.email ? { email: input.email } : {}),
    },
    checkedAt: "2026-12-24T00:00:00.000Z",
    models: [],
    slashCommands: [],
    skills: [],
    ...(input.used
      ? { usageLimits: { checkedAt: "2026-12-24T00:00:00.000Z", windows: input.used } }
      : {}),
  };
}

const presentations = (providers: ReadonlyArray<ServerProvider>): LimitPresentations =>
  new Map([
    [
      EnvironmentId.make("local"),
      { entry: { target: { label: "Mac" } }, serverConfig: { providers } },
    ],
  ]);

describe("collectUsageSubscriptions", () => {
  it("keeps two accounts of one agent apart and lists a signed-out one without its email", () => {
    const subscriptions = collectUsageSubscriptions(
      presentations([
        provider({
          instance: "claudeAgent",
          driver: "claudeAgent",
          name: "Claude",
          email: "one@example.test",
          used: [window("five_hour", 20), window("seven_day", 70), window("seven_day_opus", 99)],
        }),
        provider({
          instance: "claude_max",
          driver: "claudeAgent",
          name: "Claude Max",
          email: "two@example.test",
          used: [window("five_hour", 5)],
        }),
        provider({
          instance: "codex",
          driver: "codex",
          name: "three@example.test",
          signedOut: true,
        }),
      ]),
      mSource,
    );
    expect(
      subscriptions.map((entry) => [entry.name, entry.state, entry.tightest?.id ?? null]),
    ).toEqual([
      // The model's own allowance does not stand for the whole account.
      ["Claude", "ready", "seven_day"],
      ["Claude Max", "ready", "five_hour"],
      ["Codex", "signed-out", null],
    ]);
  });
});
