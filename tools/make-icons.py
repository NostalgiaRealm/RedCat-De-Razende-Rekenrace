#!/usr/bin/env python3
"""The original icon of the Dutch CD (rcreken.ico) in the formats of the desktop systems: larger by whole pixels, nothing drawn.
usage: make-icons.py [rcreken.ico]"""
import sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
out = root / 'desktop/icons'
out.mkdir(parents=True, exist_ok=True)
src = Image.open(sys.argv[1] if len(sys.argv) > 1 else root / 'work/discs/nl/rcreken.ico').convert('RGBA')
print(src.size)


def big(n):
    return src.resize((n, n), Image.NEAREST)


big(512).save(out / 'icon.png', optimize=True)
big(256).save(out / 'icon.ico', sizes=[(n, n) for n in (32, 48, 64, 128, 256)], append_images=[big(n) for n in (32, 48, 64, 128)])
big(1024).save(out / 'icon.icns', append_images=[big(n) for n in (32, 64, 128, 256, 512)])
