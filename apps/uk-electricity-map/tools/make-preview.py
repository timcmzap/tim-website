#!/usr/bin/env python3
"""
Generates the Open Graph / Twitter preview card for the UK electricity map.

Draws a stylised version of the diorama — sea, coast, pylons marching inland,
an industrial unit — plus the title, in the site's own palette. Deliberately
not a raw screenshot of the 3D scene: a share card is usually seen at a few
hundred pixels wide, where a photographic render turns to mush and a legible
title does the work.

Run from the app directory:

    python3 tools/make-preview.py

Writes ../public/preview.png (1200x630), which Vite copies into the build output.
Re-run it if the branding changes; it is not part of `npm run build`.
"""

import math
import os
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
# Written into the app's public/ directory, NOT straight into the build output:
# `npm run build` uses emptyOutDir, so anything placed in projects/ by hand is
# deleted on the next build. Vite copies public/ into the output every time.
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "preview.png")

# Site palette (light theme) from assets/styles.css.
BG = (255, 248, 240)
BG2 = (253, 239, 224)
INK = (26, 20, 16)
INK2 = (74, 64, 56)
INK3 = (138, 125, 112)
ACCENT = (255, 90, 31)
ACCENT2 = (255, 182, 39)
SEA = (94, 140, 168)
LAND = (124, 154, 98)
LAND2 = (147, 168, 111)
STEEL = (120, 128, 134)


def font(size, bold=False):
    """Best available system face. Falls back rather than dying."""
    candidates = (
        ["/System/Library/Fonts/Supplemental/Futura.ttc"] if bold else []
    ) + [
        "/System/Library/Fonts/HelveticaNeue.ttc",
        "/System/Library/Fonts/Helvetica.ttc",
        "/Library/Fonts/Arial.ttf",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size, index=1 if bold else 0)
            except Exception:
                try:
                    return ImageFont.truetype(path, size)
                except Exception:
                    continue
    return ImageFont.load_default()


img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img, "RGBA")

# --- Layout ---------------------------------------------------------------
# The top 340px is reserved for type on a solid ground; the diorama sits
# below it. Keeping them in separate bands means the title is always legible,
# which is the whole job of a share card.
HORIZON = 340

# --- Sea (left) and land (right) -----------------------------------------
d.polygon([(0, HORIZON), (415, HORIZON), (330, 630), (0, 630)], fill=SEA)
d.polygon([(415, HORIZON), (1200, HORIZON), (1200, 630), (330, 630)], fill=LAND)
# A low ridge on the skyline.
d.polygon(
    [(415, HORIZON), (620, HORIZON - 34), (830, HORIZON - 12), (1010, HORIZON - 40),
     (1200, HORIZON - 18), (1200, HORIZON)],
    fill=LAND2,
)


def turbine(x, base_y, scale=1.0):
    """Offshore turbine: tapered tower, three blades at rest."""
    h = 132 * scale
    hub = (x, base_y - h)
    d.line([(x, base_y), hub], fill=(238, 236, 231), width=max(2, int(6 * scale)))
    for ang in (-1.05, 1.05, 3.14159):
        d.line(
            [hub, (x + math.cos(ang) * 60 * scale, base_y - h + math.sin(ang) * 60 * scale)],
            fill=(246, 244, 240),
            width=max(2, int(5 * scale)),
        )
    r = 7 * scale
    d.ellipse([hub[0] - r, hub[1] - r, hub[0] + r, hub[1] + r], fill=(238, 236, 231))


def pylon(x, base_y, scale=1.0):
    """Lattice tower: splayed legs, waist, two crossarms."""
    h = 170 * scale
    top = base_y - h
    waist_y = top + h * 0.40
    spread = 26 * scale
    waist = 9 * scale
    w = max(2, int(4 * scale))
    for s_ in (-1, 1):
        d.line([(x + s_ * spread, base_y), (x + s_ * waist, waist_y)], fill=STEEL, width=w)
        d.line([(x + s_ * waist, waist_y), (x + s_ * waist * 0.8, top)], fill=STEEL, width=w)
    d.line([(x - spread, base_y), (x + waist * 0.8, top)], fill=STEEL, width=1)
    d.line([(x + spread, base_y), (x - waist * 0.8, top)], fill=STEEL, width=1)
    for f in (0.3, 0.6):
        y = base_y - h * f * 0.9
        r = spread * (1 - f) + waist * f
        d.line([(x - r, y), (x + r, y)], fill=STEEL, width=max(1, w - 1))
    for f, arm in ((0.68, 54), (0.87, 42)):
        y = base_y - h * f
        d.line([(x - arm * scale, y), (x + arm * scale, y)], fill=STEEL, width=w)
    d.line([(x, top), (x, top - 14 * scale)], fill=STEEL, width=w)
    return x, base_y - h * 0.68, 54 * scale


# Turbines, largest at the front.
for x, y, s in ((248, 452, 0.52), (128, 505, 0.72), (206, 604, 0.98)):
    turbine(x, y, s)

# Pylon line marching inland, shrinking with distance.
tops = []
for x, y, s in ((452, 612, 0.96), (672, 560, 0.76), (858, 520, 0.60), (1002, 490, 0.47)):
    tops.append(pylon(x, y, s))

for i in range(len(tops) - 1):
    (x1, y1, a1), (x2, y2, a2) = tops[i], tops[i + 1]
    for off in (-1, 1):
        sx, sy = x1 + a1 * off, y1
        ex, ey = x2 + a2 * off, y2
        d.line(
            [(sx, sy), ((sx + ex) / 2, (sy + ey) / 2 + 16), (ex, ey)],
            fill=(152, 158, 162), width=2, joint="curve",
        )

# The customer: a light-industrial unit at the end of the line.
d.polygon([(1096, 556), (1096, 505), (1148, 478), (1200, 505), (1200, 556)], fill=(219, 210, 197))
d.polygon([(1096, 505), (1148, 478), (1200, 505)], fill=(140, 130, 122))

# Flow dots: power out to the customer, money back the other way.
for i in range(10):
    t = i / 9
    d.ellipse(
        [420 + t * 640 - 5, 596 - t * 96 - math.sin(t * 3.14159) * 20 - 5,
         420 + t * 640 + 5, 596 - t * 96 - math.sin(t * 3.14159) * 20 + 5],
        fill=ACCENT2 + (240,),
    )
for i in range(8):
    t = i / 7
    d.ellipse(
        [1080 - t * 640 - 4, 620 - t * 34 - 4, 1080 - t * 640 + 4, 620 - t * 34 + 4],
        fill=ACCENT + (225,),
    )

# --- Type -----------------------------------------------------------------
d.text((72, 58), "INTERACTIVE EXPLAINER", font=font(21), fill=ACCENT)
d.text((72, 96), "How UK business", font=font(66, bold=True), fill=INK)
d.text((72, 166), "electricity works", font=font(66, bold=True), fill=INK)
d.text(
    (72, 250),
    "Follow the electron from an offshore turbine to a factory",
    font=font(25), fill=INK2,
)
d.text((72, 282), "meter \u2014 then follow the money back the other way.", font=font(25), fill=INK2)

# Byline sits on the solid band, never over the artwork.
url = "timcmaxwell.com"
uf = font(23)
d.text((W - 72 - d.textlength(url, font=uf), 62), url, font=uf, fill=INK3)

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
img.save(OUT, "PNG", optimize=True)
print(f"wrote {os.path.abspath(OUT)} ({os.path.getsize(OUT)} bytes)")
