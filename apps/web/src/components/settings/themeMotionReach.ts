/** What the motion slider can change for one theme, so the setting never promises more. */
export function themeMotionReach(
  published:
    | {
        readonly backgroundStill?: string | undefined;
        readonly backgroundLively?: string | undefined;
      }
    | undefined,
  css: string | undefined,
): "all" | "no-lively" | "no-still" | "animations" | "none" {
  const still = published?.backgroundStill !== undefined;
  const lively = published?.backgroundLively !== undefined;
  if (still) return lively ? "all" : "no-lively";
  if (lively) return "no-still";
  return css?.includes("@keyframes") ? "animations" : "none";
}
