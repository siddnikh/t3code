"""Run every tool on a small synthetic image, installing only into a temporary folder.

Includes cases that must fail. Screenshots are skipped, with a message, when no app stylesheet is found.
"""
import argparse
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

import artkit
from build_theme import build

HERE = pathlib.Path(__file__).resolve().parent
THEME = "selftest-lantern"
W, H, FRAMES = 288, 180, 48
FACE = (216, 90, 48, 60)


def source_image(path):
    """A 48 x 60 cell lantern with a face on it, saved 8 px to a cell."""
    c = artkit.canvas(48, 60, "#17233d")
    artkit.ellipse(c, 24, 32, 17, 21, "#ffb35c")
    artkit.ellipse(c, 24, 32, 9, 21, "#ffc683")
    for x in (17, 31):
        artkit.ellipse(c, x, 28, 2, 3, "#201204")
    artkit.line(c, 18, 40, 30, 40, "#201204")
    artkit.line(c, 24, 0, 24, 11, "#46619a")
    Image.fromarray(c).resize((384, 480), Image.NEAREST).save(path)


def make_art(work):
    source_image(work / "source.png")
    cells = artkit.load_cells(work / "source.png", 48, 60)
    np.save(work / "source_cells.npy", cells)
    frames = []
    for i in range(FRAMES):
        c = artkit.canvas(W, H, "#101a2e")
        for k in range(60):
            x, y = (k * 47) % W, (k * 29) % 120
            level = round(1 + artkit.wave(i, FRAMES, cycles=1 + k % 2, phase=k / 7))
            artkit.sparkle(c, x, y, level, "#f2efe4", "#b9c3da", "#46619a")
        artkit.ellipse(c, 34, 46, 17, 17, "#f2efe4")
        artkit.ellipse(c, 42, 40, 15, 15, "#101a2e")
        for y in range(146, H, 7):
            for x in range(0, W, 2):
                artkit.put(c, x, y + 2 * artkit.wave(i, FRAMES, phase=x / 40 + y / 30), "#46619a")
        artkit.line(c, FACE[0] + 24, 0, FACE[0] + 24, FACE[1], "#46619a")
        artkit.paste(c, FACE[0], FACE[1], cells)
        frames.append(c)
    artkit.save_loop(frames, work / "out", THEME)


def run(script, *args, fails=False):
    result = subprocess.run([sys.executable, str(HERE / script), *map(str, args)], capture_output=True, text=True)
    print(f"$ {script} {' '.join(map(str, args))}\n{result.stdout}{result.stderr}", end="")
    if (result.returncode != 0) != fails:
        sys.exit(f"SELFTEST FAILED: {script} exited {result.returncode}, expected {'a failure' if fails else '0'}")
    return result.stdout


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", help="keep the output here instead of a temporary folder")
    parser.add_argument("--app-css", help="passed to find_app_css.py --from")
    parser.add_argument("--browser")
    args = parser.parse_args()
    work = pathlib.Path(args.work).resolve() if args.work else pathlib.Path(tempfile.mkdtemp(prefix="theme-selftest-"))
    work.mkdir(parents=True, exist_ok=True)
    out = work / "out"

    make_art(work)
    spec = json.loads((HERE.parent / "assets" / "example-spec.json").read_text())
    spec.update(id=THEME, name="Selftest Lantern", extraCss="extra.css")
    spec["art"]["protect"] = [list(FACE)]
    (work / "extra.css").write_text('.chat-markdown ul { list-style-type: "\\2726  "; }\n')
    (work / "spec.json").write_text(json.dumps(spec, indent=2))
    theme = build(work / "spec.json", out)

    box = ",".join(map(str, FACE))
    run("check_theme.py", theme, "--spec", work / "spec.json")
    run("check_frames.py", out / f"{THEME}.webp", "--protect", box, "--source", work / "source_cells.npy")
    run("check_frames.py", out / f"{THEME}.still.webp", "--protect", box)

    broken = json.loads(theme.read_text())
    broken["colors"]["text"] = broken["colors"]["canvas"]
    broken["css"] += "\nbody { background: url(https://example.com/a.png); }\n"
    (work / "Bad_Id.json").write_text(json.dumps(broken))
    report = run("check_theme.py", work / "Bad_Id.json", fails=True)
    for expected in ("below 4.5", "loads a file", "invalid theme id"):
        if expected not in report:
            sys.exit(f"SELFTEST FAILED: check_theme did not report '{expected}'")
    run("check_frames.py", out / f"{THEME}.webp", "--protect", "0,0,288,180", fails=True)

    css = work / "app.css"
    found = ["--from", args.app_css] if args.app_css else []
    result = subprocess.run([sys.executable, str(HERE / "find_app_css.py"), *found, "--out", str(css)],
                            capture_output=True, text=True)
    print(result.stdout + result.stderr, end="")
    if result.returncode == 0:
        extra = ["--browser", args.browser] if args.browser else []
        run("mock.py", theme, "--spec", work / "spec.json", "--app-css", css, "--motion", *extra)
    else:
        print("SKIPPED screenshots: no app stylesheet on this machine")

    themes = work / "themes"
    shutil.rmtree(themes, ignore_errors=True)
    run("install.py", theme, "--themes-dir", themes, "--dry-run")
    if themes.exists():
        sys.exit("SELFTEST FAILED: dry run wrote files")
    run("install.py", theme, "--themes-dir", themes)
    run("install.py", theme, "--themes-dir", themes, fails=True)
    (themes / f"{THEME}.png").write_bytes(b"old")
    run("install.py", theme, "--themes-dir", themes, "--still", "--force")
    if (themes / f"{THEME}.png").exists() or (themes / f"{THEME}.webp").read_bytes() != (out / f"{THEME}.still.webp").read_bytes():
        sys.exit("SELFTEST FAILED: forced still install left the wrong files")
    print(f"SELFTEST PASSED  ({work})")


if __name__ == "__main__":
    main()
