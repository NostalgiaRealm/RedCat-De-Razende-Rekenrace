"""usage: re-python dis.py EXE NAMES ADDR [LENGTH]   disassembly with names and strings"""
import sys
a=sys.argv; sys.argv=[a[0],'work/upstream']; sys.path.insert(0,a[0].rsplit('/',1)[0])
import match_programs as M, capstone
im=M.Img(a[1]); nm=dict((int(x,16),n) for x,n in (l.split()[:2] for l in open(a[2])))
s=int(a[3],16); st=sorted(nm); import bisect
e=s+int(a[4],0) if len(a)>4 else st[bisect.bisect(st,s)]
md=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32); x=s
while x<e:
    i=next(md.disasm(im.read(x,16),x,1),None)
    if not i: print(hex(x),'db',im.read(x,1).hex()); x+=1; continue
    c=''
    for k in range(i.size):
        if x+k in im.fix:
            t=im.fix[x+k]; q=im.cstr(t); c+=f' ; {t:#x} {nm.get(t,"")}'+(f' {q!r}' if q else '')
    if i.mnemonic=='call' and i.op_str.startswith('0x'): c=' ; '+nm.get(int(i.op_str,16),'?')
    print(f'{x:x} {i.mnemonic} {i.op_str}{c}'); x+=i.size
