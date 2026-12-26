#!/usr/bin/env python3
"""For tools/capture-original.sh: lets racers cross the finish line in the original race, which DOSBox runs. The type-20 tile
of map.c does no more than set the racer's flag; from there on it is all the original's (finish_check in main.c).

usage: finish-original.py PART_OF_THE_COMMAND_LINE RACER...    (0 RedCat, 1 Brutus, 2 Max, in the order of the finish)
"""
import re
import struct
import sys
import time
from pathlib import Path

TABLE = struct.pack('<30i', 1, 2, 0, 3, 0, 4, 0, 5, 6, 0, 7, 8, 9, 10, 0, 11, 12, 0, 13, 14, 15, 0, 16, 17, 18, 19, 20, 21, 22, 23)
FLAGS = [0x55fbc, 0x55ff0, 0x56014]             # finished0, finished2, finished4; stage_table is at 0x57b8c

part = sys.argv[1].encode()
pids = []
for p in Path('/proc').iterdir():
    try:
        if p.name.isdigit() and (p / 'comm').read_text().startswith('dosbox') and part in (p / 'cmdline').read_bytes():
            pids.append(p)
    except OSError:                             # it has ended meanwhile
        pass

def tables(mem, maps):
    found = set()
    for line in maps.splitlines():
        m = re.match(r'([0-9a-f]+)-([0-9a-f]+) rw', line)
        if not m or int(m[2], 16) - int(m[1], 16) < 16 << 20:
            continue
        for at in range(int(m[1], 16), int(m[2], 16), 1 << 24):
            try:
                mem.seek(at)
                data = mem.read(min((1 << 24) + 120, int(m[2], 16) - at))
            except OSError:
                continue
            i = data.find(TABLE)
            while i >= 0:
                found.add(at + i)
                i = data.find(TABLE, i + 1)
    return found


def flag(mem, table, address, value=None):
    mem.seek(table - 0x57b8c + address)
    if value is None:
        return struct.unpack('<i', mem.read(4))[0]
    mem.write(struct.pack('<i', value))


end = time.time() + 40
while time.time() < end:
    for pid in pids:
        with open(pid / 'mem', 'r+b', buffering=0) as mem:
            for table in tables(mem, (pid / 'maps').read_text()):
                if flag(mem, table, 0x55f8b) != 1:              # lights_done: they may drive
                    continue
                print(hex(table), [flag(mem, table, a) for a in [0x55f8b, 0x55f8f, 0x55f93, *FLAGS]], flush=True)
                time.sleep(1)
                for racer in sys.argv[2:]:
                    flag(mem, table, FLAGS[int(racer)], 1)
                    time.sleep(.3)
                sys.exit(0)
    time.sleep(.5)
sys.exit('the race did not start')
