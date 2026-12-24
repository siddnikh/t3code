"""Screenshot a theme on a static copy of the app, and check what stays visible and readable.

Writes mock-<id>.html and shot-*.png beside the theme in a mock/ folder, and <id>.preview.png beside the theme.
Exits 1 if the theme moves or resizes anything compared with the unthemed app, no drawn scenery shows in the middle,
a hero is covered on the new-thread screen, text outside a solid box drops below 4.5:1 against the
art behind it, or anything moves behind a text box.
"""
import argparse
import base64
import io
import math
import pathlib
import re
import sys

import numpy as np
from PIL import Image

import mockpage
from check_frames import read_frames
from themelib import load_json


TOPBAR = 52
# Least share of the chat column that must be visible drawn scenery, heroes not counted.
SCENERY = 0.004
SHOTS = [("chat-1280", "closed", 1280, 800), ("chat-1440", "chat", 1440, 900), ("chat-1920", "closed", 1920, 1080),
         ("empty-1280", "empty", 1280, 800), ("empty-1440", "empty", 1440, 900), ("empty-1920", "empty", 1920, 1080), ("typing-1440", "typing", 1440, 900), ("settings-1440", "settings", 1440, 900),
         ("dialog-1440", "dialog", 1440, 900)]
HTML = """<!doctype html><html lang="en" class="__CLASS__" data-theme-id="__ID__" style="__ROOT__--theme-background-image:url('__IMG__')">
<head><meta charset="utf-8"><title>mock</title><link rel="stylesheet" href="app.css"><style>__THEME__</style>
<style>html,body{margin:0;height:100%}</style></head><body><div id="app"></div>__TEMPLATES__
<script>const m=location.hash.slice(1)||"chat";document.getElementById("app").append(document.getElementById(m).content.cloneNode(true));
const q=document.querySelector(".messages-timeline-scroll");if(m==="typing"&&q){q.scrollTop=1e6}</script></body></html>"""
SPECIAL = {"terminalSelection": "terminal-selection-background"}


def kebab(role):
    return SPECIAL.get(role, re.sub(r"([A-Z])", lambda m: "-" + m[1].lower(), role))


