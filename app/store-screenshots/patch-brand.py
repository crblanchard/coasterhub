#!/usr/bin/env python3
"""Carter's App Store screenshots with today's branding (2026-12-08): the header
becomes the current one (CH wordmark, orange back arrow, white bar) and the
heroes get the current skyline, drawn once, in place of the old one. Nothing
else in the screenshots changes (Carter: "Everything else is good except for
skyline and logo").

Inputs, in SRC: the original phone screenshots (<key>-image.png, 1206x2622),
headers rendered from the live site at 402pt @3x (h-<name>.png, 1206x186) and
the skyline rendered transparent at the site's hero heights (sky-336.png for
Home, sky-216.png for every other hero). Output: patched/<key>-image.png, which
make.py frames.
"""
import os, sys
from PIL import Image, ImageDraw

SRC = sys.argv[1] if len(sys.argv) > 1 else "."
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "patched")
os.makedirs(OUT, exist_ok=True)

HEADER = {  # every screenshot gets the plain wordmark header (Carter, 2026-12-08:
            # "replace them all with the new formatting for header")
    k: "tab" for k in ("07c48284 1b1158a2 eff9312f bfb5c7a3 2298be65 4f201867 "
                       "905c69ac da0484cb 9f97c8e6 4dccc93a b0643753").split()
}
SHEET = {"4dccc93a": (52, 258, 1154)}  # a sheet over the page: the header shows faintly above and beside it
TOP = 186                  # the header starts under the status bar
AV = (1086, 274, 52)       # the rider's picture: centre x, y, radius — kept

# Old skyline -> erase boxes (x0, y0, x1, y1) and where the new one sits.
# Home: 112pt tall, 6pt from the right; other heroes: 72pt, 12pt from the right
# (style.css), bottom on the hero's bottom edge, fading out with Home's band.
SKY = {
    "07c48284": dict(boxes=[(430, 985, 1206, 1250), (300, 1142, 430, 1250)], img="sky-336.png", right=18, bottom=1236, fade=(1120, 1240)),
    "4f201867": dict(boxes=[(430, 592, 1206, 790), (990, 540, 1206, 592), (720, 591, 990, 592)], under=(700, 570, 990, 592), teal=(430, 520, 990, 600), img="sky-216.png", right=36, bottom=790),
    "905c69ac": dict(boxes=[(430, 592, 1206, 782), (700, 520, 1206, 592)], teal=(430, 520, 990, 600), img="sky-216.png", right=36, bottom=782),
}

def row_fill(im, boxes):
    """Paint each box with the band's own colour for that row (taken at the
    left edge, where nothing is drawn), wiping the old rides."""
    px = im.load()
    for x0, y0, x1, y1 in boxes:
        for y in range(y0, y1):
            c = px[8, y]
            for x in range(x0, x1):
                px[x, y] = c

def teal_fill(im, box):
    """The old lift's top reaches up beside the subtitle, so it cannot be boxed
    out: wipe only its colour. Against the sky, the teal track pulls green away
    from red and closer to blue; black text pulls both gaps down, the blue
    link pushes both up — so neither text colour is touched."""
    px = im.load(); x0, y0, x1, y1 = box
    for y in range(y0, y1):
        br, bg_, bb = px[8, y]
        for x in range(x0, x1):
            r, g, b = px[x, y]
            if abs(r - br) + abs(g - bg_) + abs(b - bb) > 12 and (g - r) > (bg_ - br) + 4 and (b - g) < (bb - bg_) - 2:
                px[x, y] = (br, bg_, bb)

for f in sorted(os.listdir(SRC)):
    key = f.split("-")[0]
    if key not in HEADER or not f.endswith("-image.png"):
        continue
    im = Image.open(os.path.join(SRC, f)).convert("RGB")
    orig = im.copy()
    if HEADER[key]:
        h = Image.open(os.path.join(SRC, "h-" + HEADER[key] + ".png")).convert("RGB")
        im.paste(h, (0, TOP))
        m = Image.new("L", im.size, 0)
        x, y, r = AV
        ImageDraw.Draw(m).ellipse([x - r, y - r, x + r, y + r], fill=255)
        im.paste(orig, (0, 0), m)
        if key in SHEET:   # dimmed under the sheet's scrim, and the sheet stays on top
            x0, y0, x1 = SHEET[key]
            im = Image.blend(orig, im, 0.10)
            keep = Image.new("L", im.size, 0)
            ImageDraw.Draw(keep).rounded_rectangle([x0, y0, x1, im.size[1]], 40, fill=255)
            im.paste(orig, (0, 0), keep)
    if key in SKY:
        s = SKY[key]
        row_fill(im, s["boxes"])
        if "teal" in s: teal_fill(im, s["teal"])
        if "under" in s:   # the lift's lattice under the blue link: anything not bluer than the sky goes
            px = im.load(); x0, y0, x1, y1 = s["under"]
            for y in range(y0, y1):
                br, bg_, bb = px[8, y]
                for x in range(x0, x1):
                    r, g, b = px[x, y]
                    if (b - g) <= (bb - bg_) + 2: px[x, y] = (br, bg_, bb)
        sky = Image.open(os.path.join(SRC, s["img"])).convert("RGBA")
        if "fade" in s:   # Home's band fades into the page; the rides fade with it
            a0, a1 = s["fade"]
            top = s["bottom"] - sky.height
            A = sky.getchannel("A"); al = A.load()
            for yy in range(sky.height):
                Y = top + yy
                k = 1.0 if Y <= a0 else max(0.0, 1 - (Y - a0) / (a1 - a0))
                if k < 1:
                    for xx in range(sky.width):
                        al[xx, yy] = int(al[xx, yy] * k)
            sky.putalpha(A)
        im.paste(sky, (im.width - s["right"] - sky.width, s["bottom"] - sky.height), sky)
    im.save(os.path.join(OUT, f), optimize=True)
    print("patched", f)
