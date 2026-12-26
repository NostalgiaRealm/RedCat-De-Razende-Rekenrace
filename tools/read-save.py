#!/usr/bin/env python3
"""The player files of either edition as JSON, for comparing what the original writes with what the port writes.

usage: read-save.py FOLDER [>OUT.json]     The formats are described in tools/make-save.py.
"""
import json
import struct
import sys
from pathlib import Path

INTS = 'version damage player boosts unused10 rockets unused18 unused1c fuel stage groep world sound joystick'.split()


def text(b):
    return b.split(b'\0')[0].decode('cp437')


def overdracht(b):
    d = dict(zip(INTS, struct.unpack_from('<14i', b)))
    d['joystick_edges'] = struct.unpack_from('<6i', b, 0x38)
    d['keys'] = [hex(k) for k in struct.unpack_from('<6i', b, 0x50)]
    d['names'] = [text(b[0x68 + i * 100:0xcc + i * 100]) for i in range(4)]
    d['race_done'], *d['start_order'] = struct.unpack_from('<4i', b, 0x1f8)
    d['waypoints'], d['points'] = struct.unpack_from('<3i', b, 0x208), struct.unpack_from('<3i', b, 0x214)
    d['joystick_buttons'] = struct.unpack_from('<2i', b, 0x220)
    return d


def german(name, b):
    tag, b = b[:4], b[16:]
    if tag == b'GINF':
        return overdracht(b)
    if tag == b'OPTI':
        return dict(zip(('groep', 'unused04', 'sound'), struct.unpack('<3i', b)))
    if tag == b'CTRL':
        v = struct.unpack('<21i', b)
        return {'device': v[0], 'calibrated': v[1], 'edges': v[3:7], 'buttons': v[7:9], 'keys': [hex(k) for k in v[15:]]}
    if tag == b'SCOR':
        return [dict(name=text(b[i:i + 24]), **dict(zip(('world', 'groep', 'points', 'is_new'), struct.unpack_from('<4i', b, i + 24)))) for i in range(0, len(b) - 39, 40)]
    if tag == b'SLOT':
        rows = []
        for i in range(0, len(b), 93):
            s = b[i:i + 93]
            if struct.unpack_from('<h', s, 42)[0]:
                rows.append(dict(player=i // 93, name=text(s[:24]), points=struct.unpack_from('<3i', s, 24), groep=struct.unpack_from('<H', s, 38)[0],
                                 last_played=struct.unpack_from('<h', s, 44)[0], files=[text(s[46 + 13 * k:59 + 13 * k]) for k in range(3)],
                                 **dict(zip(('stage', 'world', 'boosts', 'rockets'), struct.unpack_from('<4H', s, 85)))))
        return rows
    return b.hex()


def main(folder):
    out = {}
    for p in sorted(Path(folder).iterdir(), key=lambda p: p.name.upper()):
        name, b = p.name.upper(), p.read_bytes()
        if name == 'RRRIO.INF':
            out[name] = overdracht(b)
        elif name == 'RRRHIGH.DAT':
            out[name] = [dict(name=text(b[i:i + 30]), points=struct.unpack_from('<i', b, i + 30)[0], world=struct.unpack_from('<i', b, i + 34)[0]) for i in range(0, len(b) - 37, 38)]
        elif name.endswith('.SMD'):
            n = struct.unpack_from('<i', b, 255)[0]
            out[name] = dict(name=text(b[:255]), results=[dict(zip(('exercise', 'sums', 'right'), struct.unpack_from('<3i', b, 259 + 91 * i))) for i in range(n) if 259 + 91 * i + 12 <= len(b)])
        elif name.endswith(('.RRR', '.SVE')):
            out[name] = german(name, b)
    json.dump(out, sys.stdout, indent=1, ensure_ascii=False, default=list)
    print()


if __name__ == '__main__':
    main(sys.argv[1])
