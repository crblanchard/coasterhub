#!/usr/bin/env python3
"""The iOS launch image (2026-12-08): the wordmark, big, on the page's own
background, light or dark with the phone's appearance, sized and centred to
match the first frame of the web launch screen (launchIntro in app.js: 130pt x
2.2 wide, centred), which then folds it into CH. LaunchScreen.storyboard draws
this 2732px square aspect-fill, so on an iPhone about 0.32pt per pixel.
Sources: app/store-screenshots/wordmark-dark.png / wordmark-light.png."""
import json
from PIL import Image
D = "app/ios/App/App/Assets.xcassets/Splash.imageset/"
W = 890
LOOKS = {"": ("wordmark-light.png", (0xf5, 0xf5, 0xf3)), "-dark": ("wordmark-dark.png", (0x08, 0x0e, 0x20))}
images = []
for suffix, (src, bg) in LOOKS.items():
    word = Image.open("app/store-screenshots/" + src).convert("RGBA")
    word = word.resize((W, round(W * word.height / word.width)), Image.LANCZOS)
    im = Image.new("RGB", (2732, 2732), bg)
    im.paste(word, ((2732 - word.width) // 2, (2732 - word.height) // 2), word)
    name = "splash-2732x2732" + suffix + ".png"
    im.save(D + name, optimize=True)
    for scale in ("1x", "2x", "3x"):
        e = {"idiom": "universal", "filename": name, "scale": scale}
        if suffix: e["appearances"] = [{"appearance": "luminosity", "value": "dark"}]
        images.append(e)
json.dump({"images": images, "info": {"version": 1, "author": "xcode"}}, open(D + "Contents.json", "w"), indent=2)
