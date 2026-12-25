#!/usr/bin/env python3
"""The Battle Maze icons. python3 tools/make-icons.py  (Pillow only; this script and tools/art are the source, not the PNGs)

THE MOTIF: the labyrinth of the opening, engraved in gold, with a sword and a staff crossed over it, on the dark plate every button and
panel of the game is made of. The picture is art/logo.webp and the plate art/ui/panel.webp, both cut by tools/art. The
maskable copy keeps the picture inside the safe zone and leaves the gold rim out, since a launcher cuts it as it likes.
"""
import os
from PIL import Image, ImageEnhance
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "icons"); os.makedirs(OUT, exist_ok=True)
logo, plate = (Image.open(os.path.join(ROOT, "art", f)).convert("RGBA") for f in ("logo.webp", "ui/panel.webp"))
def draw(size, mask):
    S = 1024; k = plate.width; im = (plate.crop((k // 10, k // 10, k - k // 10, k - k // 10)) if mask else plate).resize((S, S), Image.LANCZOS); im = ImageEnhance.Brightness(im).enhance(1.25)
    w = int(S * (0.66 if mask else 0.88 if size > 64 else 1.0)); art = logo.resize((w, w), Image.LANCZOS); im.alpha_composite(art, ((S - w) // 2, (S - w) // 2)); im = im.convert("RGB").resize((size, size), Image.LANCZOS); return im.quantize(256, dither=Image.Dither.FLOYDSTEINBERG) if size > 256 else im
for n, s, m in [("icon-192", 192, 0), ("icon-512", 512, 0), ("icon-180", 180, 0), ("favicon-32", 32, 0), ("icon-512-maskable", 512, 1)]: draw(s, m).save(os.path.join(OUT, n + ".png"), optimize=True)
