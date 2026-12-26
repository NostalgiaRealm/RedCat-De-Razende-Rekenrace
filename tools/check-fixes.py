#!/usr/bin/env python3
"""The mistakes of the original that the port corrects (docs/functional-parity.md): each one is provoked in the real
programs, built for a terminal with a memory checker, and has to come out right.

usage: tools/check-fixes.py [NAME...]     first: tools/build-engine.sh sanitize && tools/build-engine.sh native
ORIGINAL_NL, ORIGINAL_DE: the original files (default work/discs/{nl,de})
"""
import datetime
import os
import struct
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
CHECKS = []
WORK = tempfile.TemporaryDirectory(prefix='redcat-fixes-')
START = 'wait:1500 key:1 wait:1500 key:1 wait:1500 '         # past the speech at the start
ABSENT = 'sb.ins', 'rrrio.inf', 'ctrl.rrr', 'optie.rrr', 'slot.rrr', 'score.rrr', 'finish.wav'               # not on the discs either, and the programs expect that
HEAD = 16                                                    # of a file of the German menu


def check(f):
    CHECKS.append(f)
    return f


class Game:
    """One program, one save folder. Memory errors, crashes and missing files count as failures of their own."""
    def __init__(self, edition, save):
        self.edition = edition
        self.at = Path(tempfile.mkdtemp(dir=WORK.name))
        subprocess.run([sys.executable, ROOT / 'tools/make-save.py', edition, save, self.at / 'save'], check=True)

    def run(self, program, script, *args, build='sanitize', **env):
        disc = os.environ.get('ORIGINAL_' + self.edition.upper()) or ROOT / 'work/discs' / self.edition
        e = dict(os.environ, HOST_DATA=str(disc), HOST_SAVE=str(self.at / 'save'), ASAN_OPTIONS='detect_leaks=0', **env)
        script = script.replace('shot:', f'shot:{self.at}/').encode('cp437')
        r = subprocess.run([ROOT / 'build' / build / self.edition / program, *args], env={**e, 'HOST_SCRIPT': os.fsdecode(script)},
                           capture_output=True, timeout=150)
        bad = [x for x in r.stderr.decode('latin1').splitlines() if 'ERROR' in x or 'MISS' in x and x.split()[-1].lower() not in ABSENT]
        assert r.returncode >= 0 and not bad, f'{program} {args}: code {r.returncode} {bad[:2]}'
        return r.returncode

    def picture(self, name):
        raw = (self.at / name).read_bytes()
        return np.frombuffer(raw[-640 * 480 * 3:], np.uint8).reshape(480, 640, 3)

    def file(self, name):
        return next((p.read_bytes() for p in (self.at / 'save').iterdir() if p.name.upper() == name), None)

    def slots(self):
        b = self.file('SLOT.RRR')
        out = []
        for i in range(10):
            s = b[HEAD + i * 93:HEAD + (i + 1) * 93]
            out.append(dict(name=s[:24].split(b'\0')[0].decode('cp437'), points=struct.unpack_from('<3i', s, 24),
                            used=struct.unpack_from('<h', s, 42)[0], stage=struct.unpack_from('<H', s, 85)[0], world=struct.unpack_from('<H', s, 87)[0]))
        return out


def differs(a, b):
    return int((a != b).any(axis=2).sum())


@check
def memory_click_below_the_cards():
    """Memory looked beyond its table for a click under the last row"""
    clicks = ''.join(f'click:{x}:{y} wait:120 ' for x in range(30, 480, 60) for y in range(442, 480, 12))
    for edition, stop in (('nl', '0x1f'), ('de', '0x23')):
        for groep in ('G3', 'G6'):
            Game(edition, 'played').run('reken', START + clicks + f'key:{stop} wait:500 quit', 'M3', groep, '--seed', '4')


@check
def help_of_every_exercise():
    """the help of Memory (three cards of two) and of the Grote getallenspel wrote outside their tables"""
    for edition, key in (('nl', '0x23'), ('de', '0x17')):
        for module in '1234':
            g = Game(edition, 'played')
            g.run('reken', START + f'shot:a.ppm key:{key} wait:25000 shot:b.ppm key:1 wait:4000 key:1 wait:1500 quit', f'M{module}', 'G3' if module == '3' else 'G6', '--seed', '7')
            assert differs(g.picture('a.ppm'), g.picture('b.ppm')) > 100, f'{edition} {module}: no help'


