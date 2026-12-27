#!/usr/bin/env python3
"""
Turns a 2x screenshot of the share-card layout into public/preview.jpg.

The card is the light poster with the title over it, photographed at 1200x630
with tools/shots.mjs (see "Share image" in the README for the job). Run:

    python3 tools/make-preview.py path/to/preview.jpg
"""
import os
import sys
from PIL import Image

out = os.path.join(os.path.dirname(__file__), "..", "public", "preview.jpg")
Image.open(sys.argv[1]).convert("RGB").resize((1200, 630), Image.LANCZOS).save(out, quality=86, optimize=True)
print(out, os.path.getsize(out) // 1024, "KB")
