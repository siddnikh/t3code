import { themeCssValueFetches, themeCssWithoutDeclarations } from "@t3tools/shared/themeCss";

// Theme CSS comes from imported files and from agents, so it must not fetch: a
// url() on an attribute selector can send what is on screen to another host.
// The browser parses the text first, so the checks see normalized values and
// CSS escapes in a function name cannot dodge them.

let themeSheet: CSSStyleSheet | null = null;
let appliedCss = "";
let keyframesHeld = false;
let frozenStill = false;

type RuleParent = Pick<CSSStyleSheet, "cssRules" | "deleteRule">;

// @keyframes also has both members, but its deleteRule takes a keyframe selector.
const isRuleParent = (rule: CSSRule): rule is CSSRule & RuleParent =>
  "cssRules" in rule && "deleteRule" in rule && !(rule instanceof CSSKeyframesRule);

// A shorthand holding var() leaves its longhands reading "" until substitution.
// item(), not indexing: Chromium's CSSPositionTryDescriptors returns undefined by index.
function pendingLonghands(style: CSSStyleDeclaration): string[] {
  return Array.from({ length: style.length }, (_, index) => style.item(index)).filter(
    (property) => !property.startsWith("--") && style.getPropertyValue(property) === "",
  );
}

/** Every declaration block the browser finds in `text`, parsed apart from the theme sheet. */
function parsedStyles(text: string): CSSStyleDeclaration[] {
  const styles: CSSStyleDeclaration[] = [];
  const collect = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if ("style" in rule && rule.style instanceof CSSStyleDeclaration) styles.push(rule.style);
      if ("cssRules" in rule && rule.cssRules instanceof CSSRuleList) collect(rule.cssRules);
    }
  };
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(text);
  collect(sheet.cssRules);
  return styles;
}

/**
 * Whether a shorthand that `style` leaves pending can fetch. cssText shows its text until a later
 * declaration overrides one of its longhands; `hiddenFetches` says what to make of one that then
 * does not come back from parsing cssText.
 */
function pendingShorthandFetches(style: CSSStyleDeclaration, hiddenFetches: boolean): boolean {
  const pending = pendingLonghands(style);
  if (pending.length === 0) return false;
  const text = style.cssText;
  if (themeCssValueFetches(text)) return true;
  if (!hiddenFetches) return false;
  const shown = new Set(parsedStyles(`x{${text}}`).flatMap(pendingLonghands));
  return pending.some((longhand) => !shown.has(longhand));
}

/**
 * The theme's source without the var() shorthands that can fetch, so that none is left for a later
 * declaration to hide. The browser parses each candidate alone, as rules and as a block, so
 * escapes resolve as they will.
 */
function withoutFetchingShorthands(css: string): string {
  return themeCssWithoutDeclarations(css, (candidate) =>
    [...parsedStyles(candidate), ...parsedStyles(`x{${candidate}}`)].some((style) =>
      pendingShorthandFetches(style, true),
    ),
  );
}

function stripDeclarations(rule: CSSRule): boolean {
  if (!("style" in rule) || !(rule.style instanceof CSSStyleDeclaration)) return false;
  for (let item = rule.style.length - 1; item >= 0; item--) {
    const property = rule.style.item(item);
    if (themeCssValueFetches(rule.style.getPropertyValue(property))) {
      rule.style.removeProperty(property);
    }
  }
  if (pendingShorthandFetches(rule.style, false)) {
    for (const longhand of pendingLonghands(rule.style)) rule.style.removeProperty(longhand);
  }
  return true;
}

/** Keeps only rule shapes it can check, so a new at-rule that fetches is dropped by default. */
function stripFetches(parent: RuleParent): void {
  for (let index = parent.cssRules.length - 1; index >= 0; index--) {
    const rule = parent.cssRules[index];
    if (!rule) continue;
    const hasStyle = stripDeclarations(rule);
    if (rule instanceof CSSKeyframesRule) {
      for (const frame of rule.cssRules) stripDeclarations(frame);
    } else if (isRuleParent(rule)) {
      stripFetches(rule);
    } else if (rule instanceof CSSPropertyRule) {
      // A registered property's initial value is used wherever var() reads it.
      if (themeCssValueFetches(rule.initialValue ?? "")) parent.deleteRule(index);
    } else if (
      !hasStyle &&
      !(rule instanceof CSSLayerStatementRule) &&
      // Names a namespace without loading it. CSSOM refuses to delete one while style rules remain.
      !(rule instanceof CSSNamespaceRule)
    ) {
      parent.deleteRule(index);
    }
  }
}

