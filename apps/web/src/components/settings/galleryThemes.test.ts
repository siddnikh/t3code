import type { EnvironmentTheme } from "@t3tools/contracts/server";
import { describe, expect, it } from "vite-plus/test";

import { galleryThemes } from "./galleryThemes";

const theme = (id: string, preview?: string): EnvironmentTheme => ({
  id,
  name: id,
  appearance: "dark",
  canvas: "#000000",
  accent: "#ffffff",
  ...(preview ? { preview } : {}),
});

describe("galleryThemes", () => {
  it("lists only themes that have a screenshot", () => {
    const shot = theme("with-shot", "1");

    expect(galleryThemes([theme("sodium-tether"), shot])).toEqual([shot]);
  });
});