@check
def sums_of_every_class():
    """Wat is waar? could divide by zero"""
    def one(what):
        module, groep, seed = what
        Game('nl', 'played').run('reken', 'wait:900 key:1 wait:900 key:1 wait:600 ' + 'key:2 wait:200 key:0x1c wait:1200 key:1 wait:700 ' * 4 + 'quit',
                                 f'M{module}', f'G{groep}', '--seed', str(seed), build='native')
    with ThreadPoolExecutor(4) as p:
        list(p.map(one, [(m, g, s) for g in range(3, 9) for m in (1, 2, 3, 4) for s in range(8 if m == 2 else 2)]))


@check
def the_month_in_the_report():
    """the report said the month before"""
    g = Game('nl', 'played')
    before = g.file('00000000.SMD')
    g.run('reken', START + 'key:2 wait:200 key:0x1c wait:2500 key:1 wait:1500 ' * 24 + 'quit', 'M1', 'G6', build='native')
    after = g.file('00000000.SMD')
    assert len(after) > len(before), 'no result was saved'
    today = datetime.date.today().strftime('%d/%m/%Y').encode()
    assert today in after[len(before) - 80:], after[-90:]


@check
def help_without_sound():
    """with the sound off the whole help was over in a blink"""
    for module in '1234':
        g = Game('nl', 'played')
        b = bytearray(g.file('RRRIO.INF'))
        b[0x30:0x34] = bytes(4)
        (g.at / 'save/RRRIO.INF').write_bytes(b)
        g.run('reken', 'wait:3000 key:1 wait:1500 shot:a.ppm key:0x23 wait:2500 shot:b.ppm quit', 'M' + module, 'G6', '--seed', '7')
        assert differs(g.picture('a.ppm'), g.picture('b.ppm')) > 100, f'{module}: the help was already over'


def names(g):
    b = g.file('RRRIO.INF')
    return [b[0x68 + i * 100:0xcc + i * 100].split(b'\0')[0].decode('cp437') for i in range(4)]


@check
def a_fifth_name():
    """a fifth name moved the fourth over the results of the race behind the names"""
    g = Game('nl', 'full')
    b = bytearray(g.file('RRRIO.INF'))
    b[0x1f8:0x228] = struct.pack('<12i', 0, 0, 2, 4, 11, 12, 13, 69, 42, 30, 1, 2)
    (g.at / 'save/RRRIO.INF').write_bytes(b)
    old = names(g)
    g.run('rrrmenu', 'wait:3000 key:0x50 wait:300 key:0x50 wait:300 key:0x50 wait:300 key:0x50 wait:300 key:0x1c wait:2000 type:Zes key:0x1c wait:3000 key:1 wait:2500 shot:a.ppm key:0x12 wait:3000 quit', '/1')
    new = names(g)
    assert new == ['Zes', *old[:3]], new
    after = struct.unpack('<12i', g.file('RRRIO.INF')[0x1f8:0x228])
    assert b'RedCat' not in g.file('RRRIO.INF')[0x1f8:0x228] and max(after) < 1000, after


@check
def a_name_chosen_with_the_mouse():
    """the mouse did nothing at the question for the name"""
    g = Game('nl', 'full')
    old = names(g)
    g.run('rrrmenu', 'wait:3000 move:320:200 wait:200 click:320:241 wait:1200 quit', '/1')
    assert names(g)[0] != old[0] and sorted(names(g)) == sorted(old), names(g)


