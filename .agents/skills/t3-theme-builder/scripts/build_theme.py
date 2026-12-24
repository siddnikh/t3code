"""spec.json -> <out>/<id>.json: every colour role plus the background CSS."""
import argparse
import base64
import json
import pathlib
import re

from themelib import ID_PATTERN, MAX_CSS, load_json

ASSETS = pathlib.Path(__file__).resolve().parent.parent / "assets"

ROLE_SOURCES = {
    "canvas": "canvas", "chrome": "side", "toolbar": "canvas", "toolbarForeground": "text", "toolbarBorder": "line",
    "toolbarControl": "surface", "toolbarControlForeground": "text", "toolbarControlHover": "line",
    "surface": "surface", "surfaceRaised": "raised", "surfaceOverlay": "overlay",
    "text": "text", "textMuted": "muted", "border": "line", "input": "strong", "focus": "accent",
    "accent": "accent", "accentForeground": "onAccent", "secondary": "raised", "secondaryForeground": "text",
    "muted": "surface", "mutedForeground": "muted", "placeholder": "faint", "secondaryLabel": "faint",
    "iconMuted": "faint", "error": "error", "errorForeground": "errorText", "errorSurface": "errorBg",
    "warning": "warn", "warningForeground": "warnText", "warningSurface": "warnBg",
    "update": "ok", "updateForeground": "ok", "updateSurface": "okBg",
    "accentSurface": "hover", "accentSurfaceForeground": "text",
    "messageSurface": "bubble", "messageForeground": "onBubble", "messageAction": "send",
    "messageActionForeground": "onSend", "messageActionHover": "sendHover",
    "codeBackground": "code", "codeForeground": "codeText",
    "searchMatchBackground": "bubble", "searchMatchForeground": "onBubble",
    "searchMatchActiveBackground": "send", "searchMatchActiveForeground": "onSend",
    "sidebar": "side", "sidebarForeground": "text", "sidebarMutedForeground": "muted",
    "sidebarControlSurface": "surface", "sidebarRowHover": "surface", "sidebarRowActive": "active",
    "sidebarRowSelected": "active", "sidebarBorder": "line",
    "terminalBackground": "code", "terminalForeground": "codeText", "terminalCursor": "send",
    "terminalSelection": "hover", "terminalScrollbar": "line", "terminalScrollbarHover": "strong",
}

# Colours of the app's default code theme, which CSS can remap.
TOKENS = [
    ("#737373", "comment"), ("#636363", "punct"), ("#ff678d", "keyword"), ("#9d6afb", "fn"), ("#d568ea", "type"),
    ("#69b1ff", "type"), ("#68cdf2", "number"), ("#64d1db", "number"), ("#61d5c0", "number"), ("#5ecc71", "string"),
    ("#60d199", "string"), ("#ffa359", "var"), ("#a3a3a3", "var"), ("#08c0ef", "operator"),
    ("#ffd452", "constant"), ("#ffab16", "constant"), ("#ff855e", "constant"), ("#fafafa", "plain"),
]


def code_map(syntax):
    rules = []
    for source, name in TOKENS:
        if name not in syntax:
            continue
        channels = ", ".join(str(int(source[i : i + 2], 16)) for i in (1, 3, 5))
        rules.append(f'.chat-markdown-codeblock :is([style*="{source}" i], [style*="rgb({channels})"]) '
                     f'{{ color: {syntax[name]} !important; }}')
    return "\n".join(rules) + "\n"


def backdrop(spec):
    palette, art = spec["palette"], spec["art"]
    width, height = art.get("width", 288), art.get("height", 180)
    edge = spec.get("edge", palette["strong"])
    grid_colour = art.get("grid")
    grid = ""
    if grid_colour:
        # Tiles as wide as the art and placed the same way, so lines fall exactly between cells.
        line = f"transparent 0 calc(var(--th-cell) - 1px), {grid_colour} 0 var(--th-cell)"
        grid = (f"repeating-linear-gradient(90deg, {line}) var(--th-x) 0 / var(--th-w) 100% no-repeat,\n    "
                f"repeating-linear-gradient({line}) 0 0 / 100% 100%,\n    ")
    css = (ASSETS / "backdrop.css").read_text(encoding="utf-8")
    values = {
        # Three classes beat the app's own theme selectors.
        "__SEL__": ".dark.dark.dark" if spec.get("appearance", "dark") == "dark" else ":root:not(.dark):not(.dark):not(.dark)",
        "__HALF_W__": str(width // 2), "__W__": str(width), "__H__": str(height),
        "__RATIO__": f"{100 * width / height:.3f}", "__RENDERING__": "pixelated" if art.get("pixelated", True) else "auto",
        "__SIDE__": palette["side"], "__SURFACE__": palette["surface"], "__ACCENT__": palette["accent"], "__CANVAS__": palette["canvas"], "__EDGE__": edge,
        "__LINE__": palette["line"], "__CODE__": palette["code"], "__LINK__": palette.get("link", palette["accent"]), "__GRID__": grid,
    }
    for key, value in values.items():
        css = css.replace(key, value)
    return css


def reduced_motion(still):
    """An animated image ignores the system setting, so swap in the still frame, carried in the CSS."""
    data = base64.b64encode(still.read_bytes()).decode()
    return ("@media (prefers-reduced-motion: reduce) {\n"
            '  [data-workspace-area="conversation"] {\n'
            f'    --theme-background-image: url("data:image/webp;base64,{data}") !important;\n'
            "  }\n}\n")


def build(spec_path, out_dir):
    spec_path = pathlib.Path(spec_path)
    spec = load_json(spec_path)
    if not ID_PATTERN.match(spec["id"]):
        raise SystemExit(f"invalid theme id {spec['id']!r}: lowercase letters, digits and hyphens")
    missing = sorted(set(ROLE_SOURCES.values()) - set(spec["palette"]))
    if missing:
        raise SystemExit(f"palette is missing: {', '.join(missing)}")
    palette = spec["palette"]
    colors = {role: palette[key] for role, key in ROLE_SOURCES.items()}
    colors.update(spec.get("colors", {}))
    css = f"/* {spec['name']} */\n" + backdrop(spec) + code_map(spec.get("syntax", {}))
    if spec.get("extraCss"):
        css += (spec_path.parent / spec["extraCss"]).read_text(encoding="utf-8")
    still = pathlib.Path(out_dir) / f"{spec['id']}.still.webp"
    if not still.is_file():
        raise SystemExit(f"{still} is missing; draw the art first (artkit.save_levels), the still frame goes in the css")
    css += reduced_motion(still)
    left = sorted(set(re.findall(r"__[A-Z][A-Z_]*__", css)))
    if left:
        raise SystemExit(f"backdrop.css has placeholders this script does not fill: {', '.join(left)}")
    if len(css) > MAX_CSS:
        raise SystemExit(f"css is {len(css)} characters; the limit is {MAX_CSS}")
    theme = {"name": spec["name"], "appearance": spec.get("appearance", "dark"),
             "canvas": colors["canvas"], "accent": colors["accent"], "colors": colors, "css": css}
    out = pathlib.Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    target = out / f"{spec['id']}.json"
    target.write_text(json.dumps(theme, indent=2) + "\n", encoding="utf-8")
    print(f"{target}  css {len(css)} characters")
    return target


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spec")
    parser.add_argument("--out", default="out")
    args = parser.parse_args()
    build(args.spec, args.out)
