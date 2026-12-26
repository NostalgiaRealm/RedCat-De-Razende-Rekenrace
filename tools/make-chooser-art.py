#!/usr/bin/env python3
"""The pictures and sounds of the language chooser (source/ui/chooser.js), out of the files of the game: the ground of the
first track, its START sign with another name on it, RedCat's 32 driving pictures, the letters of the German menu.
usage: make-chooser-art.py DUTCH_DISC GERMAN_DISC    (unpacked; writes source/assets/chooser/)
"""
import struct
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent / 'lib'))
from pictures import Font, Race, find

ROOT = Path(__file__).parent.parent
OUT = ROOT / 'source/assets/chooser'
nl, de = (Path(p) for p in sys.argv[1:3])
OUT.mkdir(parents=True, exist_ok=True)
race = Race(nl)
font = Font(find(de, 'DC_23.FNT'))


def save(im, name, **how):
    im.save(OUT / name, lossless=True, quality=100, method=6, **how)


def yellow(p):
    return p[3] and p[0] > 140 and p[1] > 130 and p[2] < 60


def sign(n, slope, words):
    """Sign n of the race with other words: the board is set straight, its letters go, it is made longer and higher with
    its own wood, and it gets the slope back."""
    im, _ = race.picture(n)
    w, h = im.size
    # the board: everything around the pole that is wider than it
    top, bottom, left, right = (0, 21, 0, 49) if n == 449 else (0, 21, 0, 51)
    flat = Image.new('RGBA', (w, h + 24))
    for x in range(w):
        flat.paste(im.crop((x, 0, x + 1, 32)), (x, 12 + round((x - w / 2) * slope)))
    px = flat.load()
    rows = []
    for y in range(flat.height):
        wood = [px[x, y] for x in range(w) if px[x, y][3]]
        if len(wood) > w * .62:
            rows.append(y)
    y0, y1 = rows[0], rows[-1] + 1
    board = flat.crop((0, y0, w, y1))
    px = board.load()
    pole = {px_[:3] for px_ in im.crop((20, 33, 27, 40)).getdata() if px_[3]}
    for y in range(board.height):
        good = [px[x, y] for x in range(4, w - 4) if px[x, y][3] and not yellow(px[x, y]) and px[x, y][:3] not in pole]
        for x in range(w):
            if yellow(px[x, y]):
                px[x, y] = good[(x * 7 + y * 3) % len(good)]
    text = font.text(words, {252: (231, 231, 0), 253: (190, 190, 0), 254: (105, 97, 12)})
    text = text.crop(text.getbbox())
    length, height = text.width + 22, text.height + 12
    end = 9
    long = Image.new('RGBA', (length, height))
    for y in range(height):
        # the middle rows are repeated, the edges stay
        sy = y if y < 5 else board.height - (height - y) if height - y < 6 else 5 + (y - 5) % (board.height - 10)
        for x in range(length):
            inner = w - 2 * end
            sx = x if x < end else w - (length - x) if length - x <= end else end + (lambda k: k if k < inner else 2 * inner - 1 - k)((x - end) % (2 * inner))
            long.putpixel((x, y), px[sx, sy])
    long.paste(text, (11, 6), text)
    lift = round(length / 2 * abs(slope)) + 1
    out = Image.new('RGBA', (length, height + 2 * lift + 26))
    stick = im.crop((17, 27, 29, 48))
    stick = stick.crop(stick.getbbox())
    stick = stick.resize((stick.width * 3 // 2, stick.height * 3 // 2), 0)
    out.paste(stick, (length // 2 - stick.width // 2, height + lift - 6), stick)
    out.paste(stick.crop((0, 0, stick.width, 8)), (length // 2 - stick.width // 2, lift - 5))
    for x in range(length):
        column = long.crop((x, 0, x + 1, height))
        out.paste(column, (x, lift - round((x - length / 2) * slope)), column)
    return out.crop(out.getbbox())


def title(lines):
    colours = {252: (255, 247, 190), 253: (239, 190, 60), 254: (146, 69, 8)}
    done = [font.text(s, colours) for s in lines]
    im = Image.new('RGBA', (max(t.width for t in done) + 2, 19 * len(done) + 8))
    for i, t in enumerate(done):
        at = ((im.width - t.width) // 2, 1 + i * 19)
        dark = Image.new('RGBA', t.size, (62, 24, 0, 255))
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (1, 1), (1, 2), (0, 2)):
            im.paste(dark, (at[0] + dx, at[1] + dy), t)
        im.paste(t, at, t)
    return im.crop(im.getbbox())


ground = race.track('track1a.map').crop((21 * 32, 0, 64 * 32, 27 * 40)).convert('RGB')
save(ground, 'ground.webp')
save(sign(449, .27, 'Nederlands'), 'nl.webp')
save(sign(513, -.27, 'Deutsch'), 'de.webp')
save(title(["RedCat's Razende", 'Rekenrace']), 'nl-title.webp')
save(title(['RedCats Rasendes', 'Rechenrennen']), 'de-title.webp')


def strip(numbers, name):
    all_ = [race.picture(n) for n in numbers]
    left, top = max(c[0] for _, c in all_), max(c[1] for _, c in all_)
    w, h = left + max(i.width - c[0] for i, c in all_), top + max(i.height - c[1] for i, c in all_)
    im = Image.new('RGBA', (w * len(all_), h))
    for i, (p, c) in enumerate(all_):
        im.paste(p, (i * w + left - c[0], top - c[1]))
    save(im, name)
    print(name, 'cell', w, h, 'middle', left, top)


strip(range(144, 176), 'redcat.webp')
strip(range(26, 30), 'dust.webp')

ind, img = find(nl, 'SNDRCS.IND').read_bytes(), find(nl, 'SNDRCS.IMG').read_bytes()
rows = [(ind[2 + 24 * i:22 + 24 * i].split(b'\0')[0].decode().lower(), struct.unpack_from('<I', ind, 22 + 24 * i)[0]) for i in range(struct.unpack_from('<H', ind)[0])]
for (name, at), end in zip(rows, [o for _, o in rows[1:]] + [len(img)]):
    if name in ('turbo.wav', 'r_yiha06.wav'):
        (OUT / {'turbo.wav': 'drive.wav', 'r_yiha06.wav': 'yiha.wav'}[name]).write_bytes(img[at:end])
