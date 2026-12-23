"""Shared helpers. Standard library only."""
import json
import os
import pathlib
import re

ID_PATTERN = re.compile(r"^(?!(?:system|light|dark)$)[a-z0-9][a-z0-9-]{0,47}$")
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
IMAGE_EXTENSIONS = ("webp", "png", "jpg", "jpeg")
MAX_CSS = 100_000
MAX_IMAGE_BYTES = 16 * 1024 * 1024
MAX_THEME_FILES = 32
MAX_THEME_FILE_BYTES = 6 * MAX_CSS + 16 * 1024
MAX_TOTAL_BYTES = 2 * 1024 * 1024


def load_json(path):
    return json.loads(pathlib.Path(path).read_text(encoding="utf-8"))


def themes_dir(explicit=None):
    if explicit:
        return pathlib.Path(explicit).expanduser()
    home = os.environ.get("T3CODE_HOME") or "~/.t3"
    return pathlib.Path(home).expanduser() / "userdata" / "themes"


def luminance(colour):
    values = [int(colour[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    values = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values]
    return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2]


def contrast(a, b):
    high, low = sorted((luminance(a), luminance(b)), reverse=True)
    return (high + 0.05) / (low + 0.05)
