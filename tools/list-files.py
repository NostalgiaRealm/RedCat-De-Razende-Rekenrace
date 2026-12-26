#!/usr/bin/env python3
"""Which sounds each program names, and which entries of the game's archives no program names: once from the original
programs, once from the port's WebAssembly. Both go to docs/evidence/{original,port}/behavior/ for docs/screens.json.

usage: list-files.py      after tools/build-engine.sh web; ORIGINAL_NL, ORIGINAL_DE: the original files
"""
import json
import os
import re
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXE = {'intro': 'INTRO.EXE', 'rrrmenu': 'RRRMENU.EXE', 'rrrm': 'RRRM.EXE', 'rrr': 'RRR.EXE', 'reken': 'REKEN.EXE'}
NAME = re.compile(rb'(?<![\w.%-])[\w-]{1,8}\.[A-Za-z]{3}(?=\0)')


def names(data):
    return {n.decode('latin1').upper() for n in NAME.findall(data)}


def entries(ind):
    n = struct.unpack_from('<H', ind)[0]
    if len(ind) != 2 + 24 * n:
        return None                     # pictures and letters by number
    return [ind[2 + 24 * i:22 + 24 * i].split(b'\0')[0].decode('latin1').upper() for i in range(n)]


def main():
    editions = json.loads((ROOT / 'tools/editions.json').read_text())
    sounds, unused, missing = ({'original': {}, 'port': {}} for _ in range(3))
    for ed, info in editions.items():
        disc = Path(os.environ.get('ORIGINAL_' + ed.upper()) or ROOT / 'work/discs' / ed)
        there = {p.name.upper(): p for p in disc.iterdir()}
        archives = {a: entries(there[a + '.IND'].read_bytes()) for files in info['programs'].values() for a in files if '.' not in a}
        known = {}
        for side in 'original', 'port':
            named = {}
            for program in info['programs']:
                p = there[EXE[program]] if side == 'original' else ROOT / f'build/engine/{ed}/{program}.wasm'
                data = p.read_bytes()
                named[program] = names(data)
                if side == 'original':
                    known[program] = named[program]
                else:                   # the linker keeps "10.wav" as the end of a longer name
                    named[program] |= {n for n in known[program] if n.encode('latin1') + b'\0' in data.upper()}
            sounds[side][ed] = {p: sorted(x for x in n if x.endswith('.WAV')) for p, n in named.items()}
            every = set().union(*named.values())
            unused[side][ed] = {a: [e for e in inside if e not in every] for a, inside in sorted(archives.items()) if inside}
            inside = {e for a in archives.values() if a for e in a} | set(there)
            missing[side][ed] = sorted(x for x in every if x.endswith(('.WAV', '.SMK', '.PCX')) and x not in inside)
    for what, sides in ('sounds', sounds), ('unused-files', unused), ('missing-files', missing):
        for side, data in sides.items():
            out = ROOT / 'docs/evidence' / side / 'behavior'
            out.mkdir(parents=True, exist_ok=True)
            (out / f'{what}.json').write_text(json.dumps(data, indent=1) + '\n')
        for ed in editions:
            a, b = sides['original'][ed], sides['port'][ed]
            if a == b:
                print(f'{what} {ed}: the same')
            else:
                for k in a if isinstance(a, dict) else [None]:
                    x, y = (set(a[k]), set(b[k])) if k else (set(a), set(b))
                    if x != y:
                        print(f'{what} {ed} {k}: only the original {sorted(x - y)}, only the port {sorted(y - x)}')


if __name__ == '__main__':
    main()
