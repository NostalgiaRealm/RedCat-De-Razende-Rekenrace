"""usage: re-python make_rrrm_data.py RRRM.EXE REDCAT-RRR > data.c   The tables of RRRM.EXE as C (docs: original-game-decompiled/rrrm/README.md)"""
import sys, struct
exe, up = sys.argv[1:3]
sys.argv = [sys.argv[0], up]
sys.path.insert(0, sys.argv[0].rsplit('/', 1)[0] if '/' in sys.argv[0] else '.')
import match_programs as M
im = M.Img(exe)
rd = lambda f, a: struct.unpack('<' + f, im.read(a, struct.calcsize('<' + f)))
def text(a):
    b = b''
    while im.read(a, 1) != b'\0':
        b += im.read(a, 1); a += 1
    return b
def s(a):
    if not a: return 'NULL'
    return '"' + ''.join(chr(c) if 32 <= c < 127 and c not in (34, 92) else '\\%03o' % c for c in text(a)) + '"'
def rows(name, a, f, n, decl, conv=None):
    print(f'\n/* {a:#x} */\n{decl} = {{')
    z = struct.calcsize('<' + f)
    for i in range(n):
        r = rd(f, a + i * z)
        print('    { ' + ', '.join(conv(r) if conv else map(str, r)) + ' },')
    print('};')
def flat(a, f, n, decl):
    v = rd(f * n, a)
    print(f'\n/* {a:#x} */\n{decl} = {{ ' + ', '.join(map(str, v)) + ' };')
def strings(a, n, decl):
    print(f'\n/* {a:#x} */\n{decl} = {{\n    ' + ',\n    '.join(s(x) for x in rd('%dI' % n, a)) + '\n};')
def buttons(a, name):
    print(f'\n/* {a:#x} */\nstruct button {name}[] = {{')
    while True:
        r = rd('I8hI', a)[:]
        u, *v = struct.unpack('<i8hI', im.read(a, 24)[:22] + b'\0\0') if False else struct.unpack('<ihhhhhhhI', im.read(a, 22))
        print('    { ' + ', '.join(map(str, [u] + v[:-1])) + ', NULL },')
        if not u: break
        a += 22
    print('};')
def help_(a, name):
    print(f'\n/* {a:#x} */\nstruct help {name}[] = {{')
    while True:
        r = rd('7i', a)
        print('    { ' + ', '.join(map(str, r)) + ' },')
        if r[:5] == (-1,) * 5: break
        a += 28
    print('};')
def intlist(a, name):
    v = []
    while not v or v[-1] != -1:
        v.append(rd('i', a)[0]); a += 4
    print(f'\n/* {a - 4 * len(v):#x} */\nint {name}[] = {{ ' + ', '.join(map(str, v)) + ' };')

print('''/* data.c: the tables of RRRM.EXE. Written by tools/decomp/make_rrrm_data.py from the program itself; the names are ours.
   Texts are in DOS code page 437: \\201 u-umlaut, \\204 a-umlaut, \\224 o-umlaut, \\341 sharp s. */
#include "rrrm.h"''')
strings(0x55c00, 4, 'char *cd_errors[4]')
rows('', 0x55c10, '2i', 14, 'struct special_key special_keys[14]')
strings(0x55cae, 73, 'char *snd_filenames[73]')
print('\n/* 0x55e8c: type (1 a set of characters, 0 a .fnt), file, handle, colour, background, shades (-1 ends) */\nstruct font fonts[6] = {')
for i in range(6):
    r = rd('iIi18i', 0x55e8c + i * 84)
    sh = list(r[5:]); sh = sh[:sh.index(-1) + 1]
    print(f'    {{ {r[0]}, {s(r[1])}, {r[2]}, {r[3]}, {r[4]}, {{ ' + ', '.join(map(str, sh)) + ' } },')
