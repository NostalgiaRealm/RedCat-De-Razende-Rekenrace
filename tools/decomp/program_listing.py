"""usage: re-python program_listing.py UPSTREAM EXE NAMES LO HI OUT
Address-independent listing of a program part, one instruction per line, for `diff`: known addresses become the
string they point at, a name or G; jumps become J. A second file OUT.addr has the address of every line."""
import sys,re
a=sys.argv; sys.argv=[a[0],a[1]]; sys.path.insert(0,a[0].rsplit('/',1)[0])
import match_programs as M, capstone
im=M.Img(a[2]); nm={}
for l in open(a[3]):
    m=re.match(r'0x([0-9a-f]+)\s+(\S+)',l)
    if m: nm[int(m[1],16)]=re.sub(r'(_DE|__[0-9a-f]{5})$','',m[2])
lo,hi=int(a[4],16),int(a[5],16); md=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32); x=lo
o=open(a[6],'w'); oa=open(a[6]+'.addr','w')
while x<hi:
    if x in nm: o.write(f'== {nm[x] if not re.match("(f_|FUN|.*_[0-9a-f]{5}$)",nm[x]) else "?"}\n'); oa.write(f'{x:x}\n')
    i=next(md.disasm(im.read(x,16),x,1),None)
    if not i: o.write('db\n'); oa.write(f'{x:x}\n'); x+=1; continue
    s=i.op_str; m=i.mnemonic; rel=False
    for k in range(i.size):
        if x+k in im.fix:
            t=im.fix[x+k]; q=im.cstr(t); n=nm.get(t); r=repr(q) if q else (n if n and not re.match("f_",n) else 'G')
            s=s.replace(hex(t),r); rel=True
    if m[0]=='j' and s.startswith('0x'): s='J'
    if m=='call' and s.startswith('0x'):
        n=nm.get(int(s,16),'?'); s='?' if re.match(r"(f_|FUN|.*_[0-9a-f]{5}$)",n) else n
    if m in('lea',) and i.op_str.count('[') and re.match(r'(\w+), \[\1\]$',s) or m=='nop' or (m=='mov' and re.match(r'(\w+), \1$',s)): x+=i.size; continue
    o.write(f'{m} {s}\n'); oa.write(f'{x:x}\n'); x+=i.size
