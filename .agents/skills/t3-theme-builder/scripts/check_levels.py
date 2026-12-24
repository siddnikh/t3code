"""The three motion levels of one theme: <id>.webp (calm), <id>.still.webp and <id>.lively.webp.

Exits 1 if a level moves too much, the calm one draws the eye, or the three are not the same picture.
"""
import argparse
import pathlib
import sys

import numpy as np

from check_frames import MIDDLE, flashes_per_second, read_frames, seam_jump
from themelib import MAX_IMAGE_BYTES

# Share of the canvas that may change from one frame to the next, the loop seam included.
LIMITS = {"calm": 0.005, "lively": 0.02}
MIN_CALM_SECONDS = 8
MOVERS, MOVER_SIZE, MOVER_GAP = 4, 32, 3
# Near the chat (the middle plus this many cells each side) calm light changes softly or not at all.
NEAR, SOFT_STEP = MIDDLE + 16, 48
MAX_FLASHES = 1
STATIC_SHARE = 0.8
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def movers(mask):
    """Boxes (width, height) of the separate places that ever change."""
    height, width = mask.shape
    grown = np.zeros_like(mask)
    for y, x in zip(*np.nonzero(mask)):
        grown[max(0, y - MOVER_GAP) : y + MOVER_GAP + 1, max(0, x - MOVER_GAP) : x + MOVER_GAP + 1] = True
    boxes = []
    for y, x in zip(*np.nonzero(mask)):
        if not grown[y, x]:
            continue
        grown[y, x] = False
        todo, found = [(y, x)], []
        while todo:
            a, b = todo.pop()
            if mask[a, b]:
                found.append((a, b))
            for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= c < height and 0 <= d < width and grown[c, d]:
                    grown[c, d] = False
                    todo.append((c, d))
        ys, xs = zip(*found)
        boxes.append((int(max(xs) - min(xs) + 1), int(max(ys) - min(ys) + 1)))
    return boxes


def check(calm_path):
    calm_path = pathlib.Path(calm_path)
    paths = {"calm": calm_path, "still": calm_path.with_suffix(".still.webp"),
             "lively": calm_path.with_suffix(".lively.webp")}
    missing = [p.name for p in paths.values() if not p.is_file()]
    if missing:
        return [f"missing {', '.join(missing)}; every theme ships all three levels"]
    problems, levels = [], {}
    for name, path in paths.items():
        frames, durations, loop = read_frames(path)
        levels[name] = frames
        if path.stat().st_size > MAX_IMAGE_BYTES:
            problems.append(f"{name}: over the 16 MB limit")
        if name == "still":
            print(f"still: {len(frames)} frame")
            if len(frames) != 1:
                problems.append("still: must be a single frame")
            continue
        changed = [float((frames[i] != frames[(i + 1) % len(frames)]).any(2).mean()) for i in range(len(frames))]
        seconds = sum(durations)
        print(f"{name}: {len(frames)} frames, {seconds:.1f} s, at most {max(changed):.3%} of pixels change "
              f"per frame (limit {LIMITS[name]:.1%})")
        if max(changed) == 0:
            problems.append(f"{name}: nothing moves")
            continue
        if max(changed) >= LIMITS[name]:
            problems.append(f"{name}: {max(changed):.3%} of pixels change in one frame, over {LIMITS[name]:.1%}")
        if loop != 0:
            problems.append(f"{name}: does not loop forever")
        jump = seam_jump(frames)
        if jump:
            problems.append(f"{name}: the loop jumps when it restarts ({jump})")
        luma = frames.astype(np.float32) @ LUMA
        flashes = flashes_per_second(luma, seconds)
        if flashes > MAX_FLASHES:
            problems.append(f"{name}: flashes {flashes:.2f} times a second")
        if name != "calm":
            continue
        if seconds < MIN_CALM_SECONDS:
            problems.append(f"calm: the loop is {seconds:.1f} s; it must be {MIN_CALM_SECONDS} s or more")
        boxes = movers((frames != frames[0]).any(axis=(0, 3)))
        print(f"calm: {len(boxes)} moving places, sizes {', '.join(f'{w}x{h}' for w, h in boxes)}")
        if len(boxes) > MOVERS:
            problems.append(f"calm: {len(boxes)} moving places; at most {MOVERS}")
        if any(max(box) > MOVER_SIZE for box in boxes):
            problems.append(f"calm: something travels or is larger than {MOVER_SIZE} cells")
        middle = frames.shape[2] // 2
        near = luma[:, :, middle - NEAR : middle + NEAR]
        jump = float(np.abs(near - np.roll(near, -1, 0)).max())
        print(f"calm: largest brightness step near the chat {jump:.0f}/255")
        if jump > SOFT_STEP:
            problems.append(f"calm: something blinks or travels near the chat (a cell jumps {jump:.0f}/255)")

    shapes = {f.shape[1:] for f in levels.values()}
    if len(shapes) > 1:
        return problems + ["the three levels are not the same size"]
    calm, still, lively = levels["calm"], levels["still"], levels["lively"]
    static = ~((calm != calm[0]).any(axis=(0, 3)) | (lively != lively[0]).any(axis=(0, 3)))
    differ = float(((calm[0] != still[0]).any(2) | (lively[0] != still[0]).any(2))[static].mean()) if static.any() else 1.0
    print(f"composition: {static.mean():.1%} of the canvas never moves in any level; {differ:.2%} of that differs")
    if not any((frame == still[0]).all() for frame in calm):
        problems.append("still: is not one of the calm frames")
    if static.mean() < STATIC_SHARE or differ > 0.001:
        problems.append("the three levels are not the same composition")
    share = [float(np.mean([(f[i] != f[i - 1]).any(2).mean() for i in range(len(f))])) for f in (calm, lively)]
    if share[1] <= share[0]:
        problems.append("lively: does not move more than calm")
    return problems


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", help="<id>.webp; the other two are found beside it")
    args = parser.parse_args()
    problems = check(args.image)
    for problem in problems:
        print("FAIL", problem)
    if not problems:
        print("OK")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
