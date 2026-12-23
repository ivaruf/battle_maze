#!/usr/bin/env python3
"""The Battle Maze icons. python3 tools/make-icons.py  (Pillow only; this script is the source, not the PNGs)

THE MOTIF: the brass labyrinth of the arena floor on petrol stone under a mint-glazed cap, with the two teams' shapes
meeting in it: a cyan chevron over a coral disc. Drawn at 4x and brought down with LANCZOS, opaque to its corners. The
maskable copy draws the same thing inside the safe zone.
"""
import os
from PIL import Image, ImageDraw
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons")
INK, STONE, DARK, MINT, BRASS, HI = (4, 18, 27), (22, 66, 86), (13, 44, 60), (127, 199, 174), (222, 154, 50), (255, 222, 146)
PATH = [(-6, 8), (-6, -6), (6, -6), (6, 6), (-3.4, 6), (-3.4, -3.4), (3.4, -3.4), (3.4, 3.4)]

def draw(size, inset):
    S = size * 4; im = Image.new("RGB", (S, S), STONE); d = ImageDraw.Draw(im); h = S / 8
    for r in range(9):
        y = r * h; d.line([(0, y), (S, y)], fill=DARK, width=max(1, S // 130))
        for c in range(-1, 6): x = (c + (r % 2) / 2) * h * 2; d.line([(x, y), (x, y + h)], fill=DARK, width=max(1, S // 130))
    if not inset: d.rectangle([0, 0, S, S * 0.055], fill=MINT); d.rectangle([0, S * 0.055, S, S * 0.07], fill=INK)
    u = S * (0.052 if not inset else 0.041); o = lambda p, k=0: (S / 2 + p[0] * u + k, S * 0.52 + p[1] * u + k)
    def line(w, col, k=0):
        P = [o(p, k) for p in PATH]; w = int(w * u); d.line(P, fill=col, width=w)
        for x, y in P: d.rectangle([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=col)
    line(2.1, INK, u * 0.2); line(1.5, BRASS); line(0.45, HI)
    ring = lambda box, col: d.ellipse(box, fill=col)
    x, y = o((0.9, 1.3)); r = u * 2.0; ring([x - r - u * .5, y - r - u * .5, x + r + u * .5, y + r + u * .5], INK); ring([x - r, y - r, x + r, y + r], (255, 107, 87))
    c = [(-3, -1.9), (-1.35, -1.9), (0, -0.3), (1.35, -1.9), (3, -1.9), (0, 2.1)]; P = [o((a * 1.05 - 0.5, b * 1.05 - 0.9)) for a, b in c]
    d.polygon(P, fill=INK); d.line(P + P[:2], fill=INK, width=int(u * 1.0), joint="curve"); d.polygon(P, fill=(47, 208, 207))
    return im.resize((size, size), Image.LANCZOS)
os.makedirs(OUT, exist_ok=True)
for n, s, i in [("icon-192", 192, 0), ("icon-512", 512, 0), ("icon-180", 180, 0), ("favicon-32", 32, 0), ("icon-512-maskable", 512, 1)]: draw(s, i).save(os.path.join(OUT, n + ".png"), optimize=True)
