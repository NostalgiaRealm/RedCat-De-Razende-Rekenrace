"""Work out how each function takes its arguments: which of EAX EDX EBX ECX are live on entry, and how much ret N pops.
usage: re-python signatures.py UPSTREAM EXE NAMES OUT   -> 'address name registers stackwords variadic'"""
import sys,re,glob
sys.argv,av=[sys.argv[0],sys.argv[1],'','',''],sys.argv
sys.path.insert(0,__file__.rsplit('/',1)[0])
import match_programs as M
im,d,fs=M.load(av[2],{})
names=dict((int(a,16),n) for a,n in (l.split() for l in open(av[3])))
fam={}
for r,l in {'eax':'eax ax al ah','edx':'edx dx dl dh','ebx':'ebx bx bl bh','ecx':'ecx cx cl ch'}.items():
    for x in l.split(): fam[x]=r
ORD=['eax','edx','ebx','ecx']
src=''.join(open(f,errors='replace').read() for f in glob.glob(av[1]+'/src/**/*.[ch]',recursive=True))
var=set(re.findall(r'(\w+)\([^()]*,\s*\.\.\.\s*\)',src))
var|={'printf','sprintf','f_1d410','f_10b22','f_11acd','f_11cf0','f_11eb6','pixel_printf','buffer_printf','fprintf'}
info={}
allf=sorted(set(fs)|{a for a in names if a in d.insn})
import bisect
for f in allf:
    # body = reachable instructions, following jumps outside too (shared epilogues)
    seen={};w=[f];purge=0
    while w:
        a=w.pop()
        while a in d.insn and a not in seen:
            i=d.insn[a]; suc=[]; m=i.mnemonic
            if m.startswith('ret'):
                if i.operands: purge=i.operands[0].imm
            elif m.startswith('j') or m.startswith('loop'):
                if i.operands[0].type==2: suc.append(i.operands[0].imm)
                else: suc+=d.jump_table(i)
                if m!='jmp': suc.append(a+i.size)
            else: suc.append(a+i.size)
            seen[a]=suc
            if m[0]=='j' or m.startswith('loop'): w+=suc
            if len(suc)==1 and suc[0]==a+i.size: a=suc[0]
            else: break
        if len(seen)>6000: break
    pro=set(); a=f
    while a in d.insn and d.insn[a].mnemonic=='push' and d.insn[a].op_str in('ebx','ecx','edx','esi','edi','ebp'): pro.add(a); a+=d.insn[a].size
    pops={d.insn[a].op_str for a in seen if d.insn[a].mnemonic=='pop'}; got=set()
    for a in sorted(seen):
        i=d.insn[a]
        if i.mnemonic=='push' and i.op_str in pops and i.op_str not in got: got.add(i.op_str); pro.add(a)
    ud={}
    for a in seen:
        i=d.insn[a]
        if a in pro: ud[a]=(set(),set()); continue
        if i.mnemonic=='pop': ud[a]=(set(),{fam[i.op_str]} if i.op_str in fam else set()); continue
        if i.mnemonic=='xor' and i.op_str.split(', ')[0]==i.op_str.split(', ')[-1]: ud[a]=(set(),{fam.get(i.op_str.split(',')[0])}-{None}); continue
        try: r,wr=i.regs_access()
        except Exception: r,wr=[],[]
        r={fam[i.reg_name(x)] for x in r if i.reg_name(x) in fam}
        ws=set()
        for x in wr:
            n=i.reg_name(x)
            if n in fam and (n[0]=='e'): ws.add(fam[n])
            elif n in fam and i.mnemonic=='mov' : ws.add(fam[n])
        ud[a]=(r,ws)
    info[f]=[seen,ud,purge,set()]
ch=True;it=0
while ch and it<20:
    ch=False; it+=1
    for f,(seen,ud,purge,live) in info.items():
        L={a:set() for a in seen}; order=sorted(seen,reverse=True); c2=True
        while c2:
            c2=False
            for a in order:
                o=set()
                for s in seen[a]: o|=L.get(s,set())
                i=d.insn[a]; u,wr=ud[a]
                if i.mnemonic=='call':
                    t=i.operands[0].imm if i.operands[0].type==2 else None
                    if t in info: u=info[t][3]
                    o=o-{'eax'}
                n=u|(o-wr)
                if n!=L[a]: L[a]=n;c2=True
        n=L.get(f,set())
        if n!=live: info[f][3]=n; ch=True
with open(av[4],'w') as o:
    for f,(s,u,p,l) in info.items():
        n=names.get(f,'f_%x'%f); k=max([ORD.index(x)+1 for x in l] or [0]); v=int(re.sub(r'(_DE)?(__[0-9a-f]+)?$','',n) in var)
        if v:k=0
        o.write(f'{f:#x} {n} {k} {p//4} {v}\n')
print(len(info),it)
