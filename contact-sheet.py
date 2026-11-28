#!/usr/bin/env python3
"""contact-sheet.py — build a 2x2 contact sheet (1280x800) from the 4 shots."""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
SHOTS = ROOT / "screenshots"
OUT = ROOT / "contact-sheet.jpg"
FILES = ["01-cover.jpg", "02-run.jpg", "03-board.jpg", "04-title.jpg"]

def main():
    imgs = []
    for f in FILES:
        p = SHOTS / f
        im = Image.open(p).convert("RGB")
        im = im.resize((640, 400), Image.LANCZOS)
        imgs.append(im)
    sheet = Image.new("RGB", (1280, 800), (20, 10, 5))
    sheet.paste(imgs[0], (0, 0))
    sheet.paste(imgs[1], (640, 0))
    sheet.paste(imgs[2], (0, 400))
    sheet.paste(imgs[3], (640, 400))
    sheet.save(OUT, "JPEG", quality=82)
    print(OUT, OUT.stat().st_size, "bytes")

if __name__ == "__main__":
    main()
