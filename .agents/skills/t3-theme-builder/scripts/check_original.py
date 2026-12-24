"""Fail when the art reuses the reference image's pixels. Exits 1 on a copy.
Run it on anything that will be published; a private theme may use those pixels.
It can only catch copies, never clear art: it has passed a subject reused cell for cell.

Looks for patches of the reference, at many sizes, mirrored or recoloured, inside the art. It catches
pasting, resampling and close tracing of areas about 40 x 40 cells or larger; a smaller reused detail can
pass. It cannot judge a loose trace either: compare the two by eye as well.
"""
import argparse
import sys

import numpy as np
from PIL import Image

from check_frames import read_frames

TILE, STEP, MATCH, NEEDED = 24, 8, 0.9, 3
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


class Frame:
    def __init__(self, image):
        self.shape = image.shape
        self.spectrum = np.fft.rfft2(image)
        sums = np.pad(image, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
        squares = np.pad(image.astype(np.float64) ** 2, ((1, 0), (1, 0))).cumsum(0).cumsum(1)

        def window(t):
            return t[TILE:, TILE:] - t[:-TILE, TILE:] - t[TILE:, :-TILE] + t[:-TILE, :-TILE]

        self.spread = np.sqrt(np.maximum(window(squares) - window(sums.astype(np.float64)) ** 2 / TILE**2, 0))

    def best(self, tile):
        """Best absolute correlation of a tile anywhere in the frame, and where."""
        zero = tile - tile.mean()
        pad = np.zeros(self.shape, np.float32)
        pad[:TILE, :TILE] = zero[::-1, ::-1]
        product = np.fft.irfft2(self.spectrum * np.fft.rfft2(pad), self.shape)[TILE - 1 :, TILE - 1 :]
        # Flat windows cannot be a copy of a textured tile.
        score = np.where(self.spread > TILE * 6, np.abs(product) / (self.spread * np.linalg.norm(zero) + 1e-6), 0)
        where = np.unravel_index(int(score.argmax()), score.shape)
        return float(score[where]), where


def find_copy(frames, reference):
    """The strongest set of reference tiles that reappear with one common size, mirroring and offset."""
    prepared = [Frame(frames[i].astype(np.float32) @ LUMA) for i in sorted({0, len(frames) // 2})]
    worst = (0, 0.0, "")
    height = TILE
    while height <= 2 * frames.shape[1] and worst[0] < NEEDED:
        size = (max(TILE, round(reference.width * height / reference.height)), height)
        for name, image in (("", reference), ("mirrored ", reference.transpose(Image.Transpose.FLIP_LEFT_RIGHT))):
            for method in (Image.Resampling.BOX, Image.Resampling.NEAREST):
                scaled = np.array(image.resize(size, method), np.float32) @ LUMA
                tiles = [(y, x, scaled[y : y + TILE, x : x + TILE])
                         for y in range(0, scaled.shape[0] - TILE + 1, STEP)
                         for x in range(0, scaled.shape[1] - TILE + 1, STEP)]
                # The most detailed tiles identify a picture best.
                tiles = sorted((t for t in tiles if t[2].std() > 12), key=lambda t: -t[2].std())[:10]
                for frame in prepared:
                    found = []
                    for y, x, tile in tiles:
                        score, (fy, fx) = frame.best(tile)
                        if score >= MATCH:
                            found.append((int(fy) - y, int(fx) - x, score))
                    for dy, dx, _ in found:
                        group = [s for a, b, s in found if abs(a - dy) <= 1 and abs(b - dx) <= 1]
                        where = f"{name}reference at {size[0]}x{size[1]} cells, offset {dx},{dy}"
                        worst = max(worst, (len(group), max(group), where))
        height = max(height + 1, round(height * 1.04))
    return worst


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", help="the theme's background")
    parser.add_argument("reference", help="the reference picture, as the person gave it")
    args = parser.parse_args()
    frames, _, _ = read_frames(args.image)
    count, score, where = find_copy(frames, Image.open(args.reference).convert("RGB"))
    print(f"strongest match: {count} patches in agreement" + (f" (correlation {score:.2f}, {where})" if count else ""))
    if count >= NEEDED:
        print("FAIL the art copies the reference; draw it again from scratch")
        sys.exit(1)
    print("no copied patches found. This does NOT clear the art for publishing: a subject cut out, shifted or "
          "redrawn over the reference can pass. Compare the two by eye.")


if __name__ == "__main__":
    main()