CHECKED = ("chat-1280", "chat-1440", "chat-1920", "typing-1440", "empty-1280", "empty-1440", "empty-1920")
# Text in the chat area that has no solid box between it and the art.
UNCOVERED_JS = """() => {
  const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (colour) => {
    paint.clearRect(0, 0, 1, 1); paint.fillStyle = colour; paint.fillRect(0, 0, 1, 1);
    return Array.from(paint.getImageData(0, 0, 1, 1).data);
  };
  const out = [];
  for (const el of document.querySelectorAll("[data-chat-canvas] *")) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own.length) continue;
    const box = el.getBoundingClientRect();
    if (!box.width || box.bottom < 0 || box.top > innerHeight) continue;
    const layers = [];
    let solid = false;
    for (let node = el; node && !node.matches('[data-chat-canvas], [data-workspace-area="conversation"]'); node = node.parentElement) {
      const back = rgba(getComputedStyle(node).backgroundColor);
      if (back[3] >= 250) { solid = true; break; }
      if (back[3]) layers.unshift(back);
    }
    if (!solid) out.push({ text: own[0].textContent.trim().slice(0, 40), colour: rgba(getComputedStyle(el).color),
      layers, box: [box.left, box.top, box.right, box.bottom] });
  }
  return out;
}"""
# Everything that says how much room the chat has. Boxes may hug their text, so their own widths are not
# listed; the position of every line of text is.
LAYOUT_JS = """() => {
  const out = {};
  const put = (key, r) => { out[key] = [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 2) / 2); };
  for (const selector of ['[data-slot="sidebar"]', "[data-chat-header]", "[data-chat-column]", "[data-chat-canvas]",
      '[data-workspace-area="conversation"]', ".messages-timeline-scroll", ".chat-content-lane", ".chat-composer-lane",
      "[data-timeline-row-kind]", "[data-user-message-bubble]", ".chat-markdown-codeblock", ".chat-markdown-codeblock pre",
      ".chat-markdown-table-container", ".chat-markdown table", '[data-slot="composer-context-strip"]',
      '[data-slot="composer-host"]', ".composer-tiptap"]) {
    document.querySelectorAll(selector).forEach((e, i) => put(`${selector} #${i}`, e.getBoundingClientRect()));
  }
  document.querySelectorAll("[data-user-message-bubble]").forEach((e, i) => {
    out[`bubble max width #${i}`] = [parseFloat(getComputedStyle(e).maxWidth) || 0, 0, 0, 0];
  });
  const scroller = document.querySelector(".messages-timeline-scroll");
  if (scroller) out["scrollable area"] = [scroller.clientWidth, scroller.clientHeight, scroller.scrollHeight, 0];
  const walk = document.createTreeWalker(document.querySelector("[data-chat-column]"), NodeFilter.SHOW_TEXT);
  let n = 0;
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.textContent.trim()) continue;
    const range = document.createRange(); range.selectNodeContents(node);
    [...range.getClientRects()].forEach((r, i) => put(`text "${node.textContent.trim().slice(0, 30)}" #${n}.${i}`, r));
    n += 1;
  }
  return out;
}"""
# Contrast of text on solid surfaces, from the colours the page actually renders, not from the spec.
RENDERED_JS = """() => {
  const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (colour) => {
    paint.clearRect(0, 0, 1, 1); paint.fillStyle = colour; paint.fillRect(0, 0, 1, 1);
    return Array.from(paint.getImageData(0, 0, 1, 1).data);
  };
  const out = [];
  for (const el of document.querySelectorAll("#app *:not(svg, svg *)")) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    const box = el.getBoundingClientRect();
    if (!own.length || !box.width || box.bottom < 0 || box.top > innerHeight) continue;
    const layers = [];
    let back = null;
    for (let node = el; node && !node.matches('[data-workspace-area="conversation"]'); node = node.parentElement) {
      const colour = rgba(getComputedStyle(node).backgroundColor);
      if (colour[3] >= 250) { back = colour; break; }
      if (colour[3]) layers.unshift(colour);
    }
    if (back) out.push({ text: own[0].textContent.trim().slice(0, 40), colour: rgba(getComputedStyle(el).color), back, layers });
  }
  return out;
}"""


def rendered_contrast(page):
    over = lambda top, under: np.array(top[:3], float) * top[3] / 255 + under * (1 - top[3] / 255)
    lowest = None
    for item in page.evaluate(RENDERED_JS):
        back = np.array(item["back"][:3], float)
        for layer in item["layers"]:
            back = over(layer, back)
        light, dark = luminance(over(item["colour"], back)), luminance(back)
        ratio = float((max(light, dark) + 0.05) / (min(light, dark) + 0.05))
        if lowest is None or ratio < lowest[0]:
            lowest = (ratio, item["text"])
    return lowest


# A reply-sized box is a panel; an unboxed new-thread heading or sub-line sits straight on the art.
BOXES_JS = """() => {
  const solid = (e) => !/rgba\\(.*, 0\\)$|transparent/.test(getComputedStyle(e).backgroundColor);
  return {
    reply: [...document.querySelectorAll('[data-message-role="assistant"] > *, [data-message-role="assistant"] .chat-markdown')].some(solid),
    cramped: [...document.querySelectorAll(".chat-markdown-table-container")].some((table) => {
      const cell = table.querySelector("td, th");
      const range = document.createRange(); range.selectNodeContents(cell);
      const spread = Math.max(0, ...getComputedStyle(table).boxShadow.split(/,(?![^(]*\\))/)
        .map((s) => parseFloat((s.match(/-?[\\d.]+px/g) || [])[3]) || 0));
      return range.getBoundingClientRect().left - table.getBoundingClientRect().left + spread < 3;
    }),
    ringed: [...document.querySelectorAll(".chat-markdown-codeblock")].some((e) => getComputedStyle(e).boxShadow !== "none"),
    nested: [...document.querySelectorAll('[data-user-message-bubble] :is(p, ul, ol, blockquote, h1, h2, h3)')].some(solid),
    heading: [...document.querySelectorAll('[data-chat-composer-overlay] h1, [data-chat-composer-overlay] p')].filter((e) => !solid(e)).length,
  };
}"""
SOLID_BOXES_JS = """() => [...document.querySelectorAll(
  '[data-user-message-bubble], .chat-markdown > *, [data-timeline-row-kind]:not([data-timeline-row-kind="message"]) > *')]
  .map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })"""


