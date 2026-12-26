#!/usr/bin/env python3
"""Player files for the checks and for photographing the original: finished games, full lists, the longest names.

usage: make-save.py nl|de CASE FOLDER    (CASE: new, played, points (German: high enough for the list), full, last, race:WORLD:STAGE:GROEP[:POINTS:OF:EACH])
The formats: struct overdracht (RRRIO.INF) and struct high (RRRHIGH.DAT) in src/rrrmenu/rrrmenu.h, struct som (*.SMD) in
src/rrrmenu/somdata.c, and for the German menu struct slot, control, options and score in original-game-decompiled/rrrm/rrrm.h.
"""
import struct
import sys
from pathlib import Path

LONG = 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW'


def overdracht(names=(), **v):
    d = dict(damage=100, boosts=5, rockets=10, fuel=75, stage=0, groep=6, world=0, sound=3, joystick=0, race_done=0,
             points=(0, 0, 0), slot=0)
    d.update(v)
    b = struct.pack('<14i', 3, d['damage'], d['slot'], d['boosts'], 0, d['rockets'], 0, 0, d['fuel'], d['stage'], d['groep'],
                    d['world'], d['sound'], d['joystick'])
    b += struct.pack('<6i', *[-1] * 6) + struct.pack('<6i', 0x1c, 0x36, 0x4b, 0x4d, 0x48, 0x50)
    for i in range(4):
        b += (names[i].encode('cp437') if i < len(names) else b'').ljust(100, b'\0')
    b += struct.pack('<4i', d['race_done'], 0, 2, 4) + struct.pack('<3i', 0, 0, 0) + struct.pack('<3i', *d['points'])
    b += struct.pack('<2i', -1, -1)
    assert len(b) == 0x228
    return b


def results(name, rows):
    """rows: exercise 0-3, how many, how many right"""
    b = name.encode('cp437').ljust(255, b'\0') + struct.pack('<i', len(rows))
    for module, total, good in rows:
        b += struct.pack('<3i', module, total, good) + b'26/12/2026\0' + struct.pack('<i', 6) + bytes(64)
    return b


def head(tag, data):
    return struct.pack('<4sih6x', tag, len(data), 1) + data


def main(edition, case, folder):
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    kind, _, rest = case.partition(':')
    if kind == 'race':
        world, stage, groep = (int(x) for x in rest.split(':')[:3])
        points = tuple(int(x) for x in rest.split(':')[3:]) or (9, 5, 4)
        (out / 'RRRIO.INF').write_bytes(overdracht(['Pip'], world=world, stage=stage, groep=groep, points=points))
        return
    if edition == 'nl':
        names = {'new': [], 'played': ['Pip'], 'full': [LONG[:25], 'Jan-Willem van Oosterhout', 'Pip', 'Noor'],
                 'last': ['Pip', 'Noor']}[kind]
        if names:
            state = dict(world=5, stage=4, points=(69, 42, 30)) if kind in ('full', 'last') else {}
            (out / 'RRRIO.INF').write_bytes(overdracht(names, **state))
        if kind == 'played':
            (out / '00000000.SMD').write_bytes(results('Pip', [(0, 8, 7), (2, 9, 4), (0, 8, 8), (1, 8, 5)]))
        if kind == 'full':
            (out / '00000000.SMD').write_bytes(results(names[0], [(i % 4, 8, (i * 5) % 9) for i in range(160)]))
        if kind != 'new':
            rows = [((LONG[:18] if i % 2 else 'Pip').encode().ljust(30, b'\0'), 999 - i * 7 if kind == 'full' else 10 - i, i % 6)
                    for i in range(10)]
            (out / 'RRRHIGH.DAT').write_bytes(b''.join(struct.pack('<30s2i', *r) for r in rows))
        return
    people = {'new': [], 'played': ['Pip'], 'points': ['Pip'], 'last': ['Pip', 'Noor'], 'full': [LONG[:22 - i] for i in range(10)]}[kind]
    slots = b''
    for i in range(10):
        used = i < len(people)
        name = people[i] if used else ''
        world, stage = (5, 4) if kind in ('full', 'last') else (0, 0)
        files = [f'{c}{i}.SVE'.encode() if used else b'' for c in 'OCG']
        slot = struct.pack('<24s3i3H2h13s13s13s4H', name.encode('cp437'), *((69, 42, 30) if world or kind == 'points' else (0, 0, 0)), 0, i % 6 if kind == 'full' else 3,
                           2, used, i == 0 and used, *files, stage, world, 5, 10)
        slots += slot
        if used:
            groep = i % 6 if kind == 'full' else 3
            (out / f'O{i}.SVE').write_bytes(head(b'OPTI', struct.pack('<3i', groep, 1, 0)))
            (out / f'C{i}.SVE').write_bytes(head(b'CTRL', struct.pack('<21i', 0, 0, 1, *[-1] * 6, *[0] * 6, 0x4b, 0x4d, 0x48, 0x50, 0x36, 0x1c)))
            (out / f'G{i}.SVE').write_bytes(head(b'GINF', overdracht([name], world=world, stage=stage, groep=groep + 3, slot=i,
                                                                    points=(69, 42, 30) if world else (0, 0, 0))))
    if people:
        (out / 'SLOT.RRR').write_bytes(head(b'SLOT', slots))
        rows = [struct.pack('<24s4i', (LONG[:22] if i % 2 and kind == 'full' else 'Pip').encode(), i % 6, i % 6,
                            999 - i * 7 if kind == 'full' else 10 - i, 0) for i in range(10)]
        (out / 'SCORE.RRR').write_bytes(head(b'SCOR', b''.join(rows)))


if __name__ == '__main__':
    main(*sys.argv[1:4])
