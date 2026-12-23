"""Copy T3 Code's compiled stylesheet out of an installed desktop app or a built checkout.

Standard library only. Reads the app; never changes it.
"""
import argparse
import glob
import json
import pathlib
import struct
import sys

APP_GLOBS = [
    "/Applications/T3 Code*.app/Contents/Resources/app.asar",
    "~/Applications/T3 Code*.app/Contents/Resources/app.asar",
    "~/AppData/Local/Programs/*/resources/app.asar",
    "/opt/T3 Code*/resources/app.asar",
]
CHECKOUT_GLOBS = ["apps/server/dist/client/assets/*.css", "apps/web/dist/assets/*.css"]


def asar_css(path):
    with open(path, "rb") as handle:
        _, header_size, _, json_size = struct.unpack("<4I", handle.read(16))
        header = json.loads(handle.read(json_size))
        base = 8 + header_size

        def walk(node, prefix=""):
            for name, entry in node.get("files", {}).items():
                if "files" in entry:
                    yield from walk(entry, prefix + name + "/")
                else:
                    yield prefix + name, entry

        styles = [(name, e) for name, e in walk(header)
                  if name.endswith(".css") and "node_modules" not in name and "offset" in e]
        if not styles:
            return None
        _, entry = max(styles, key=lambda item: item[1]["size"])
        handle.seek(base + int(entry["offset"]))
        return handle.read(entry["size"])


def from_path(path):
    path = pathlib.Path(path).expanduser()
    if path.suffix == ".asar":
        return asar_css(path)
    if path.suffix == ".css":
        return path.read_bytes()
    files = [f for pattern in CHECKOUT_GLOBS for f in path.glob(pattern)]
    return max(files, key=lambda f: f.stat().st_size).read_bytes() if files else None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from", dest="source", help="an app.asar, a .css file or a built T3 Code checkout")
    parser.add_argument("--out", default="app.css")
    args = parser.parse_args()
    candidates = [args.source] if args.source else [
        p for pattern in APP_GLOBS for p in sorted(glob.glob(str(pathlib.Path(pattern).expanduser())))]
    for candidate in candidates:
        css = from_path(candidate)
        if css:
            pathlib.Path(args.out).write_bytes(css)
            print(f"{args.out}  {len(css)} bytes from {candidate}")
            return
    sys.exit("No T3 Code stylesheet found. Pass --from <app.asar | checkout after a build | app.css>.")


if __name__ == "__main__":
    main()
