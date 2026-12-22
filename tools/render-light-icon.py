#!/usr/bin/env python3
"""The iPhone's light app icon (Carter, 2026-12-22: "Add light icon"), recoloured
from the dark one: off-white tile, black CH, the same orange ring.

    python3 tools/render-light-icon.py

AppIcon-light.png is the asset catalogue's default and AppIcon-512@2x.png its
"dark" appearance (iOS 18+ switches; older iOS shows the light one). Android has
no light/dark icons, and tools/render-android-icons.py still cuts from the dark file."""
import os
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../app/ios/App/App/Assets.xcassets/AppIcon.appiconset/")
a = np.asarray(Image.open(D + "AppIcon-512@2x.png").convert("RGB")).astype(float)
bg, tile, ink = a[8, 8], np.array([248, 248, 246.0]), np.array([10, 10, 12.0])
al = np.clip((a.max(2) - bg.max()) / (255 - bg.max()), 0, 1)[..., None]   # how much mark covers each pixel
ring = ((a[..., 0] - a[..., 2]) > 40)[..., None]
colour = np.clip((a - bg * (1 - al)) / np.maximum(al, 0.05), 0, 255)
Image.fromarray((tile * (1 - al) + np.where(ring, colour, ink) * al).round().astype("uint8")).save(D + "AppIcon-light.png", optimize=True)
