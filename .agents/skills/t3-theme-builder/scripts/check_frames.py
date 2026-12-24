"""Animation safety and cost. Exits 1 on any failure."""
import argparse
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw

from themelib import MAX_IMAGE_BYTES

# Half-widths in cells, from the centre of the canvas.
MIDDLE, SEEN = 40, 100
# Rows of a 180-row canvas that a common window shows with a thread open; scaled for other sizes.
BANDS = (("top", 0, 50), ("centre", 50, 100), ("bottom", 100, 150))


def read_frames(path):
    image = Image.open(path)
    frames, durations = [], []
    for index in range(getattr(image, "n_frames", 1)):
        image.seek(index)
        image.load()
        frames.append(np.array(image.convert("RGB")))
        durations.append(image.info.get("duration", 0) / 1000)
    return np.stack(frames), durations, image.info.get("loop")


def flashes_per_second(luma, seconds):
    """Light-dark flashes a second in the busiest cell, from brightness frames."""
    state = np.where(luma[-1] > 128, 1, 0)
    flips = np.zeros(luma.shape[1:])
    for frame in luma:
        new = np.where(frame > 160, 1, np.where(frame < 96, 0, state))
        flips += new != state
        state = new
    return float(flips.max()) / 2 / seconds


def seam_jump(frames):
    """Whether the step from the last frame back to the first is bigger than any step inside the loop.

    Counts changed cells, total brightness change, and cells whose new colour was nowhere within two cells
    just before (something jumped rather than moved). Returns a description, or None.
    """
    if len(frames) < 3:
        return None
    packed = frames[..., 0].astype(np.int32) << 16 | frames[..., 1].astype(np.int32) << 8 | frames[..., 2]
    luma = frames.astype(np.float32) @ np.array([0.2126, 0.7152, 0.0722], np.float32)

    def measure(i):
        before, after = i, (i + 1) % len(frames)
        changed = packed[before] != packed[after]
        near = np.zeros_like(changed)
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                near |= np.roll(packed[before], (dy, dx), (0, 1)) == packed[after]
        return changed.sum(), np.abs(luma[after] - luma[before]).sum(), (changed & ~near).sum()

    steps = np.array([measure(i) for i in range(len(frames))], float)
    usual, seam = steps[:-1].max(0), steps[-1]
    for name, most, got, floor in zip(("cells changed", "brightness change", "cells that jumped"),
                                      usual, seam, (4, 200, 3)):
        if got > 1.5 * most + floor:
            return f"{name}: {got:.0f} at the restart, at most {most:.0f} inside the loop"
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image")
    parser.add_argument("--theme-art", action="store_true",
                        help="also check the composition: something ambient in the middle")
    parser.add_argument("--hero", action="append", default=[], metavar="x,y,w,h",
                        help="a character or hero object, in cells; repeatable; implies --theme-art")
    args = parser.parse_args()
    path = pathlib.Path(args.image)
    frames, durations, loop = read_frames(path)
    count, height, width = frames.shape[:3]
    seconds = sum(durations)
    problems, warnings = [], []

    size = path.stat().st_size
    decoded = count * width * height * 4 / 1e6
    print(f"{width}x{height}, {count} frames, {seconds:.1f} s, {size / 1024:.0f} KB on disk, {decoded:.0f} MB decoded")
    if size > MAX_IMAGE_BYTES:
        problems.append("image is over the 16 MB limit")
    if decoded > 100:
        warnings.append(f"{decoded:.0f} MB of decoded frames; use fewer frames or a smaller canvas")

    if count == 1:
        print("still image: no motion checks")
    else:
        if loop != 0:
            problems.append(f"loop is {loop}; it must loop forever (0)")
        changed = [float((frames[i] != frames[(i + 1) % count]).any(2).mean()) for i in range(count)]
        usual = float(np.median(changed[:-1]))
        print(f"cells changing per step: median {usual:.3%}, max {max(changed):.3%}, at the loop seam {changed[-1]:.3%}")
        if max(changed) == 0:
            problems.append("nothing moves")
        jump = seam_jump(frames)
        if jump:
            problems.append(f"the loop jumps when it restarts ({jump})")
        luma = frames.astype(np.float32) @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        flashes = flashes_per_second(luma, seconds)
        means = luma.mean((1, 2))
        step = float(np.abs(np.diff(np.append(means, means[0]))).max())
        print(f"worst cell: {flashes:.2f} light-dark flashes a second; largest whole-picture brightness step {step:.2f}/255")
        if flashes >= 3:
            problems.append("flashes 3 or more times a second; this is a seizure risk")
        elif flashes > 1:
            warnings.append("some cells flash more than once a second; that is not calm")
        if step > 3:
            warnings.append("the whole picture visibly pulses")

    if args.theme_art or args.hero:
        # The middle is for scenery and pattern: drawn and alive, with no character or hero object.
        middle = frames[:, :, width // 2 - MIDDLE : width // 2 + MIDDLE]
        _, counts = np.unique(middle[0].reshape(-1, 3), axis=0, return_counts=True)
        base = np.unique(middle[0].reshape(-1, 3), axis=0)[counts.argmax()]
        painted = (middle[0] != base).any(2)
        shares = {name: float(painted[start * height // 180 : end * height // 180].mean()) for name, start, end in BANDS}
        print("middle of the canvas, drawn over the base colour: "
              + ", ".join(f"{name} {share:.1%}" for name, share in shares.items()))
        for name, share in shares.items():
            if share < 0.02:
                problems.append(f"the {name} of the middle is empty; run ambient scenery or pattern the full height")

    if args.theme_art and not args.hero:
        warnings.append("no --hero boxes given, so no character was checked for position or cover")
    for box in args.hero:
        x, y, w, h = map(int, box.split(","))
        print(f"hero: {w}x{h} cells at {x},{y}")
        if x < 0 or y < 0 or x + w > width or y + h > height:
            problems.append(f"hero {box} is outside the image")
            continue
        if x < width // 2 + MIDDLE and x + w > width // 2 - MIDDLE:
            problems.append(f"hero {box} is in the middle; characters and hero objects go at the sides")
        if x < width // 2 - SEEN or x + w > width // 2 + SEEN:
            problems.append(f"hero {box} reaches past the cells that are always on screen "
                            f"({width // 2 - SEEN} to {width // 2 + SEEN})")
        base = np.unique(frames[0].reshape(-1, 3), axis=0, return_counts=True)
        base = base[0][base[1].argmax()]
        inside, outside = [], []
        if y > 0:
            inside.append(frames[0, y, x : x + w]); outside.append(frames[0, y - 1, x : x + w])
        if y + h < height:
            inside.append(frames[0, y + h - 1, x : x + w]); outside.append(frames[0, y + h, x : x + w])
        if x > 0:
            inside.append(frames[0, y : y + h, x]); outside.append(frames[0, y : y + h, x - 1])
        if x + w < width:
            inside.append(frames[0, y : y + h, x + w - 1]); outside.append(frames[0, y : y + h, x + w])
        a, b = np.concatenate(inside), np.concatenate(outside)
        crossing = int(((a != base).any(1) & (a == b).all(1)).sum())
        if crossing:
            warnings.append(f"hero {box}: the drawing carries on past the box in {crossing} places; is the box too small?")
        region = frames[:, y : y + h, x : x + w]
        _, counts = np.unique(region[0].reshape(-1, 3), axis=0, return_counts=True)
        if 1 - counts.max() / (w * h) < 0.15:
            problems.append(f"hero {box} is nearly one flat colour; nothing is drawn there")

    if args.hero:
        sheet = Image.fromarray(frames[0]).resize((width * 5, height * 5), Image.Resampling.NEAREST)
        pen = ImageDraw.Draw(sheet)
        for box in args.hero:
            x, y, w, h = map(int, box.split(","))
            pen.rectangle([x * 5, y * 5, (x + w) * 5 - 1, (y + h) * 5 - 1], outline=(255, 0, 255), width=2)
        target = path.with_name(f"{path.stem}.heroes.png")
        sheet.save(target)
        print(f"open {target}: every part of each character must be inside its box. No script can check that.")

    for warning in warnings:
        print("WARN", warning)
    for problem in problems:
        print("FAIL", problem)
    if not problems:
        print("OK")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
