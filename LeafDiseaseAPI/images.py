"""Decode bounded photo inputs and manage temporary, opaque result links."""
import os
from pathlib import Path
import re
import time

from PIL import Image, ImageOps

FORMATS = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG", ".webp": "WEBP"}
MAX_PIXELS = 20_000_000
TTL_SECONDS = 3600
# Accept both historical UUID_filename links and new UUID-only links.
RESULT_NAME = re.compile(r"(?:gradcam_)?[0-9a-f]{32}(?:_[\w.-]*)?\.(?:png|jpe?g|webp)")
_next_sweep = 0


def decode(stream, ext):
    with Image.open(stream, formats=[FORMATS[ext]]) as source:
        if source.width * source.height > MAX_PIXELS or getattr(source, "is_animated", False):
            raise ValueError("Expected a single, bounded photograph")
        ImageOps.exif_transpose(source, in_place=True)
        if source.mode == "RGB":
            source.thumbnail((1024, 1024))
        photo = source.convert("RGB")
        photo.thumbnail((1024, 1024))
        photo.info.clear()
        return photo


def result_path(folder, name):
    if not RESULT_NAME.fullmatch(name):
        return None
    path = Path(folder) / name
    try:
        if path.is_symlink() or not path.is_file():
            return None
        if time.time() - path.stat().st_mtime < TTL_SECONDS:
            return path
        path.unlink(missing_ok=True)
    except OSError:
        return None
    return None


def sweep(folder):
    global _next_sweep
    if time.monotonic() < _next_sweep:
        return
    _next_sweep = time.monotonic() + 300
    with os.scandir(folder) as entries:
        for entry in entries:
            result_path(folder, entry.name)
