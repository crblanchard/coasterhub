#!/usr/bin/env python3
"""Android launcher icons and splash screens (2026-12-07), all cut from the
iPhone icon, so the two apps wear the same CH mark:

    python3 tools/render-android-icons.py

- ic_launcher.png      legacy square icon (rounded a little, as Android draws them)
- ic_launcher_round    legacy round icon
- ic_launcher_foreground  the adaptive icon's front layer, 108dp with the mark
                       inside the 66dp circle every launcher mask keeps
- splash.png           pre-Android-12 launch screen: the mark on the dark page
                       colour (12+ draws the icon on windowSplashScreenBackground)
"""
from PIL import Image, ImageDraw
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "app/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png")
RES = os.path.join(ROOT, "app/android/app/src/main/res")
icon = Image.open(SRC).convert("RGB")
BG = icon.getpixel((5, 5))
DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}

def mask(size, radius):
    m = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=radius * 4, fill=255)
    return m.resize((size, size), Image.LANCZOS)

def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)
    print("wrote", os.path.relpath(path, ROOT))

for d, k in DENS.items():
    n = round(48 * k)
    sq = icon.resize((n, n), Image.LANCZOS).convert("RGBA")
    a = sq.copy(); a.putalpha(mask(n, n // 6)); save(a, f"{RES}/mipmap-{d}/ic_launcher.png")
    r = sq.copy(); r.putalpha(mask(n, n // 2)); save(r, f"{RES}/mipmap-{d}/ic_launcher_round.png")
    # Adaptive front layer: the mark spans about 78% of the iPhone icon; the
    # safe circle is 66 of 108dp, so the icon is drawn at 0.78 of the layer.
    f = round(108 * k); inner = round(f * 0.78)
    fg = Image.new("RGB", (f, f), BG)
    fg.paste(icon.resize((inner, inner), Image.LANCZOS), ((f - inner) // 2, (f - inner) // 2))
    save(fg, f"{RES}/mipmap-{d}/ic_launcher_foreground.png")

# Launch screens, portrait and landscape: the mark at a fifth of the short side.
SPL = {"mdpi": (320, 480), "hdpi": (480, 800), "xhdpi": (720, 1280), "xxhdpi": (960, 1600), "xxxhdpi": (1280, 1920)}
def splash(w, h):
    s = Image.new("RGB", (w, h), BG)
    m = round(min(w, h) * 0.42)
    s.paste(icon.resize((m, m), Image.LANCZOS), ((w - m) // 2, (h - m) // 2))
    return s
for d, (w, h) in SPL.items():
    save(splash(w, h), f"{RES}/drawable-port-{d}/splash.png")
    save(splash(h, w), f"{RES}/drawable-land-{d}/splash.png")
save(splash(480, 320), f"{RES}/drawable/splash.png")
print("background #%02x%02x%02x" % BG)

# The notification icon: Android draws it as a white silhouette, so a colour
# icon turns into a white square. The mark's own pixels (anything far from the
# background) become the shape. 24dp.
def silhouette(n):
    big = icon.resize((n * 4, n * 4), Image.LANCZOS)
    a = Image.new("L", big.size)
    px, ap = big.load(), a.load()
    for y in range(big.size[1]):
        for x in range(big.size[0]):
            r, g, b = px[x, y]
            ap[x, y] = max(0, min(255, int((abs(r - BG[0]) + abs(g - BG[1]) + abs(b - BG[2])) * 1.4)))
    out = Image.new("RGBA", big.size, (255, 255, 255, 0)); out.putalpha(a)
    return out.resize((n, n), Image.LANCZOS)
for d, k in DENS.items():
    save(silhouette(round(24 * k)), f"{RES}/drawable-{d}/ic_stat_notify.png")

# The themed icon (Android 13+, 2026-12-22): the mark as one flat shape on the
# adaptive layer, same size and place as the foreground; the phone tints it from
# the wallpaper, light or dark. Only riders who turn themed icons on see it.
for d, k in DENS.items():
    f = round(108 * k); inner = round(f * 0.78)
    m = Image.new("RGBA", (f, f), (255, 255, 255, 0))
    m.paste(silhouette(inner), ((f - inner) // 2, (f - inner) // 2))
    save(m, f"{RES}/mipmap-{d}/ic_launcher_monochrome.png")
