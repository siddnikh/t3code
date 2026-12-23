"""Drawing primitives for one-image-pixel-per-cell art. The composition is yours; this only saves typing.

A canvas is a uint8 array of shape (height, width, 3). Coordinates are cells.
"""
import math
import pathlib

import numpy as np
from PIL import Image, ImageDraw

TAU = 2 * math.pi


def rgb(colour):
    return np.array([int(colour[i : i + 2], 16) for i in (1, 3, 5)], np.uint8)


def canvas(width=288, height=180, colour="#000000"):
    return np.tile(rgb(colour), (height, width, 1))


def load_cells(path, cols, rows):
    """Sample the centre of each cell of an image already drawn on a cols x rows grid.
    For an image that is not on a grid, resize it yourself and judge the result by eye."""
    image = np.array(Image.open(path).convert("RGB"))
    ys = ((np.arange(rows) + 0.5) * image.shape[0] / rows).astype(int)
    xs = ((np.arange(cols) + 0.5) * image.shape[1] / cols).astype(int)
    return image[np.ix_(ys, xs)].copy()


def main_colours(cells, count=6):
    quantised = Image.fromarray(cells).quantize(count)
    palette = quantised.getpalette()
    ranked = sorted(quantised.getcolors(), reverse=True)
    return ["#%02x%02x%02x" % tuple(palette[i * 3 : i * 3 + 3]) for _, i in ranked]


def paste(c, x, y, cells, mask=None):
    """Top-left paste, clipped to the canvas. mask is a boolean array of the same height and width."""
    h, w = cells.shape[:2]
    y0, x0, y1, x1 = max(y, 0), max(x, 0), min(y + h, c.shape[0]), min(x + w, c.shape[1])
    if y1 <= y0 or x1 <= x0:
        return
    part = cells[y0 - y : y1 - y, x0 - x : x1 - x]
    keep = np.ones(part.shape[:2], bool) if mask is None else mask[y0 - y : y1 - y, x0 - x : x1 - x]
    c[y0:y1, x0:x1][keep] = part[keep]


def put(c, x, y, colour):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < c.shape[1] and 0 <= y < c.shape[0]:
        c[y, x] = rgb(colour)


def stamp(c, x, y, rows, colours):
    """A sprite from strings; '.' is transparent; (x, y) is its centre."""
    height, width = len(rows), max(map(len, rows))
    for j, row in enumerate(rows):
        for i, key in enumerate(row):
            if key != ".":
                put(c, x - width // 2 + i, y - height // 2 + j, colours[key])


def ellipse(c, x, y, rx, ry, colour):
    yy, xx = np.mgrid[0 : c.shape[0], 0 : c.shape[1]]
    c[((xx - x) / (rx + 0.35)) ** 2 + ((yy - y) / (ry + 0.35)) ** 2 <= 1] = rgb(colour)


def polygon(c, points, colour):
    mask = Image.new("1", (c.shape[1], c.shape[0]), 0)
    ImageDraw.Draw(mask).polygon([(round(a), round(b)) for a, b in points], fill=1)
    c[np.array(mask)] = rgb(colour)


def line(c, x0, y0, x1, y1, colour):
    steps = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    for k in range(steps + 1):
        put(c, x0 + (x1 - x0) * k / steps, y0 + (y1 - y0) * k / steps, colour)


def wave(frame, frames, cycles=1, phase=0.0):
    """-1..1, seamless over the loop as long as cycles is a whole number."""
    return math.sin(TAU * (cycles * frame / frames + phase))


def sparkle(c, x, y, level, core, mid, dim):
    """A four-point twinkle; level is 0..3."""
    if level <= 0:
        put(c, x, y, dim)
        return
    for k in range(1, level + 1):
        for dx, dy in ((k, 0), (-k, 0), (0, k), (0, -k)):
            put(c, x + dx, y + dy, mid if k < level else dim)
    put(c, x, y, core)


def save_loop(frames, out_dir, theme_id, ms=125, still_frame=0):
    """Write <id>.webp (lossless, looping), <id>.still.webp and a few large PNGs to look at."""
    out = pathlib.Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    images = [Image.fromarray(f) for f in frames]
    images[0].save(out / f"{theme_id}.webp", save_all=True, append_images=images[1:], duration=ms,
                   loop=0, lossless=True, quality=100, method=6)
    images[still_frame].save(out / f"{theme_id}.still.webp", lossless=True, quality=100, method=6)
    height, width = frames[0].shape[:2]
    for k in range(4):
        images[k * len(images) // 4].resize((width * 5, height * 5), Image.NEAREST).save(out / f"look-{k}.png")
