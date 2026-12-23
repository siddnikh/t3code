"""Animation safety and cost. Exits 1 on any failure."""
import argparse
import pathlib
import sys

import numpy as np
from PIL import Image

from themelib import MAX_IMAGE_BYTES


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
    parser.add_argument("--protect", action="append", default=[], metavar="x,y,w,h",
                        help="box in cells that must be identical in every frame; repeatable")
    parser.add_argument("--source", help=".npy of the source cells for the first --protect box, compared exactly")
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

    for index, box in enumerate(args.protect):
        x, y, w, h = map(int, box.split(","))
        if x < 0 or y < 0 or x + w > width or y + h > height:
            problems.append(f"protected box {box} is outside the image")
            continue
        region = frames[:, y : y + h, x : x + w]
        moved = int((region != region[0]).any(axis=(0, 3)).sum())
        if moved:
            problems.append(f"protected box {box}: {moved} cells change between frames")
        if index == 0 and args.source:
            source = np.load(args.source)
            if source.shape != region[0].shape:
                problems.append(f"source cells are {source.shape}, the box is {region[0].shape}")
            elif (region != source).any():
                problems.append(f"protected box {box}: does not match the source cells")
        if not moved:
            print(f"protected box {box}: identical in all frames")

    for warning in warnings:
        print("WARN", warning)
    for problem in problems:
        print("FAIL", problem)
    if not problems:
        print("OK")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
