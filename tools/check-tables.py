#!/usr/bin/env python3
"""Every number a player can choose, in the build that stops at any access outside a table (docs/table-limits.md): the 23
races, the exercises in each class, full lists of players and scores with the longest names, all worlds of both menus.

usage: tools/check-tables.py [races|exercises|menus ...]      first: tools/build-engine.sh sanitize"""
import importlib.util
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

spec = importlib.util.spec_from_file_location('fixes', Path(__file__).with_name('check-fixes.py'))
fixes = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixes)
Game, START = fixes.Game, fixes.START
fixes.ABSENT += ('rrrhigh.dat',)                             # not there before the first score
STAGES = [[0, 1, 3], [0, 2, 3], [0, 1, 2, 3], [0, 1, 3, 4], [0, 2, 3, 4], [0, 1, 2, 3, 4]]
UP, DOWN, LEFT, RIGHT, BOOST, ROCKET, HORN = 0x48, 0x50, 0x4b, 0x4d, 0x1c, 0x36, 0x14


def race(edition, world, stage):
    drive = ''.join(f'down:{k} wait:1300 key:{ROCKET} wait:200 key:{BOOST} wait:500 key:{HORN} up:{k} ' for k in (DOWN, RIGHT, UP, LEFT, DOWN, RIGHT))
    Game(edition, f'race:{world}:{stage}:6').run('rrr', 'wait:900 key:1 wait:6500 ' + drive + 'quit', '--seed', str(world * 5 + stage))


def exercise(edition, module, groep):
    stop = {'nl': 0x1f, 'de': 0x23}[edition]
    if module == 3: play = ''.join(f'click:{60 + 90 * (i % 5)}:{180 + 60 * (i // 5)} wait:350 ' for i in range(20))
    elif module == 4: play = 'click:60:180 wait:300 click:60:400 wait:300 click:60:240 wait:300 click:130:440 wait:500 ' * 3
    else: play = 'key:2 wait:150 key:3 wait:150 key:0x1c wait:1300 key:1 wait:600 ' * 4
    Game(edition, 'played').run('reken', START + play + f'key:{stop} wait:400 quit', f'M{module}', f'G{groep}', '--seed', str(groep))


def dutch_menu(save):
    # every world and groep, Rapport, Bediening, Geluid, a new longest name, the high scores
    clicks = ''.join(f'click:{x}:{y} wait:250 ' for x in range(350, 620, 45) for y in (75, 215, 235, 255, 275, 295, 315))
    Game('nl', save).run('rrrmenu', 'wait:1500 key:0x1c wait:1500 key:1 wait:800 ' + clicks + 'key:0x13 wait:2500 key:1 wait:900 key:0x30 wait:1500 key:1 wait:900 key:0x22 wait:900 key:1 wait:500 key:0x12 wait:4000 key:1 wait:2500 key:1 wait:900 quit')
    Game('nl', save).run('rrrmenu', 'wait:1500 key:0x4f wait:400 key:0x1c wait:1200 type:' + 'W' * 30 + ' wait:400 key:0x1c wait:2500 key:1 wait:500 key:0x12 wait:4000 key:1 wait:1500 quit', '/1')


def german_menu(save):
    down = 'key:0x50 wait:150 ' * 11
    Game('de', save).run('rrrm', 'wait:1800 ' + down + 'key:0x48 wait:200 key:0x1c wait:1800 key:0x19 wait:2500 key:0x1c wait:1500 key:0x18 wait:1500 ' + ''.join(f'key:{k} wait:250 ' for k in range(4, 10)) + 'key:0x18 wait:1500 key:0x30 wait:1500 key:0x12 wait:700 key:1 wait:700 key:1 wait:1500 quit')


JOBS = {
    'races': [(f'{e} race {w + 1}.{i + 1}', race, (e, w, s)) for e in ('nl', 'de') for w, l in enumerate(STAGES) for i, s in enumerate(l)],
    'exercises': [(f'{e} exercise {m} groep {g}', exercise, (e, m, g)) for e in ('nl', 'de') for m in (1, 2, 3, 4) for g in range(3, 9) if not (m == 4 and g == 3)],
    'menus': [(f'{f.__name__} {s}', f, (s,)) for f, l in ((dutch_menu, ('new', 'played', 'full')), (german_menu, ('new', 'played', 'points', 'full'))) for s in l],
}
jobs = [j for part in (sys.argv[1:] or JOBS) for j in JOBS[part]]
bad = 0
with ThreadPoolExecutor(8) as pool:
    todo = {pool.submit(f, *a): name for name, f, a in jobs}
    for t in as_completed(todo):
        if t.exception(): bad += 1; print('  FAIL', todo[t], str(t.exception())[:400], flush=True)
print(f'{len(jobs) - bad} of {len(jobs)} without an access outside a table')
fixes.WORK.cleanup()
sys.exit(bool(bad))
