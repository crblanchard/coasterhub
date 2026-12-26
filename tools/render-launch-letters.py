#!/usr/bin/env python3
"""ch-launch-letters.png / -light.png: the launch screen's letters, one per row
(app.js chLetters, LAUNCH_CSS), cut from the clean app/store-screenshots/wordmark-*.png.

Each letter is taken whole, as a connected shape. The first set was cut by straight
columns, which left slivers of s, t, e and r on their neighbours' rows (Carter,
2026-12-26: "the ter in the middle look a little wonky"). Same layout as
logo-word.png: 508x120 units, Hub 11 units further right than in the source.
Needs pillow, numpy, scipy. Bump the ?v= on both in app.js after a run."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
U = 3                                   # pixels per unit
for src, out in (("dark", "ch-launch-letters.png"), ("light", "ch-launch-letters-light.png")):
    im = np.array(Image.open(f"app/store-screenshots/wordmark-{src}.png").convert("RGBA"))
    H, W = im.shape[:2]
    lab, n = nd.label(im[..., 3] > 0, np.ones((3, 3)))
    size = nd.sum(np.ones_like(lab), lab, range(1, n + 1))
    boxes = nd.find_objects(lab)
    big = sorted((i + 1 for i in range(n) if size[i] > 2000), key=lambda i: boxes[i - 1][1].start)
    # The track and the C open the wordmark and turn together: one row. The rest are o a s t e r H u b.
    assert len(big) == 11, [(i, boxes[i - 1][1]) for i in big]
    rows = [big[:2]] + [[i] for i in big[2:]]
    w = round(W * 120 * U / H)
    sheet = Image.new("RGBA", (508 * U, 1200 * U))
    for k, ids in enumerate(rows):
        a = im.copy(); a[~np.isin(lab, ids)] = 0
        # Premultiplied, so the shrunk edges keep the letter's own colour.
        f = a.astype(float); f[..., :3] *= f[..., 3:] / 255
        ch = [np.array(Image.fromarray(f[..., c].astype("float32")).resize((w, 120 * U), Image.LANCZOS)).clip(0, 255) for c in range(4)]
        r = np.stack(ch, -1); al = r[..., 3:]
        r[..., :3] = np.where(al > 0, r[..., :3] * 255 / np.maximum(al, 1e-3), 0)
        sheet.paste(Image.fromarray(r.clip(0, 255).round().astype("uint8"), "RGBA"), (508 * U - w if k >= 7 else 0, 120 * U * k))
    sheet.save(out, optimize=True)
