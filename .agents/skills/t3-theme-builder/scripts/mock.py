"""Screenshot a theme on a static copy of the app, and report what the chat column covers.

Writes mock-<id>.html and shot-*.png beside the theme in a mock/ folder, and <id>.preview.png beside the theme.
"""
import argparse
import math
import pathlib
import re
import sys

import mockpage
from themelib import load_json

SIDEBAR, TOPBAR = 264, 52
SHOTS = [("chat-1280", "closed", 1280, 800), ("chat-1440", "chat", 1440, 900), ("chat-1920", "closed", 1920, 1080),
         ("empty-1440", "empty", 1440, 900), ("typing-1440", "typing", 1440, 900), ("settings-1440", "settings", 1440, 900),
         ("dialog-1440", "dialog", 1440, 900)]
HTML = """<!doctype html><html lang="en" class="__CLASS__" data-theme-id="__ID__" style="__ROOT__--theme-background-image:url('__IMG__')">
<head><meta charset="utf-8"><title>mock</title><link rel="stylesheet" href="app.css"><style>__THEME__</style>
<style>html,body{margin:0;height:100%}</style></head><body><div id="app"></div>__TEMPLATES__
<script>const m=location.hash.slice(1)||"chat";document.getElementById("app").append(document.getElementById(m).content.cloneNode(true));
const q=document.querySelector(".messages-timeline-scroll");if(m==="typing"&&q){q.scrollTop=1e6}</script></body></html>"""
SPECIAL = {"terminalSelection": "terminal-selection-background"}


def kebab(role):
    return SPECIAL.get(role, re.sub(r"([A-Z])", lambda m: "-" + m[1].lower(), role))


def column_px(spec):
    return (spec.get("columnRem") or 46) * 16 + 48


def cover_report(spec, image_size):
    """The art is pinned bottom right; the column is centred in the area right of the sidebar."""
    art = spec.get("art", {})
    width, height = art.get("width", image_size[0]), art.get("height", image_size[1])
    margin, column = spec.get("minMargin", 260), column_px(spec)
    for vw, vh in ((1280, 800), (1440, 900), (1920, 1080)):
        area = vw - SIDEBAR
        shown = math.ceil(max(vw, vh * width / height) / width) * width
        cell = shown / width
        if area - column < margin:
            print(f"{vw}x{vh}: margins too thin, the column takes the whole area; no art while chatting")
            continue
        left = SIDEBAR + (area - column) / 2
        right = left + column
        line = f"{vw}x{vh}: {(area - column) / 2:.0f} px of art each side"
        for box in art.get("protect", []):
            x, y, w, h = box
            x0 = vw - shown + x * cell
            x1 = x0 + w * cell
            y0 = vh - height * cell + y * cell
            covered = max(0, min(x1, right) - max(x0, left)) / (x1 - x0)
            clipped = y0 < TOPBAR or x0 < SIDEBAR
            line += f"; box {x},{y},{w},{h}: {covered:.0%} under the column" + (", partly off view" if clipped else "")
        print(line)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("theme")
    parser.add_argument("--app-css", required=True, help="from find_app_css.py")
    parser.add_argument("--spec", help="adds the cover report for art.protect boxes")
    parser.add_argument("--browser", help="path to a Chromium executable, if Playwright has none of its own")
    parser.add_argument("--motion", action="store_true", help="check the art moves and the column does not")
    args = parser.parse_args()

    path = pathlib.Path(args.theme).resolve()
    theme_id, folder = path.stem, path.parent
    theme = load_json(path)
    image = next((folder / f"{theme_id}.{e}" for e in ("webp", "png", "jpg", "jpeg")
                  if (folder / f"{theme_id}.{e}").is_file()), None)
    if image is None:
        sys.exit(f"no background image {theme_id}.webp beside {path.name}")
    css_source = pathlib.Path(args.app_css)
    if not css_source.is_file():
        sys.exit(f"{css_source} does not exist; make it with find_app_css.py")

    out = folder / "mock"
    out.mkdir(exist_ok=True)
    (out / "app.css").write_bytes(css_source.read_bytes())
    root = "".join(f"--app-theme-{kebab(k)}:{v};" for k, v in theme.get("colors", {}).items())
    templates = "".join(f'<template id="{m}">{mockpage.page(m).replace("__NAME__", theme["name"])}</template>'
                        for m in {shot[1] for shot in SHOTS})
    html = (HTML.replace("__CLASS__", "dark" if theme["appearance"] == "dark" else "light")
            .replace("__ID__", theme_id).replace("__ROOT__", root).replace("__IMG__", image.as_uri())
            .replace("__THEME__", theme["css"]).replace("__TEMPLATES__", templates))
    page_path = out / f"mock-{theme_id}.html"
    page_path.write_text(html, encoding="utf-8")

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit(f"wrote {page_path}, but Playwright is not installed (see scripts/requirements.txt)")
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser)

        def open_page(mode, width, height):
            page = browser.new_page(viewport={"width": width, "height": height},
                                    color_scheme=theme["appearance"])
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"{page_path.as_uri()}#{mode}")
            page.evaluate("document.fonts.ready")
            page.wait_for_timeout(1200)
            return page

        for name, mode, width, height in SHOTS:
            page = open_page(mode, width, height)
            page.screenshot(path=out / f"shot-{name}.png")
            if name == "chat-1440":
                page.screenshot(path=folder / f"{theme_id}.preview.png")
            page.close()

        motion_problem = None
        if args.motion:
            import io

            import numpy as np
            from PIL import Image
            page = open_page("closed", 1440, 900)
            taken = []
            for _ in range(4):
                taken.append(np.array(Image.open(io.BytesIO(page.screenshot())).convert("RGB")))
                page.wait_for_timeout(700)
            page.close()
            moved = np.any([(t != taken[0]).any(2) for t in taken[1:]], axis=0)
            column = column_px(load_json(args.spec)) if args.spec else column_px({})
            left = int(SIDEBAR + (1440 - SIDEBAR - column) // 2)
            margins = int(moved[TOPBAR:, SIDEBAR:left].sum() + moved[TOPBAR:, left + column:].sum())
            # Skip the composer, whose caret blinks.
            behind_text = int(moved[TOPBAR:700, left + 2 : left + column - 2].sum())
            print(f"motion at 1440x900: {margins} pixels changed beside the column, {behind_text} behind the text")
            if margins == 0:
                motion_problem = "nothing moves beside the column"
            elif behind_text:
                motion_problem = "something moves behind the text"
        browser.close()

    if args.spec:
        from PIL import Image
        cover_report(load_json(args.spec), Image.open(image).size)
    print(f"screenshots in {out}, gallery preview {folder / (theme_id + '.preview.png')}")
    print("This is a mock of the app, not the app. Open the screenshots and look at them.")
    for error in errors:
        print("page error:", error)
    if motion_problem:
        sys.exit(f"FAIL {motion_problem}")


if __name__ == "__main__":
    main()
