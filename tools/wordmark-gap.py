#!/usr/bin/env python3
"""Wider space between "Coaster" and "Hub" (Carter, 2026-12-08: "more space
between coaster and hub ... make it clear it's two words"). Opens a gap of
GAP/502 of the wordmark's width just before the H in every raster that draws
it: the header wordmarks, the fold-into-CH letter sprites (one letter per row;
H, u, b move right) and the app's launch sprites. Run once per source; the
widths in style.css / app.js / the pages follow (502 -> 520 units)."""
import sys
from PIL import Image
GAP, CUT = 18, 345          # in the 502-wide wordmark's units; 345 is between r and H

def widen(path, out=None):
    im = Image.open(path).convert("RGBA")
    k = im.width / 502
    cut, gap = round(CUT * k), round(GAP * k)
    new = Image.new("RGBA", (im.width + gap, im.height), (0, 0, 0, 0))
    new.paste(im.crop((0, 0, cut, im.height)), (0, 0))
    new.paste(im.crop((cut, 0, im.width, im.height)), (cut + gap, 0))
    new.save(out or path, optimize=True)
    print(path, im.size, "->", new.size)

def narrow(path, units=9, at=354, width=520):
    """Take `units` back out of the gap (Carter, later 2026-12-08: "a little
    too big. Just want it to clearly be a space"): drops the columns from `at`
    to `at + units` (of `width`), which widen() left fully transparent."""
    im = Image.open(path).convert("RGBA")
    k = im.width / width
    a, b = round(at * k), round((at + units) * k)
    assert im.crop((a, 0, b, im.height)).getextrema()[3][1] == 0, path + ": gap is not blank"
    new = Image.new("RGBA", (im.width - (b - a), im.height), (0, 0, 0, 0))
    new.paste(im.crop((0, 0, a, im.height)), (0, 0))
    new.paste(im.crop((b, 0, im.width, im.height)), (a, 0))
    new.save(path, optimize=True)
    print(path, im.size, "->", new.size)

if __name__ == "__main__":
    if sys.argv[1] == "--narrow":
        for p in sys.argv[2:]: narrow(p)
    else:
        for p in sys.argv[1:]: widen(p)