@check
def choices_kept_when_the_page_closes():
    """class, sound and keys were written only when the menu ended"""
    g = Game('nl', 'played')
    g.run('rrrmenu', 'wait:4000 key:4 wait:1000 key:0x22 wait:2500 key:0x30 wait:2500 ' + ''.join(f'key:{k} wait:900 ' for k in (0x1e, 0x20, 0x11, 0x2d, 0x10, 0x15))
          + 'key:0x1c wait:3000 quit')
    b = g.file('RRRIO.INF')
    keys = struct.unpack_from('<6i', b, 0x50)
    assert struct.unpack_from('<i', b, 0x28)[0] == 3 and struct.unpack_from('<i', b, 0x30)[0] == 1, (b[0x28], b[0x30])
    assert sorted(keys) == sorted((0x1e, 0x20, 0x11, 0x2d, 0x10, 0x15)), [hex(k) for k in keys]
    assert names(g)[0] == 'Pip'


def wave(path):
    line, raw = Path(path).read_bytes().split(b'\n', 1)
    return int(line.split()[0]), np.frombuffer(raw, np.uint8).astype(float) - 128


def sample(name):
    disc = Path(os.environ.get('ORIGINAL_NL') or ROOT / 'work/discs/nl')
    ind, img = (disc / 'SNDRCS.IND').read_bytes(), (disc / 'SNDRCS.IMG').read_bytes()
    rows = [(ind[2 + i * 24:22 + i * 24].split(b'\0')[0].lower(), struct.unpack_from('<I', ind, 22 + i * 24)[0]) for i in range(struct.unpack_from('<H', ind)[0])]
    at = dict(rows)[name.encode()]
    size = struct.unpack_from('<I', img, img.index(b'data', at) + 4)[0]
    return struct.unpack_from('<I', img, at + 24)[0], np.frombuffer(img, np.uint8, size, img.index(b'data', at) + 8).astype(float) - 128


