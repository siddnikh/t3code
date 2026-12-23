"""Animation safety and cost. Exits 1 on any failure."""
import argparse
import pathlib
import sys

import numpy as np
from PIL import Image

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
        if changed[-1] > max(3 * max(changed[:-1], default=0), 0.02):
            warnings.append("the step from the last frame to the first is much bigger than the others")
        luma = frames.astype(np.float32) @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        state = np.where(luma[-1] > 128, 1, 0)
        flips = np.zeros((height, width))
        for frame in luma:
            new = np.where(frame > 160, 1, np.where(frame < 96, 0, state))
            flips += new != state
            state = new
        flashes = float(flips.max()) / 2 / seconds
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
        alive = float((middle != middle[0]).any(axis=(0, 3)).mean())
        shares = {name: float(painted[start * height // 180 : end * height // 180].mean()) for name, start, end in BANDS}
        print("middle of the canvas, drawn over the base colour: "
              + ", ".join(f"{name} {share:.1%}" for name, share in shares.items())
              + f"; {alive:.1%} of cells ever change")
        for name, share in shares.items():
            if share < 0.02:
                problems.append(f"the {name} of the middle is empty; run ambient scenery or pattern the full height")
        if count > 1 and alive < 0.002:
            problems.append("nothing moves in the middle of the canvas")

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
        region = frames[:, y : y + h, x : x + w]
        _, counts = np.unique(region[0].reshape(-1, 3), axis=0, return_counts=True)
        if 1 - counts.max() / (w * h) < 0.15:
            problems.append(f"hero {box} is nearly one flat colour; nothing is drawn there")
        if count > 1 and (region != region[0]).any(axis=(0, 3)).mean() < 0.01:
            problems.append(f"hero {box} does not move")

    for warning in warnings:
        print("WARN", warning)
    for problem in problems:
        print("FAIL", problem)
    if not problems:
        print("OK")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
