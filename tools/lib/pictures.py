"""Reads the pictures of the race from RC.IMG and RCS.IMG (needs Pillow)."""
import struct
from pathlib import Path

from PIL import Image


def find(folder, name):
    return next(p for p in Path(folder).iterdir() if p.name.upper() == name.upper())


def pcx(data):
    """an 8-bit PCX file: width, height, pixels, palette"""
    x0, y0, x1, y1 = struct.unpack_from('<4H', data, 4)
    line, w, h = struct.unpack_from('<H', data, 66)[0], x1 - x0 + 1, y1 - y0 + 1
    out, i = bytearray(), 128
    while len(out) < line * h:
        c = data[i]
        i += 1
        if c >= 0xC0:
            out += bytes([data[i]]) * (c & 63)
            i += 1
        else:
            out.append(c)
    return w, h, b''.join(bytes(out[y * line:y * line + w]) for y in range(h)), data[-768:]


class Race:
    def __init__(self, disc):
        ind = find(disc, 'RC.IND').read_bytes()
        self.rc = find(disc, 'RC.IMG').read_bytes()
        self.at = struct.unpack_from(f'<{struct.unpack_from("<H", ind)[0]}I', ind, 2) + (len(self.rc),)
        ind = find(disc, 'RCS.IND').read_bytes()
        rcs = find(disc, 'RCS.IMG').read_bytes()
        n = struct.unpack_from('<H', ind)[0]
        rows = [(ind[2 + 24 * i:22 + 24 * i].split(b'\0')[0].decode('latin1').lower(), struct.unpack_from('<I', ind, 22 + 24 * i)[0]) for i in range(n)]
        ends = [o for _, o in rows[1:]] + [len(rcs)]
        self.files = {name: rcs[o:e] for (name, o), e in zip(rows, ends)}
        pal = pcx(self.files['racescr3.pcx'])[3]
        # the programs keep six bits of a colour
        self.palette = [((v >> 2) * 255 + 31) // 63 for v in pal]

    def colours(self, w, h, pixels, clear=0xFF):
        im = Image.new('RGBA', (w, h))
        p = self.palette
        im.putdata([(0, 0, 0, 0) if c == clear else (p[c * 3], p[c * 3 + 1], p[c * 3 + 2], 255) for c in pixels])
        return im

    def picture(self, n):
        """picture n of RC.IMG with its middle"""
        o = self.at[n]
        w, h, x, y = struct.unpack_from('<4h', self.rc, o)
        return self.colours(w, h, self.rc[o + 8:o + 8 + w * h]), (x, y)

    def track(self, name, tiles='track1.img'):
        """the ground of a track: 32 by 40 pixels for every cell, whose first number is the tile"""
        m, t = self.files[name], self.files[tiles]
        w, h = struct.unpack_from('<2H', m)
        tile = [self.colours(32, 40, t[2 + n * 1280:2 + (n + 1) * 1280], None) for n in range(256)]
        im = Image.new('RGBA', (w * 32, h * 40))
        for i in range(w * h):
            im.paste(tile[m[4 + i * 6]], (i % w * 32, i // w * 40))
        return im


class Font:
    """a .FNT of the German menu (original-game-decompiled/rrrm/font.c)"""

    def __init__(self, path):
        self.data = Path(path).read_bytes()

    def glyph(self, c):
        w, h, o = struct.unpack_from('<2hi', self.data, c * 8)
        return (w, h, self.data[o:o + w * h]) if w > 0 and h > 0 and o >= 0 else (0, 0, b'')

    def text(self, s, colours):
        """colours: value in the font -> (r, g, b)"""
        g = [self.glyph(c) for c in s.encode('cp437')]
        im = Image.new('RGBA', (sum(w for w, _, _ in g), max(h for _, h, _ in g)))
        x = 0
        for w, h, p in g:
            one = Image.new('RGBA', (max(w, 1), max(h, 1)))
            one.putdata([(*colours[c], 255) if c in colours else (0, 0, 0, 0) for c in p] or [(0, 0, 0, 0)])
            im.paste(one, (x, 0))
            x += w
        return im
