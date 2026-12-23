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

from PIL import Image

import artkit
from build_theme import build
from check_frames import read_frames

HERE = pathlib.Path(__file__).resolve().parent
THEME = "selftest-lantern"
W, H, FRAMES = 288, 180, 48
HERO = (46, 3, 40, 31)


def reference_image(path):
    """Stands in for the person's picture: a lantern with a face, 48 x 60 cells saved 8 px to a cell."""
    c = artkit.canvas(48, 60, "#17233d")
    artkit.ellipse(c, 24, 32, 17, 21, "#ffb35c")
    artkit.ellipse(c, 24, 32, 9, 21, "#ffc683")
    for x in (17, 31):
        artkit.ellipse(c, x, 28, 2, 3, "#201204")
    artkit.line(c, 18, 40, 30, 40, "#201204")
    artkit.line(c, 24, 0, 24, 11, "#46619a")
    artkit.polygon(c, [(2, 50), (12, 44), (10, 58)], "#7fe0b0")
    for k in range(6):
        artkit.line(c, 36 + k, 46 + 2 * k, 46, 46 + 2 * k, "#f2efe4")
    Image.fromarray(c).resize((384, 480), Image.Resampling.NEAREST).save(path)
    return c


def make_art(work):
    """Original art inspired by the reference: waves and stars through the middle, a lantern at one side."""
    frames = []
    for i in range(FRAMES):
        c = artkit.canvas(W, H, "#101a2e")
        for k in range(220):
            x, y = (k * 47) % W, 4 + (k * 53) % 136
            level = round(1 + artkit.wave(i, FRAMES, cycles=1 + k % 2, phase=k / 7))
            artkit.sparkle(c, x, y, level, "#f2efe4", "#b9c3da", "#46619a")
        for y in range(146, H, 7):
            for x in range(0, W, 2):
                artkit.put(c, x, y + 2 * artkit.wave(i, FRAMES, phase=x / 40 + y / 30), "#46619a")
        sway = round(2 * artkit.wave(i, FRAMES))
        artkit.line(c, 66, 0, 66 + sway, 7, "#46619a")
        artkit.ellipse(c, 66 + sway, 20, 17, 12, "#e8743b")
        for rib in range(-12, 13, 6):
            artkit.line(c, 54 + sway, 20 + rib, 78 + sway, 20 + rib, "#ffd98a")
        artkit.line(c, 60 + sway, 7, 72 + sway, 7, "#f2efe4")
        artkit.line(c, 66 + sway, 32, 66 + sway * 2, 33, "#7fe0b0")
        frames.append(c)
    artkit.save_loop(frames, work / "out", THEME)


def save_variant(work, name, edit):
    """The theme art with one change, for the cases that must fail."""
    frames, _, _ = read_frames(work / "out" / f"{THEME}.webp")
    images = [Image.fromarray(edit(f.copy())) for f in frames]
    path = work / f"{name}.webp"
    images[0].save(path, save_all=True, append_images=images[1:], duration=125, loop=0, lossless=True)
    return path


