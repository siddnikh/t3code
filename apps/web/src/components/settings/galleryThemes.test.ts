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
  it("is empty when nothing it lists is installed", () => {
    expect(galleryThemes([theme("other")])).toEqual([]);
  });

  it("keeps a listed theme that is not installed, and adds themes with a screenshot", () => {
    const listed = theme("sodium-tether");
    const extra = theme("third", "1");

    expect(galleryThemes([listed, theme("plain"), extra])).toEqual([
      { id: "sodium-tether", published: listed },
      { id: "pastel-tether", published: null },
      { id: "moonvine", published: null },
      { id: "third", published: extra },
    ]);
  });
});