def luminance(rgb):
    v = np.asarray(rgb, np.float64) / 255
    v = np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
    return v @ np.array([0.2126, 0.7152, 0.0722])


def flat_png(value):
    buffer = io.BytesIO()
    Image.new("RGB", (8, 5), (value,) * 3).save(buffer, "PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()


def geometry(page, width, height):
    """Where the art lands: (left, top, cell size) in screen pixels."""
    left, top, area = page.evaluate("""() => { const b = document.querySelector('[data-workspace-area="conversation"]')
      .getBoundingClientRect(); return [b.left, b.top, b.width]; }""")
    viewport = page.viewport_size
    shown = math.ceil(max(viewport["width"], viewport["height"] * width / height) / width) * width
    return left + (area - shown) / 2, top, shown / width


def box_clear(page, box, width, height):
    """Share of a box's cells that show the art untouched: swap the art for black, then
    white, and see how much of the difference reaches the screen at the centre of each cell."""
    shots = []
    for value in (0, 255):
        page.evaluate("(url) => document.documentElement.style.setProperty('--theme-background-image', `url(${url})`)",
                      flat_png(value))
        page.wait_for_timeout(250)
        shots.append(np.array(Image.open(io.BytesIO(page.screenshot())).convert("L"), float))
    through = (shots[1] - shots[0]) / 255
    left, top, cell = geometry(page, width, height)
    x, y, w, h = box
    xs = (left + (np.arange(x, x + w) + 0.5) * cell).astype(int)
    ys = (top + (np.arange(y, y + h) + 0.5) * cell).astype(int)
    xs = xs[(xs >= 0) & (xs < through.shape[1])]
    seen = through[np.ix_(ys[ys < through.shape[0]], xs)] > 0.95
    return float(seen.sum()) / (w * h)


def layout_changes(themed, plain):
    return [key for key in sorted(themed.keys() | plain.keys())
            if key not in themed or key not in plain or any(abs(a - b) > 0.5 for a, b in zip(themed[key], plain[key]))]


def scenery_mask(frame, heroes):
    """White where the middle scenery is drawn: not the base colour, and not part of a hero."""
    colours, counts = np.unique(frame.reshape(-1, 3), axis=0, return_counts=True)
    mask = (frame != colours[counts.argmax()]).any(2)
    for x, y, w, h in heroes:
        mask[y : y + h, x : x + w] = False
    buffer = io.BytesIO()
    Image.fromarray(mask.astype(np.uint8) * 255).save(buffer, "PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()


def scenery_seen(page, column, frame, heroes):
    """Share of the chat column, between header and composer, where drawn scenery reaches the screen."""
    shots = []
    for url in (flat_png(0), scenery_mask(frame, heroes)):
        page.evaluate("(url) => document.documentElement.style.setProperty('--theme-background-image', `url(${url})`)",
                      url)
        page.wait_for_timeout(250)
        shots.append(np.array(Image.open(io.BytesIO(page.screenshot())).convert("L"), float))
    left, top, right, bottom = column
    return float(((shots[1] - shots[0])[int(top) : int(bottom), int(left) : int(right)] > 153).mean())


def uncovered_contrast(page, frames, spec, chat):
    """Lowest contrast of any uncovered text against the worst art cell that can end up behind it."""
    height, width = frames.shape[1:3]
    canvas = np.array([int(spec["palette"]["canvas"][i : i + 2], 16) for i in (1, 3, 5)], float)
    left, top, cell = geometry(page, width, height)
    lowest = None
    for item in page.evaluate(UNCOVERED_JS):
        x0, y0, x1, y1 = item["box"]
        cx0, cx1 = max(0, int((x0 - left) / cell)), min(width, int((x1 - left) / cell) + 1)
        # Chat scrolls, so any row can end up behind a line of text; the new-thread screen does not.
        cy0, cy1 = (0, height) if chat else (max(0, int((y0 - top) / cell)), min(height, int((y1 - top) / cell) + 1))
        behind = np.unique(frames[:, cy0:cy1, cx0:cx1].reshape(-1, 3), axis=0).astype(float)
        if not len(behind):
            behind = canvas[None]
        for red, green, blue, a in item["layers"]:
            behind = np.array([red, green, blue]) * a / 255 + behind * (1 - a / 255)
        red, green, blue, a = item["colour"]
        text = np.array([red, green, blue]) * a / 255 + behind * (1 - a / 255)
        light, dark = luminance(text), luminance(behind)
        ratio = float(((np.maximum(light, dark) + 0.05) / (np.minimum(light, dark) + 0.05)).min())
        if lowest is None or ratio < lowest[0]:
            lowest = (ratio, item["text"])
    return lowest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("theme")
    parser.add_argument("--app-css", required=True, help="from find_app_css.py")
    parser.add_argument("--spec", required=True, help="the spec the theme was built from")
    parser.add_argument("--browser", help="path to a Chromium executable, if Playwright has none of its own")
    args = parser.parse_args()

    path = pathlib.Path(args.theme).resolve()
    theme_id, folder = path.stem, path.parent
    theme = load_json(path)
    image = next((folder / f"{theme_id}.{e}" for e in ("webp", "png", "jpg", "jpeg")
                  if (folder / f"{theme_id}.{e}").is_file()), None)
    if image is None:
        sys.exit(f"no background image {theme_id}.webp beside {path.name}")
    spec = load_json(args.spec)
    art_spec = spec.get("art", {})
    heroes = art_spec.get("heroes", [])
    frames, _, _ = read_frames(image)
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
    # The same app without the theme's CSS, to prove the theme takes no room from the chat.
    plain_path = out / f"mock-{theme_id}-plain.html"
    plain_path.write_text(html.replace(f"<style>{theme['css']}</style>", ""), encoding="utf-8")

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit(f"wrote {page_path}, but Playwright is not installed (see scripts/requirements.txt)")
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser)

        def open_page(mode, width, height, source=page_path):
            page = browser.new_page(viewport={"width": width, "height": height},
                                    color_scheme=theme["appearance"])
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"{source.as_uri()}#{mode}")
            page.evaluate("document.fonts.ready")
            page.wait_for_timeout(1200)
            return page

        problems = []
        if not heroes and art_spec.get("noCharacters"):
            print('WARN the spec says there are no characters ("noCharacters"), so nothing was checked for cover')
        elif not heroes:
            problems.append('art.heroes is empty, so no character can be checked for cover; list their boxes, '
                            'or set art.noCharacters to true if the theme really has none')
        art_height, art_width = frames.shape[1:3]
        for name, mode, width, height in SHOTS:
            page = open_page(mode, width, height)
            page.screenshot(path=out / f"shot-{name}.png")
            if name == "chat-1440":
                page.screenshot(path=folder / f"{theme_id}.preview.png")
            if name in CHECKED:
                plain = open_page(mode, width, height, plain_path)
                changed = layout_changes(page.evaluate(LAYOUT_JS), plain.evaluate(LAYOUT_JS))
                plain.close()
                if changed:
                    problems.append(f"{name}: the theme changes the layout ({len(changed)} elements, first: {changed[0]})")
                solid = rendered_contrast(page)
                if solid and solid[0] < 4.5:
                    problems.append(f"{name}: {solid[1]!r} renders at {solid[0]:.2f}:1 on its own surface")
                boxes = page.evaluate(BOXES_JS)
                if boxes["reply"]:
                    problems.append(f"{name}: a whole reply has one solid box, which acts as a panel; box each block")
                if boxes["ringed"]:
                    problems.append(f"{name}: a code block has a second outline around its own")
                if boxes["cramped"]:
                    problems.append(f"{name}: table text touches the edge of its box")
                if boxes["nested"]:
                    problems.append(f"{name}: a box inside a user message; the bubble is its only box")
                if boxes["heading"]:
                    problems.append(f"{name}: the new-thread heading or the line under it has no solid box")
                line = f"{name}: layout {'CHANGED' if changed else 'same as unthemed'}"
                worst = uncovered_contrast(page, frames, spec, chat=mode != "empty")
                line += f"; uncovered text lowest {worst[0]:.2f}:1 ({worst[1]!r})" if worst else "; no uncovered text"
                if mode == "empty":
                    for box in heroes:
                        clear = box_clear(page, box, art_width, art_height)
                        line += f"; hero at {box[0]},{box[1]} {clear:.0%} clear"
                        if clear < 0.9:
                            problems.append(f"{name}: the hero at {box[0]},{box[1]} is covered or cut off ({clear:.0%} clear)")
                elif mode != "typing":
                    column = page.evaluate("""() => { const a = document.querySelector('.chat-content-lane').getBoundingClientRect();
                      const c = document.querySelector('[data-slot="composer-host"]').getBoundingClientRect();
                      const h = document.querySelector('[data-chat-header]').getBoundingClientRect();
                      return [a.left, h.bottom, a.right, c.top]; }""")
                    seen = scenery_seen(page, column, frames[0], heroes)
                    line += f"; drawn scenery covers {seen:.2%} of the chat column"
                    if seen < SCENERY:
                        problems.append(f"{name}: almost no scenery shows in the middle with a chat open ({seen:.2%})")
                print(line)
                if worst and worst[0] < 4.5:
                    problems.append(f"{name}: {worst[1]!r} is {worst[0]:.2f}:1 against the art behind it")
            page.close()

        if len(frames) > 1:
            page = open_page("closed", 1440, 900)
            page.emulate_media(reduced_motion="reduce", color_scheme=theme["appearance"])
            page.wait_for_timeout(500)
            taken = []
            for _ in range(5):
                taken.append(np.array(Image.open(io.BytesIO(page.screenshot(animations="disabled")))))
                page.wait_for_timeout(1100)
            moving = int(np.any([(t != taken[0]).any(2) for t in taken[1:]], axis=0).sum())
            page.close()
            print(f"motion with reduced motion on: {moving} pixels changed")
            if moving:
                problems.append("the art still moves with reduced motion on")

            page = open_page("closed", 1440, 900)
            boxes = page.evaluate(SOLID_BOXES_JS)
            taken = []
            for _ in range(10):
                taken.append(np.array(Image.open(io.BytesIO(page.screenshot(animations="disabled"))).convert("RGB")))
                page.wait_for_timeout(1000)
            page.close()
            moved = np.any([(t != taken[0]).any(2) for t in taken[1:]], axis=0)
            showing = int(moved[TOPBAR:680].sum())
            # Inset past the rounded corners; rows faded out under the composer do not count.
            behind = sum(int(moved[max(0, int(y0) + 6) : max(0, min(680, int(y1) - 6)),
                                   max(0, int(x0) + 6) : max(0, int(x1) - 6)].sum()) for x0, y0, x1, y1 in boxes)
            print(f"motion at 1440x900: {showing} pixels changed on screen, {behind} inside text boxes")
            if not showing:
                problems.append("nothing moves on screen with a chat open")
            if behind:
                problems.append("something moves behind a text box")
        browser.close()

    print(f"screenshots in {out}, gallery preview {folder / (theme_id + '.preview.png')}")
    print("This is a mock of the app, not the app. Open the screenshots and look at them.")
    for error in errors:
        print("page error:", error)
    for problem in problems:
        print("FAIL", problem)
    if problems:
        sys.exit(1)
    print("OK")


if __name__ == "__main__":
    main()
