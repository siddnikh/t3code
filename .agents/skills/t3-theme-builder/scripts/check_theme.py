"""Limits and text contrast for a theme file. Exits 1 on any failure."""
import argparse
import pathlib
import re
import sys

from themelib import HEX, ID_PATTERN, MAX_CSS, MAX_THEME_FILE_BYTES, contrast, load_json

PAIRS = [
    ("text", "canvas"), ("textMuted", "canvas"), ("secondaryLabel", "canvas"), ("text", "surface"),
    ("placeholder", "surface"), ("textMuted", "surfaceOverlay"), ("messageForeground", "messageSurface"),
    ("sidebarForeground", "sidebar"), ("sidebarMutedForeground", "sidebar"),
    ("sidebarForeground", "sidebarRowActive"), ("sidebarMutedForeground", "sidebarRowActive"),
    ("codeForeground", "codeBackground"), ("terminalForeground", "terminalBackground"),
    ("accentForeground", "accent"), ("accentSurfaceForeground", "accentSurface"),
    ("messageActionForeground", "messageAction"), ("errorForeground", "errorSurface"),
    ("warningForeground", "warningSurface"), ("updateForeground", "updateSurface"),
    ("searchMatchForeground", "searchMatchBackground"),
    ("searchMatchActiveForeground", "searchMatchActiveBackground"),
]


def css_problems(css):
    plain = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    problems = []
    if len(css) > MAX_CSS:
        problems.append(f"css is {len(css)} characters (limit {MAX_CSS})")
    if re.search(r"@import|image-set\(", plain, re.I):
        problems.append("css uses @import or image-set(), which the app refuses")
    for match in re.finditer(r"url\(\s*[\"']?([^\"')]*)", plain, re.I):
        if not match[1].lower().startswith(("data:", "#")):
            problems.append(f"css loads a file, which the app drops: url({match[1][:60]}")
    return problems


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("theme")
    parser.add_argument("--spec", help="adds its contrast list and syntax colours")
    parser.add_argument("--minimum", type=float, default=4.5)
    args = parser.parse_args()
    path = pathlib.Path(args.theme)
    theme = load_json(path)
    colors = theme.get("colors", {})
    problems = css_problems(theme.get("css", ""))
    if not ID_PATTERN.match(path.stem):
        problems.append(f"invalid theme id {path.stem!r}")
    if path.stat().st_size > MAX_THEME_FILE_BYTES:
        problems.append("theme file is too large")
    if theme.get("appearance") not in ("light", "dark"):
        problems.append("appearance must be light or dark")
    if not theme.get("name"):
        problems.append("name is missing")

    pairs = [(f"{a} on {b}", colors.get(a), colors.get(b)) for a, b in PAIRS]
    if args.spec:
        spec = load_json(args.spec)
        pairs += [tuple(row) for row in spec.get("contrast", [])]
        pairs += [(f"syntax {k}", v, colors.get("codeBackground")) for k, v in spec.get("syntax", {}).items()]
    lowest = None
    for name, fg, bg in pairs:
        if not (fg and bg and HEX.match(fg) and HEX.match(bg)):
            problems.append(f"{name}: both colours must be set as #rrggbb")
            continue
        ratio = contrast(fg, bg)
        lowest = min(lowest or (ratio, name), (ratio, name))
        if ratio < args.minimum:
            problems.append(f"{name}: {ratio:.2f}:1 is below {args.minimum}:1")

    print(f"{len(pairs)} colour pairs, css {len(theme.get('css', ''))} characters"
          + (f", lowest contrast {lowest[0]:.2f}:1 ({lowest[1]})" if lowest else ""))
    for problem in problems:
        print("FAIL", problem)
    if not problems:
        print("OK")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
