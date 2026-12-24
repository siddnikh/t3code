"""Copy a theme (json, the three motion levels, preview) into T3 Code's themes folder."""
import argparse
import os
import pathlib
import shutil
import sys
import time

from themelib import (ID_PATTERN, IMAGE_EXTENSIONS, MAX_CSS, MAX_IMAGE_BYTES, MAX_THEME_FILE_BYTES,
                      MAX_THEME_FILES, MAX_TOTAL_BYTES, load_json, themes_dir)


def copy_atomic(source, target):
    temporary = target.with_name(f".{target.name}.tmp")
    shutil.copyfile(source, temporary)
    os.replace(temporary, target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("theme", help="path to <id>.json; images are taken from the same folder")
    parser.add_argument("--themes-dir", help="default: $T3CODE_HOME/userdata/themes or ~/.t3/userdata/themes")
    parser.add_argument("--level", choices=("calm", "still", "lively"), default="calm",
                        help="which level becomes <id>.webp, the one stock T3 Code shows; builds with a motion "
                             "slider expect the default, calm")
    parser.add_argument("--force", action="store_true", help="replace an existing theme (old files are backed up)")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    source = pathlib.Path(args.theme).resolve()
    theme_id, folder = source.stem, source.parent
    target = themes_dir(args.themes_dir)
    if not ID_PATTERN.match(theme_id):
        sys.exit(f"invalid theme id {theme_id!r}")
    theme = load_json(source)
    if not theme.get("name") or theme.get("appearance") not in ("light", "dark"):
        sys.exit("theme needs a name and an appearance of light or dark")
    if len(theme.get("css", "")) > MAX_CSS or source.stat().st_size > MAX_THEME_FILE_BYTES:
        sys.exit("theme file or its css is over the size limit")

    levels = {name: folder / f"{name}.webp" for name in (theme_id, f"{theme_id}.still", f"{theme_id}.lively")}
    missing = [p.name for p in levels.values() if not p.is_file()]
    if missing:
        sys.exit(f"missing {', '.join(missing)} beside the theme; every theme ships all three levels")
    chosen = theme_id if args.level == "calm" else f"{theme_id}.{args.level}"
    images = [(levels[chosen if name == theme_id else name], name) for name in levels]
    preview = next((folder / f"{theme_id}.preview.{e}" for e in IMAGE_EXTENSIONS
                    if (folder / f"{theme_id}.preview.{e}").is_file()), None)
    if preview:
        images.append((preview, f"{theme_id}.preview"))
    else:
        print(f"note: no {theme_id}.preview image")
    copies = []
    for image, out_stem in images:
        if image.stat().st_size > MAX_IMAGE_BYTES:
            sys.exit(f"{image.name} is over 16 MB")
        copies.append((image, target / f"{out_stem}{image.suffix}"))
    copies.append((source, target / f"{theme_id}.json"))

    others = [p for p in target.glob("*.json") if p.stem != theme_id] if target.is_dir() else []
    if len(others) + 1 > MAX_THEME_FILES:
        sys.exit(f"the themes folder already holds {len(others)} themes (limit {MAX_THEME_FILES})")
    if sum(p.stat().st_size for p in others) + source.stat().st_size > MAX_TOTAL_BYTES:
        sys.exit("all theme files together would pass 2 MB")

    stems = [theme_id, f"{theme_id}.still", f"{theme_id}.lively", f"{theme_id}.preview"]
    existing = [p for s in stems for e in IMAGE_EXTENSIONS if (p := target / f"{s}.{e}").exists()]
    if (target / f"{theme_id}.json").exists():
        existing.append(target / f"{theme_id}.json")
    if existing and not args.force:
        sys.exit(f"already there: {', '.join(sorted(p.name for p in existing))}. "
                 "Look at them, then pass --force to replace (they are backed up).")

    backup = target.parent / "theme-backups" / f"{theme_id}-{time.strftime('%Y%m%d-%H%M%S')}"
    if args.dry_run:
        for path in existing:
            print(f"would back up {path.name} to {backup}")
        for src, dst in copies:
            print(f"would copy {src.name} -> {dst}")
        return

    target.mkdir(parents=True, exist_ok=True)
    incoming = {dst for _, dst in copies}
    if existing:
        backup.mkdir(parents=True)
        for path in existing:
            shutil.copy2(path, backup / path.name)
        print(f"backed up to {backup}")
    for src, dst in copies:
        copy_atomic(src, dst)
        print(f"installed {dst}")
    for path in existing:
        if path not in incoming:
            path.unlink()
            print(f"removed leftover {path.name} (it could hide the new image; a copy is in the backup)")


if __name__ == "__main__":
    main()