def find(recorded, wanted, low=0.4):
    """how loud wanted is in the recording wherever it is there"""
    wanted = wanted - wanted.mean()
    n = 1 << (len(recorded) + len(wanted)).bit_length()
    c = np.fft.irfft(np.fft.rfft(recorded, n) * np.conj(np.fft.rfft(wanted, n)), n)[:len(recorded) - len(wanted)]
    power = (wanted ** 2).sum()
    e = np.sqrt(np.maximum(np.convolve(recorded ** 2, np.ones(len(wanted)), 'valid')[:len(c)], 1) * power)
    q, out = c / e, []
    while len(out) < 40 and q.max() > low:
        i = int(q.argmax())
        out.append(round(float(c[i] / power), 3))
        q[max(0, i - len(wanted) // 2):i + len(wanted) // 2] = 0
    return out


@check
def sounds_of_the_race():
    """turbo.wav (8403 Hz) was played at the card's rate, and a sound was either full or gone whatever its distance"""
    def recorded(name, number, distance, low=0.4):
        # the engine of Brutus is number 6, turbo.wav 17; by 14 s the race is on its way
        g = Game('nl', 'race:0:0:6')
        g.run('rrr', f'wait:14000 sound:{number}:{distance} wait:1900 quit', '/NOMUSIC', '--seed', '3', build='native', HOST_AUDIO=str(g.at / 'sound'))
        rate, s = wave(g.at / 'sound')
        s = s[-rate * 2:]
        r, w = sample(name)
        card = 11025                # what the game asks for; a Sound Blaster makes 10989 of it
        own = np.interp(np.arange(int(len(w) * card / r)) * r / card, np.arange(len(w)), w)
        return (find(s, own, low) or [0])[0], (find(s, w) or [0])[0]
    near, middle, far = (recorded('bengine.wav', 6, d, 0.15)[0] for d in (0, 3000, 6000))
    assert near > 0.1 and 0.4 < middle / near < 0.6 and 0.2 < far / near < 0.3, f'volume near, at 3000 and at 6000: {near} {middle} {far}'
    slow, fast = recorded('turbo.wav', 17, 0)
    assert slow > 0.1 and not fast, f'turbo.wav at its own speed {slow}, at that of the card {fast}'
    return f'volume near, at 3000 and at 6000: {near} {middle} {far}'


@check
def german_ok_key():
    """OK listened to another letter than the one underlined on the button"""
    g = Game('de', 'played')
    s = START + 'key:2 wait:200 key:2 wait:200 key:2 wait:300 shot:a.ppm {} wait:3500 shot:b.ppm quit'
    for key, works in (('wait:80', False), ('key:0x18', True)):
        g.run('reken', s.format(key), 'M1', 'G6', '--seed', '7')
        n = differs(g.picture('a.ppm')[200:320], g.picture('b.ppm')[200:320])
        assert (n > 200) == works, f'{key}: {n}'


@check
def german_new_player():
    """a new player was written only at the end; a name could be empty, and lost an umlaut at either end"""
    g = Game('de', 'new')
    g.run('rrrm', 'wait:3000 key:0x1c wait:1500 key:0x1c wait:1500 quit')
    b = g.file('SLOT.RRR')
    assert b is None or not any(s['used'] for s in g.slots()), 'a player without a name'
    g.run('rrrm', 'wait:3000 key:0x1c wait:1500 type:\x81be\x81 key:0x1c wait:2000 quit'.replace('\x81', 'ü'))
    s = g.slots()[0]
    assert s['used'] and s['name'] == 'übeü', s


@check
def german_new_player_after_another():
    """a new player cleared the one who played before, and kept their own stage"""
    g = Game('de', 'full')
    b = bytearray(g.file('SLOT.RRR'))
    b[HEAD + 5 * 93:HEAD + 6 * 93] = bytes(93)
    (g.at / 'save/SLOT.RRR').write_bytes(b)
    old = g.slots()
    g.run('rrrm', 'wait:3000 ' + 'key:0x50 wait:500 ' * 5 + 'key:0x1c wait:1500 type:Nieuw key:0x1c wait:2500 quit')
    new = g.slots()
    assert new[5]['name'] == 'Nieuw' and new[5]['stage'] == new[5]['world'] == 0 and new[5]['points'] == (0, 0, 0), new[5]
    assert [s['points'] for s in new[:5]] == [s['points'] for s in old[:5]], new[:5]


@check
def german_keys_for_shooting_and_jumping():
    """the key chosen for "schießen" was used for "springen" and the other way round"""
    g = Game('de', 'played')
    g.run('rrrm', 'wait:3000 key:0x1c wait:2500 key:0x30 wait:2500 key:0x12 wait:1500 ' + ''.join(f'key:{k} wait:1200 ' for k in (0x1e, 0x20, 0x11, 0x2d))
          + 'shot:a.ppm key:0x10 wait:1200 shot:b.ppm key:0x15 wait:1500 shot:c.ppm key:0x18 wait:7000 quit')
    keys = struct.unpack_from('<6i', g.file('CTRL.RRR'), HEAD + 0x3c)
    assert keys == (0x1e, 0x20, 0x11, 0x2d, 0x10, 0x15), [hex(k) for k in keys]
    left, right = ([differs(g.picture(p)[205:235, x:x + 110], g.picture(q)[205:235, x:x + 110]) for p, q in (('a.ppm', 'b.ppm'), ('b.ppm', 'c.ppm'))] for x in (45, 220))
    assert left[0] > 30 and right[1] > 30, f'Q stands under schie\u00dfen, Y under springen: {left} {right}'
    # the race takes its keys from RRRIO.INF: 0 jump, 1 shoot
    g.run('rrrm', 'wait:3000 key:0x1c wait:2500 key:0x1f wait:25000 quit')
    keys = struct.unpack_from('<6i', g.file('RRRIO.INF'), 0x50)
    assert keys == (0x15, 0x10, 0x1e, 0x20, 0x11, 0x2d), [hex(k) for k in keys]


def main():
    wanted = sys.argv[1:]
    failed = 0

    def one(f):
        began = time.time()
        try:
            return f, True, f"{f() or ''} {time.time() - began:.0f} s"
        except Exception as e:                                  # each check reports for itself
            return f, False, f'{type(e).__name__} {e}'
    with ThreadPoolExecutor(4) as p:
        for done in as_completed([p.submit(one, f) for f in CHECKS if not wanted or f.__name__ in wanted]):
            f, ok, text = done.result()
            failed += not ok
            print(('ok   ' if ok else 'FAIL ') + f.__name__.replace('_', ' ') + (f': {text}' if text else ''), flush=True)
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