def paste(picture, x, y):
    def edit(frame):
        h, w = picture.shape[:2]
        frame[y : y + h, x : x + w] = picture
        return frame

    return edit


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

    reference = work / "reference.png"
    cells = reference_image(reference)
    make_art(work)
    spec = json.loads((HERE.parent / "assets" / "example-spec.json").read_text())
    spec.update(id=THEME, name="Selftest Lantern", extraCss="extra.css")
    spec["art"]["heroes"] = [list(HERO)]
    (work / "extra.css").write_text('.chat-markdown ul { list-style-type: "\\2726  "; }\n')
    (work / "spec.json").write_text(json.dumps(spec, indent=2))
    theme = build(work / "spec.json", out)

    hero = ",".join(map(str, HERO))
    art = out / f"{THEME}.webp"
    run("check_theme.py", theme, "--spec", work / "spec.json")
    run("check_frames.py", art, "--hero", hero)
    run("check_frames.py", out / f"{THEME}.still.webp", "--hero", hero)
    run("check_original.py", art, reference)
    for name, edit in (("pasted", paste(cells, 216, 90)), ("mirrored-recoloured", paste(255 - cells[:, ::-1], 20, 60)),
                       ("enlarged", paste(cells.repeat(2, 0).repeat(2, 1), 90, 40))):
        run("check_original.py", save_variant(work, name, edit), reference, fails=True)
    # Only the face, lifted into art that is otherwise original.
    run("check_original.py", save_variant(work, "face-only", paste(cells[12:52, 4:44], 220, 60)), reference, fails=True)

    broken = json.loads(theme.read_text())
    broken["colors"]["text"] = broken["colors"]["canvas"]
    broken["css"] += "\nbody { background: url(https://example.com/a.png); }\n"
    (work / "Bad_Id.json").write_text(json.dumps(broken))
    report = run("check_theme.py", work / "Bad_Id.json", fails=True)
    for expected in ("below 4.5", "loads a file", "invalid theme id"):
        if expected not in report:
            sys.exit(f"SELFTEST FAILED: check_theme did not report '{expected}'")
    # In the middle, past the visible edge, and on an empty patch.
    for box in ("124,3,40,31", "4,3,40,31", "46,100,40,31"):
        run("check_frames.py", art, "--hero", box, fails=True)

    def blank_middle(frame):
        frame[:, W // 2 - 40 : W // 2 + 40] = artkit.rgb("#101a2e")
        return frame

    def blank_top(frame):
        frame[:50, W // 2 - 40 : W // 2 + 40] = artkit.rgb("#101a2e")
        return frame

    def blank_column(frame):
        """Wider than the chat column at every size, keeping only the lantern."""
        frame[:, 90:230] = artkit.rgb("#101a2e")
        return frame

    run("check_frames.py", save_variant(work, "empty-middle", blank_middle), "--theme-art", fails=True)
    run("check_frames.py", save_variant(work, "empty-top", blank_top), "--theme-art", fails=True)

    css = work / "app.css"
    found = ["--from", args.app_css] if args.app_css else []
    result = subprocess.run([sys.executable, str(HERE / "find_app_css.py"), *found, "--out", str(css)],
                            capture_output=True, text=True)
    print(result.stdout + result.stderr, end="")
    if result.returncode == 0:
        extra = ["--browser", args.browser] if args.browser else []
        run("mock.py", theme, "--spec", work / "spec.json", "--app-css", css, *extra)

        def mock_must_fail(name, css_extra, expected):
            """A copy of the theme broken one way; mock.py has to say so."""
            folder = work / name
            folder.mkdir(exist_ok=True)
            data = json.loads(theme.read_text())
            data["css"] += css_extra
            (folder / theme.name).write_text(json.dumps(data))
            shutil.copy(art, folder / art.name)
            report = run("mock.py", folder / theme.name, "--spec", work / "spec.json", "--app-css", css, *extra, fails=True)
            if expected not in report:
                sys.exit(f"SELFTEST FAILED: mock.py did not report '{expected}'")

        def rule(name, selector, declarations, expected):
            mock_must_fail(name, f"\n{selector} {{ {declarations} }}\n", expected)

        area = '[data-workspace-area="conversation"]'
        rule("strip", f"{area}:has([data-timeline-row-kind])", "padding-top: 180px !important;", "changes the layout")
        rule("narrow", ":root", "--chat-content-max-width: 40rem;", "changes the layout")
        rule("padded", "[data-message-role=assistant] > *", "padding: 6px 12px !important;", "changes the layout")
        rule("panel", area, "background: #101a2e !important;", "almost no scenery shows")
        # Canvas left open but nothing drawn on it: only the sides have art.
        folder = work / "bare"
        folder.mkdir(exist_ok=True)
        shutil.copy(theme, folder / theme.name)
        shutil.copy(save_variant(work, "bare-middle", blank_column), folder / art.name)
        report = run("mock.py", folder / theme.name, "--spec", work / "spec.json", "--app-css", css, *extra, fails=True)
        if "almost no scenery shows" not in report:
            sys.exit("SELFTEST FAILED: mock.py passed a middle with nothing drawn in it")
        rule("covered", "[data-chat-composer-overlay] h1", "height: 20px; box-shadow: 0 0 0 400px #101a2e !important;",
             "covered or cut off")
        mock_must_fail("unboxed", "\n[data-timeline-row-kind] > *, [data-user-message-bubble] ~ *, "
                       '[data-timeline-row-kind="work"] * { background: transparent !important; box-shadow: none !important; '
                       "color: #46619a !important; }\n", "against the art behind it")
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
