"""Address-labelled disassembly of every function of a German program that is not byte-equal to a Dutch one.
usage: re-python write_german_listings.py EXE NAMES MATCH.tsv OUT.lst"""
import sys
a = sys.argv; sys.argv = [a[0], 'work/upstream']; sys.path.insert(0, a[0].rsplit('/', 1)[0])
import match_programs as M, capstone
im = M.Img(a[1]); nm = dict((int(x, 16), n) for x, n in (l.split()[:2] for l in open(a[2])))
md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
n = 0
with open(a[4], 'w') as out:
    out.write(f'; {a[1].rsplit("/", 1)[-1]}: functions that differ from the Dutch programs. Addresses are those of the LE objects.\n')
    for l in open(a[3]):
        ad, size, st, ratio, twin = l.rstrip('\n').split('\t')[:5]
        if st == 'same': continue
        s, size = int(ad, 16), int(size); n += 1
        out.write(f'\n; ==== {ad} {nm.get(s, "?")} ({size} bytes, {st}, nearest Dutch function {twin} {ratio})\n')
        x, e = s, s + size
        while x < e:
            i = next(md.disasm(im.read(x, 16), x, 1), None)
            if not i:   # a table between the functions
                out.write(f'{x:05x}  db {im.read(x, 1).hex()}\n'); x += 1; continue
            note = ''
            for k in range(i.size):
                if x + k in im.fix:
                    t = im.fix[x + k]; q = im.cstr(t); note += f' ; {t:#x} {nm.get(t, "")}' + (f' {q!r}' if q else '')
            if i.mnemonic == 'call' and i.op_str.startswith('0x'): note = ' ; ' + nm.get(int(i.op_str, 16), '?')
            out.write(f'{x:05x}  {i.mnemonic} {i.op_str}{note}\n'); x += i.size
print(a[4], n, 'functions')