print('};')
for a, n in ((0x5622c, 'main'), (0x56264, 'start'), (0x56280, 'mouse'), (0x5628c, 'score'), (0x562a0, 'bediening'),
             (0x562c8, 'opties'), (0x562e0, 'naam'), (0x562f4, 'melding'), (0x56300, 'vraag')):
    intlist(a, f'anims_{n}')
print('\n/* 0x56310 and the pictures of every step before it */')
a = 0x56310; L = []
while True:
    n, used, p = rd('hhI', a)
    if n == -1: break
    v = rd('%dh' % (2 * n), p)
    print(f'static struct step steps{len(L)}[] = {{ ' + ', '.join('{ %d, %d }' % v[k:k + 2] for k in range(0, 2 * n, 2)) + ' };')
    L.append((n, used)); a += 8
print('struct anim anims[] = {')
for i, (n, u) in enumerate(L): print(f'    {{ {n}, {u}, steps{i} }},')
print('    { -1, 0, NULL }\n};')
rows('', 0x56474, 'Ii', 17, 'struct argument arguments[17]', lambda r: (s(r[0]), str(r[1])))
flat(0x56504, 'i', 6, 'int worlds_of_groep[6]')
rows('', 0x56528, '5i', 6, 'int race_tracks[6][5]')
rows('', 0x565a0, '4i', 6, 'int world_modules[6][4]')
strings(0x56600, 5, 'char *somnaam[5]')
strings(0x56614, 6, 'char *racenames[6]')
flat(0x56630, 'h', 8, 'short main_keys[8]')
buttons(0x56640, 'main_buttons')
help_(0x56706, 'main_help')
flat(0x5688e, 'i', 6, 'int world_speech[6]')
flat(0x568a6, 'i', 5, 'int start_speech[5]')
print('\n/* 0x568ba: for every module of a world where its name and its tick go */\nstruct module_place module_places[6][4] = {')
for i in range(6):
    v = rd('16h', 0x568ba + 32 * i)
    print('    { ' + ', '.join('{ %d, %d, %d, %d }' % v[k:k + 4] for k in range(0, 16, 4)) + ' },')
print('};')
flat(0x56980, 'h', 14, 'short start_keys[14]')
buttons(0x5699c, 'start_buttons')
flat(0x56ae6, 'h', 14, 'short wissel_keys[14]')
buttons(0x56b02, 'wissel_buttons')
help_(0x56c4c, 'start_help')
help_(0x56cf4, 'wissel_help')
rows('', 0x56d80, '4i', 10, 'struct area slot_places[10]')
flat(0x56e24, 'h', 1, 'short score_keys[1]')
buttons(0x56e26, 'score_buttons')
rows('', 0x56e52, '4i', 10, 'struct area score_places[10]')
strings(0x56ef2, 6, 'char *score_pictures[6]')
flat(0x56f0c, 'h', 6, 'short bediening_keys[6]')
buttons(0x56f18, 'bediening_buttons')
help_(0x56fb2, 'bediening_help')
rows('', 0x5705a, '4i', 1, 'struct area message_place[1]')
rows('', 0x5706a, 'iI', 46, 'struct key_name key_names[46]', lambda r: (str(r[0]), s(r[1])))
rows('', 0x571da, '4iIi', 6, 'struct key_place key_places[6]', lambda r: tuple(map(str, r[:4])) + (s(r[4]), str(r[5])))
rows('', 0x5726a, '4i', 2, 'struct area joy_places[2]')
flat(0x5728c, 'h', 11, 'short opties_keys[11]')
buttons(0x572a2, 'opties_buttons')
help_(0x57418, 'opties_help')
print('\n/* the lists that req_rn.c, req_rq.c and req_rw.c copy to their stack: 0x15276, 0x152b8, 0x152f4, 0x1533a */')
buttons(0x15276, 'naam_buttons'); buttons(0x152f4, 'vraag_buttons'); buttons(0x1533a, 'melding_buttons')
