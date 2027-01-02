#!/usr/bin/env python3
"""Crop and shrink the project screenshots for the cards.

Reads data/projects.json and data/shots/, writes data/pictures/*.webp.
build.mjs runs this first. A picture is redone only when its screenshot, its
crop or a setting below changed, so the daily build needs no Pillow and never
commits re-encoded copies of the same picture.

"crop" and "lead" are [left, top, width] in pixels of the screenshot. Height
follows from the card. Where a crop reaches outside the screenshot, the colour of
its bottom left corner continues.
"""

import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "data" / "shots"
OUT = ROOT / "data" / "pictures"
MANIFEST = OUT / "manifest.json"

# Width, height and which crop to use. About twice the size a card is drawn at.
SIZES = {"lead": (1480, 832, "lead"), "card": (840, 525, "crop"), "small": (624, 390, "crop")}
# A card embeds its picture as base64, a third larger. This keeps it under 120 kB.
LIMIT = 84_000
NEEDS_PILLOW = 3


def cut(source: Path, crop: "list[int] | None", size: "tuple[int, int]"):
    from PIL import Image

    image = Image.open(source).convert("RGB")
    left, top, width = crop or (0, 0, image.width)
    height = round(width * size[1] / size[0])
    canvas = Image.new("RGB", (width, height), image.getpixel((0, image.height - 1)))
    canvas.paste(image, (-left, -top))
    return canvas.resize(size, Image.LANCZOS)


def save(picture, target: Path, limit: int) -> None:
    """Lower the quality until the file fits."""
    for quality in range(86, 30, -4):
        picture.save(target, "WEBP", quality=quality, method=6)
        if target.stat().st_size <= limit:
            break
    print(f"· picture: {target.name}, quality {quality}, {target.stat().st_size / 1024:.0f} kB")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    known = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    wanted = {}
    first = True
    for project in json.loads((ROOT / "data" / "projects.json").read_text()):
        shot = project.get("shot")
        # Without "lead" the large picture uses the same crop as the small one.
        files = {f"-{theme}": f for theme, f in shot.items()} if isinstance(shot, dict) else {"": shot}
        if project.get("draft") or not all(f and (SHOTS / f).exists() for f in files.values()):
            continue  # build.mjs explains what is missing
        sizes = {k: v for k, v in SIZES.items() if first or k != "lead"}
        first = False
        for theme, name in files.items():
            source = SHOTS / name
            for kind, (width, height, field) in sizes.items():
                crop = project.get(field) or project.get("crop")
                limit = LIMIT // len(files)
                target = f"{project['repo'].lower()}{theme}-{kind}.webp"
                key = json.dumps([crop, width, height, limit]).encode() + source.read_bytes()
                wanted[target] = hashlib.sha256(key).hexdigest()[:16]
                if known.get(target) == wanted[target] and (OUT / target).exists():
                    continue
                try:
                    picture = cut(source, crop, (width, height))
                except ImportError:
                    print("New screenshots need Pillow: python3 -m pip install pillow", file=sys.stderr)
                    sys.exit(NEEDS_PILLOW)
                save(picture, OUT / target, limit)
    for old in OUT.glob("*.webp"):
        if old.name not in wanted:
            old.unlink()
    MANIFEST.write_text(json.dumps(wanted, indent=2) + "\n")


if __name__ == "__main__":
    main()
