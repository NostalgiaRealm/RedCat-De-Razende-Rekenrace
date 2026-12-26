"""usage: re-python compare_data.py UPSTREAM NL_EXE NL_NAMES DE_EXE NL.lst DE.lst OUT
Pairs the data addresses of two builds through the operands of instructions that match, then compares the data behind
each pair: strings and pointer targets by content, the rest byte by byte. NL.lst/DE.lst come from program_listing.py."""
import sys,re,difflib,bisect
a=sys.argv; sys.argv=[a[0],a[1]]; sys.path.insert(0,a[0].rsplit('/',1)[0])
import match_programs as M
N,D=M.Img(a[2]),M.Img(a[4]); nm={}
for l in open(a[3]):
    m=re.match(r'0x([0-9a-f]+)\s+(\S+)',l)
    if m: nm[int(m[1],16)]=m[2]
def rd(p): return open(p).read().split('\n')[:-1],[int(x,16) for x in open(p+'.addr').read().split()]
def nrm(t): return re.sub(r"'[^']*'|\"[^\"]*\"",'S',re.sub(r'call .*','call',t))
(nt,na),(dt,da)=rd(a[5]),rd(a[6])
sm=difflib.SequenceMatcher(None,[nrm(x) for x in nt],[nrm(x) for x in dt],False)
pair={}
def fx(im,x):
    return [im.fix[x+k] for k in range(12) if x+k in im.fix]
for i,j,n in sm.get_matching_blocks():
    for k in range(n):
        if nt[i+k].startswith(('==','db')): continue
        e1=na[i+k+1] if i+k+1<len(na) else na[i+k]+6; e2=da[j+k+1] if j+k+1<len(da) else da[j+k]+6
        p=[N.fix[x] for x in range(na[i+k],e1) if x in N.fix]; q=[D.fix[x] for x in range(da[j+k],e2) if x in D.fix]
        if len(p)==len(q):
            for x,y in zip(p,q):
                if not N.is_code(x) and not D.is_code(y): pair.setdefault(x,{}).setdefault(y,0); pair[x][y]+=1
# pointers inside paired data
P={x:max(v,key=v.get) for x,v in pair.items()}
S=sorted(P); out=open(a[7],'w'); seen=set()
def size(x):
    i=bisect.bisect(S,x); return (S[i]-x) if i<len(S) else 64
q=list(S); done=set(); diffs=[]
def val(im,x):
    if x in im.fix:
        t=im.fix[x]; s=im.cstr(t); return ('p',s if s is not None else im.read(t,1)==b'\0' and '' )
for x in q:
    if x in done: continue
    done.add(x); y=P[x]; n=size(x)
    if n>0x4000: n=0x4000
    s1,s2=N.cstr(x),D.cstr(y)
    if s1 and s2 and len(s1)>2:
        if s1!=s2: diffs.append((x,y,f'str {s1!r} -> {s2!r}'))
        k=len(s1)+1
        if n<=k+4: continue
        continue
    k=0; rows=[]
    while k<n:
        pn,pd=val(N,x+k),val(D,y+k)
        if pn or pd:
            if pn!=pd and not(pn and pd and not pn[1] and not pd[1]): rows.append(f'+{k:#x} ptr {pn and pn[1]!r} -> {pd and pd[1]!r}')
            k+=4; continue
        b,c=N.read(x+k,1),D.read(y+k,1)
        if b!=c:
            m=k&~1; b,c=N.read(x+m,2),D.read(y+m,2)
            rows.append(f'+{m:#x} {int.from_bytes(b,"little",signed=True)} -> {int.from_bytes(c,"little",signed=True)}'); k=m+2; continue
        k+=1
    if rows: diffs.append((x,y,f'size {n:#x}: {len(rows)} differences\n    '+'\n    '.join(rows[:400])))
import collections
for x,y,t in diffs:
    out.write(f'NL {x:#x} {nm.get(x,"")} DE {y:#x}: {t}\n')
print(len(P),'pairs',len(diffs),'differences')
