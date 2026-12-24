import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it, vi } from "vite-plus/test";

const query = vi.hoisted(() => vi.fn());
vi.mock(
  import("@t3tools/client-runtime/state/runtime"),
  () =>
    ({
      executeAtomQuery: query,
    }) as never,
);
vi.mock(import("./state/primaryEnvironment"), async () => {
  const { Atom } = await import("effect/reactivity");
  return { localEnvironmentIdAtom: Atom.make(EnvironmentId.make("host")) } as never;
});
vi.mock(import("./state/server"), async () => {
  const { Atom } = await import("effect/reactivity");
  return {
    themeServerEnvironmentThemesAtom: Atom.make([
      { id: "nightfall", background: "revision-1", backgroundStill: "revision-2" },
    ]),
  } as never;
});
vi.mock(import("./state/session"), async () => {
  const { Atom } = await import("effect/reactivity");
  return {
    environmentSession: {
      preparedConnectionValueAtom: Atom.family(() =>
        Atom.make({ _tag: "Some", value: { httpBaseUrl: "https://example.com/" } }),
      ),
    },
  } as never;
});
vi.mock(
  import("./state/assets"),
  () =>
    ({
      assetEnvironment: { createUrl: vi.fn() },
    }) as never,
);

import {
  applyThemeBackground,
  setThemeBackgroundMotion,
  startThemeBackground,
  themeFreezeFailed,
} from "./themeBackground";
import { assetEnvironment } from "./state/assets";
import { invalidateCustomThemes } from "./themePalette";

const BACKGROUND = "--theme-background-image";
const image = new Blob(["image"], { type: "image/png" });
const offline = () => Promise.reject(new TypeError("Failed to fetch"));
const loaded = async () => ({ ok: true, blob: async () => image });

function setup(storage: Record<string, string> = {}) {
  vi.useFakeTimers();
  setThemeBackgroundMotion("calm");
  const properties = new Map<string, string>();
  const browser = Object.assign(new EventTarget(), {
    localStorage: { getItem: (key: string) => storage[key] ?? null },
  });
  vi.stubGlobal("window", browser);
  invalidateCustomThemes();
  vi.stubGlobal("document", {
    documentElement: {
      dataset: { themeId: "nightfall" },
      classList: { toggle: () => false },
      style: {
        setProperty: (name: string, value: string) => properties.set(name, value),
        removeProperty: (name: string) => properties.delete(name),
      },
    },
  });
  query.mockResolvedValue({ _tag: "Success", value: { relativeUrl: "/background.png" } });
  const fetchBackground = vi.fn<(url?: string, init?: RequestInit) => Promise<unknown>>(offline);
  vi.stubGlobal("fetch", fetchBackground);
  const stop = startThemeBackground();
  return {
    properties,
    browser,
    fetchBackground,
    stop,
    [Symbol.dispose]() {
      stop();
      applyThemeBackground(undefined);
      vi.unstubAllGlobals();
      invalidateCustomThemes();
      vi.useRealTimers();
    },
  };
}

describe("theme backgrounds", () => {
  it("retries a failed download after 1, 2, 4 and 8 seconds", async () => {
    using t = setup();
    t.fetchBackground
      .mockImplementationOnce(async () => new Response(null, { status: 503 }))
      .mockImplementationOnce(offline)
      .mockImplementationOnce(offline)
      .mockImplementationOnce(offline)
      .mockImplementation(loaded);

    applyThemeBackground("nightfall");
    await vi.advanceTimersByTimeAsync(0);
    for (const [delay, attempts] of [
      [1_000, 1],
      [2_000, 2],
      [4_000, 3],
      [8_000, 4],
    ] as const) {
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(t.fetchBackground).toHaveBeenCalledTimes(attempts);
      expect(t.properties.has(BACKGROUND)).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
    }
    expect(t.fetchBackground).toHaveBeenCalledTimes(5);
    expect(t.fetchBackground).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(t.properties.get(BACKGROUND)).toMatch(/^url\("blob:/);
  });

  it("loads only the file for the motion level, keeping the old one until it arrives", async () => {
    using t = setup();
    t.fetchBackground.mockImplementation(loaded);
    query.mockClear();

    applyThemeBackground("nightfall");
    await vi.advanceTimersByTimeAsync(0);
    const calm = t.properties.get(BACKGROUND);
    // The theme has no lively file, so the calm one already shown is the right one.
    setThemeBackgroundMotion("lively");
    expect(t.fetchBackground).toHaveBeenCalledTimes(1);

    setThemeBackgroundMotion("still");
    expect(t.properties.get(BACKGROUND)).toBe(calm);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.fetchBackground).toHaveBeenCalledTimes(2);
    expect(t.properties.get(BACKGROUND)).not.toBe(calm);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("waits for the saved level before picking among variants", async () => {
    using t = setup();
    t.fetchBackground.mockImplementation(loaded);
    const createUrl = vi.mocked(assetEnvironment.createUrl);
    createUrl.mockClear();
    setThemeBackgroundMotion(null);

    applyThemeBackground("nightfall");
    await vi.advanceTimersByTimeAsync(0);
    expect(t.fetchBackground).not.toHaveBeenCalled();

    setThemeBackgroundMotion("still");
    await vi.advanceTimersByTimeAsync(0);
    expect(createUrl.mock.calls.map(([call]) => call.input.resource)).toEqual([
      { _tag: "environment-theme-background", themeId: "nightfall", variant: "still" },
    ]);
  });

  it("shows only a still frame while frozen, and the image again after", async () => {
    using t = setup();
    t.fetchBackground.mockImplementation(loaded);
    const still = new Blob(["frame"], { type: "image/png" });
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", async () => ({ width: 2, height: 2, close }));
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => ({ drawImage: () => undefined });
        convertToBlob = async () => still;
      },
    );
    const createObjectURL = vi.spyOn(URL, "createObjectURL");

    applyThemeBackground("nightfall");
    await vi.advanceTimersByTimeAsync(0);
    expect(createObjectURL).toHaveBeenLastCalledWith(image);

    setThemeBackgroundMotion("calm", true);
    // The moving image goes at once, not when the frame is ready.
    expect(t.properties.get(BACKGROUND)).toBeUndefined();
    await vi.advanceTimersByTimeAsync(0);
    expect(createObjectURL).toHaveBeenLastCalledWith(still);
    expect(close).toHaveBeenCalledOnce();

    setThemeBackgroundMotion("calm");
    await vi.advanceTimersByTimeAsync(0);
    expect(createObjectURL).toHaveBeenLastCalledWith(image);
  });

  it("shows nothing and says so when a still frame cannot be drawn", async () => {
    using t = setup();
    t.fetchBackground.mockImplementation(loaded);
    vi.stubGlobal("createImageBitmap", () => Promise.reject(new Error("undecodable")));

    setThemeBackgroundMotion("calm", true);
    applyThemeBackground("nightfall");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.properties.get(BACKGROUND)).toBeUndefined();
    expect(themeFreezeFailed()).toBe(true);
  });
});
