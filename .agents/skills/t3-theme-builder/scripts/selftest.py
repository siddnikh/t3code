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
from check_frames import read_frames

HERE = pathlib.Path(__file__).resolve().parent
THEME = "selftest-lantern"
W, H, FRAMES = 288, 180, 80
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


def draw(i, frames, level):
    """A TEST FIXTURE, not a starting point: its even scatter of stars and rows of sine waves are the
    filler the craft section fails. It only gives the checks something to measure.
    Calm moves only the lantern's light and three small stars."""
    lively = level == "lively"
    c = artkit.canvas(W, H, "#101a2e")
    for k in range(220):
        x, y = (k * 47) % W, 4 + (k * 53) % 136
        size = round(1 + artkit.wave(i, frames, cycles=1 + k % 2, phase=k / 7)) if lively else 1
        artkit.sparkle(c, x, y, size, "#f2efe4", "#b9c3da", "#46619a")
    for k, (x, y) in enumerate(((118, 22), (170, 76), (132, 120))):
        glow = (1 + artkit.wave(i, frames, phase=k / 3)) / 2
        artkit.sparkle(c, x, y, 2, artkit.mix("#8fa0c4", "#f2efe4", glow), artkit.mix("#46619a", "#8fa0c4", glow), "#46619a")
    for y in range(146, H, 7):
        for x in range(0, W, 2):
            lift = 2 * artkit.wave(i if lively else 0, frames, phase=x / 40 + y / 30)
            artkit.put(c, x, y + lift, "#46619a")
    sway = round(2 * artkit.wave(i, frames)) if lively else 0
    artkit.line(c, 66, 0, 66 + sway, 7, "#46619a")
    if lively:
        rows, columns = np.mgrid[0:H, 0:W]
        band = lambda shift: (rows + columns - shift) // 8 % 4 == 0
        drift = (c == artkit.rgb("#101a2e")).all(2) & (band(i * 128 // frames) != band(0))
        c[drift] = artkit.rgb("#14213a")
    artkit.ellipse(c, 66 + sway, 20, 17, 12, "#e8743b")
    glow = (1 + artkit.wave(i, frames)) / 2
    for rib in range(-12, 13, 6):
        artkit.line(c, 54 + sway, 20 + rib, 78 + sway, 20 + rib, artkit.mix("#ffc96a", "#ffe6a8", glow))
    artkit.line(c, 60 + sway, 7, 72 + sway, 7, "#f2efe4")
    artkit.line(c, 66 + sway, 32, 66 + sway * 2, 33, "#7fe0b0")
    return c


def save_variant(work, name, edit):
    """The theme art with one change, for the cases that must fail."""
    frames, _, _ = read_frames(work / "out" / f"{THEME}.webp")
    images = [Image.fromarray(edit(f.copy())) for f in frames]
    path = work / f"{name}.webp"
    images[0].save(path, save_all=True, append_images=images[1:], duration=125, loop=0, lossless=True)
    return path


def levels_must_fail(work, art):
    """Copies of the three levels, each broken one way; check_levels.py has to say which."""
    calm, durations, _ = read_frames(art)

    def write(path, frames, seconds=10.0):
        images = [Image.fromarray(f) for f in frames]
        images[0].save(path, save_all=True, append_images=images[1:], duration=round(1000 * seconds / len(images)),
                       loop=0, lossless=True)

    def broken(name, expected, edit=None, level="", seconds=10.0, drop=""):
        folder = work / name
        folder.mkdir(exist_ok=True)
        for suffix in ("", ".still", ".lively"):
            shutil.copy(work / "out" / f"{THEME}{suffix}.webp", folder / f"{THEME}{suffix}.webp")
        if edit:
            write(folder / f"{THEME}{level}.webp", [edit(i, f.copy()) for i, f in enumerate(calm)], seconds)
        if drop:
            (folder / f"{THEME}{drop}.webp").unlink()
        report = run("check_levels.py", folder / art.name, fails=True)
        if expected not in report:
            sys.exit(f"SELFTEST FAILED: check_levels did not report '{expected}' for {name}")

    def block(x, y, w, h, colour, when=lambda i: i % 8 < 4):
        def edit(i, frame):
            if when(i):
                frame[y : y + h, x : x + w] = artkit.rgb(colour)
            return frame

        return edit

    def dots(i, frame):
        for k in range(6):
            block(220, 40 + 18 * k, 2, 2, "#46619a")(i + k, frame)
        return frame

    def travels(i, frame):
        frame[100 : 102, 200 + i : 202 + i] = artkit.rgb("#46619a")
        return frame

    broken("missing-level", "all three levels", drop=".lively")
    broken("busy-calm", "over 0.5%", block(210, 40, 24, 24, "#46619a"))
    broken("busy-lively", "over 15.0%", block(0, 0, W, 60, "#46619a"), ".lively")
    broken("static-lively", "barely moves", lambda i, f: f, ".lively")
    broken("short-loop", "8 s or more", lambda i, f: f, seconds=5.0)
    broken("many-movers", "moving places", dots)
    broken("travelling", "travels", travels)
    broken("blinking", "near the chat", block(150, 60, 3, 3, "#ffffff"))
    broken("other-picture", "same composition", block(0, 40, W, 100, "#46619a", when=lambda i: True), ".lively")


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
    artkit.save_levels(draw, out, THEME, frames=FRAMES)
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
    run("check_frames.py", out / f"{THEME}.lively.webp", "--hero", hero)
    run("check_levels.py", art)
    levels_must_fail(work, art)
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
    stale = json.loads(theme.read_text())
    stale["css"] = stale["css"].replace("var(--theme-background-image, none)", "__ART__")
    (work / "stale.json").write_text(json.dumps(stale))
    report = run("check_theme.py", work / "stale.json", fails=True)
    for expected in ("out of step", "never shows the background"):
        if expected not in report:
            sys.exit(f"SELFTEST FAILED: check_theme did not report '{expected}'")

    def snaps_back(durations_frames):
        """A light that ramps up through the loop and drops at the restart."""
        count = [0]

        def edit(frame):
            frame[60:63, 230:233] = artkit.rgb(artkit.mix("#101a2e", "#f2efe4", count[0] / durations_frames))
            count[0] += 1
            return frame

        return edit

    def teleports():
        """A dot drifting one cell at a time, then back at its start."""
        count = [0]

        def edit(frame):
            x = 196 + count[0] // 2
            frame[130:132, x : x + 2] = artkit.rgb("#ffffff")
            count[0] += 1
            return frame

        return edit

    for name, edit in (("snaps-back", snaps_back(FRAMES)), ("teleports", teleports())):
        report = run("check_frames.py", save_variant(work, name, edit), fails=True)
        if "jumps when it restarts" not in report:
            sys.exit(f"SELFTEST FAILED: check_frames missed the restart jump in {name}")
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
        rule("narrow-table", ".chat-markdown-table-container", "width: fit-content !important; max-width: 60% !important;",
             "changes the layout")
        rule("reply-box", "[data-message-role=assistant] > *", "background: #101a2e !important;", "acts as a panel")
        rule("bare-heading", "[data-chat-composer-overlay][data-chat-composer-overlay] p", "background: transparent !important;", "has no solid box")
        rule("wide-bubble", "[data-user-message-bubble]", "max-width: 100% !important;", "changes the layout")
        mock_must_fail("keeps-moving", "\n@media (prefers-reduced-motion: reduce) { "
                       '[data-workspace-area="conversation"] { --theme-background-image: '
                       f'url("{art.as_uri()}") !important; }} }}\n', "still moves with reduced motion")
        rule("dim-link", ".chat-markdown a", "color: #1c2a48 !important;", "renders at")
        rule("box-in-bubble", "[data-user-message-bubble] p", "background: #101a2e !important;", "inside a user message")
        rule("tight-table", ".chat-markdown-table-container", "box-shadow: 0 0 0 1px #46619a !important;", "touches the edge")
        rule("double-ring", ".chat-markdown-codeblock", "box-shadow: 0 0 0 4px #46619a !important;", "second outline")
        rule("bare-card", "[data-thread-details-card]", "background: transparent !important;", "against the art behind it")
        nobody = json.loads((work / "spec.json").read_text())
        nobody["art"]["heroes"] = []
        (work / "spec-nobody.json").write_text(json.dumps(nobody))
        (work / "nobody").mkdir(exist_ok=True)
        shutil.copy(theme, work / "nobody" / theme.name)
        shutil.copy(art, work / "nobody" / art.name)
        report = run("mock.py", work / "nobody" / theme.name, "--spec", work / "spec-nobody.json", "--app-css", css,
                     *extra, fails=True)
        if "art.heroes is empty" not in report:
            sys.exit("SELFTEST FAILED: mock.py skipped the character check without saying")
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
    for name in ("", ".still", ".lively"):
        if (themes / f"{THEME}{name}.webp").read_bytes() != (out / f"{THEME}{name}.webp").read_bytes():
            sys.exit("SELFTEST FAILED: install did not copy all three levels")
    run("install.py", theme, "--themes-dir", themes, "--level", "still", "--force")
    if (themes / f"{THEME}.png").exists() or (themes / f"{THEME}.webp").read_bytes() != (out / f"{THEME}.still.webp").read_bytes():
        sys.exit("SELFTEST FAILED: forced still install left the wrong files")
    print(f"SELFTEST PASSED  ({work})")


if __name__ == "__main__":
    main()