/** An animation whose keyframes are gone does not run, and the app's own keyframes stay. */
function dropKeyframes(parent: RuleParent): void {
  for (let index = parent.cssRules.length - 1; index >= 0; index--) {
    const rule = parent.cssRules[index];
    if (rule instanceof CSSKeyframesRule) parent.deleteRule(index);
    else if (rule && isRuleParent(rule)) dropKeyframes(rule);
  }
}

/** Whether `value` embeds an image that moves by itself. */
function embedsMovingImage(value: string): boolean {
  if (/data:image\/(?:gif|webp|apng)/i.test(value)) return true;
  if (/data:image\/svg\+xml/i.test(value) && /animat|keyframes/i.test(value)) return true;
  return Array.from(
    value.matchAll(/data:image\/(?:png|svg\+xml);base64,([a-z0-9+/]+={0,2})/gi),
    ([, data]) => data!,
  ).some((data) => /acTL|<animat|@keyframes/.test(atob(data)));
}

/** Removes what can still move without the theme's keyframes: the app's, and embedded images. */
function holdStill(parent: Pick<CSSStyleSheet, "cssRules">): void {
  for (const rule of parent.cssRules) {
    if ("style" in rule && rule.style instanceof CSSStyleDeclaration) {
      const style = rule.style;
      const properties = Array.from({ length: style.length }, (_, index) => style.item(index));
      if (
        properties.includes("animation-name") &&
        style.getPropertyValue("animation-name") !== "none"
      ) {
        style.removeProperty("animation");
      }
      for (const property of properties) {
        if (embedsMovingImage(style.getPropertyValue(property))) style.removeProperty(property);
      }
    }
    if (isRuleParent(rule)) holdStill(rule);
  }
}

/**
 * Stops the theme's own animations, or lets them run again. `frozen` also stops it from using
 * the app's animations or embedded moving images.
 */
export function setThemeCssStill(still: boolean, frozen = false): void {
  if (still === keyframesHeld && frozen === frozenStill) return;
  keyframesHeld = still;
  frozenStill = frozen;
  const css = appliedCss;
  appliedCss = "";
  applyThemeCss(css);
}

const themeCssListeners = new Set<() => void>();

/**
 * The applied theme rules as text, after cleaning, and a way to hear when they change. A
 * constructed sheet belongs to one document, so a thread pop-out keeps its own copy.
 */
export function readAppliedThemeCss(): string {
  return themeSheet ? Array.from(themeSheet.cssRules, (rule) => rule.cssText).join("\n") : "";
}

export function subscribeThemeCss(listener: () => void): () => void {
  themeCssListeners.add(listener);
  return () => themeCssListeners.delete(listener);
}

export function applyThemeCss(css: string | undefined): void {
  if (typeof document === "undefined" || typeof CSSStyleSheet === "undefined") return;
  const next = css ?? "";
  if (next === appliedCss) return;
  if (!themeSheet) {
    // Adopted sheets order after the document's own, and they cannot hold @import.
    themeSheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, themeSheet];
  }
  try {
    themeSheet.replaceSync(withoutFetchingShorthands(next));
    stripFetches(themeSheet);
    if (keyframesHeld) dropKeyframes(themeSheet);
    if (frozenStill) holdStill(themeSheet);
  } catch (error) {
    // A half-cleaned sheet can still fetch; leave none applied so the next call retries.
    themeSheet.replaceSync("");
    appliedCss = "";
    for (const listener of themeCssListeners) listener();
    throw error;
  }
  appliedCss = next;
  for (const listener of themeCssListeners) listener();
}
