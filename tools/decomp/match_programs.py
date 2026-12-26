"""Compare every function of a German program with all functions of the Dutch programs.
usage: re-python match_programs.py UPSTREAM NL_DIR DE_EXE OUT.tsv [NLPROG ...]
Fixups (known from the LE tables) and call targets are masked, so moved but equal code matches exactly.
status: same (equal bytes after masking), near (similar instructions, ratio), new."""
import sys,os,re,struct,difflib,glob
up,nldir,de,out=(sys.argv+[""]*5)[1:5]; order=sys.argv[5:] or ["rrrmenu","rrr","reken","intro"]
sys.path.insert(0,up+'/tools')
import leparse,funcs
class Img:
    def __init__(s,path):
        le=leparse.LE(open(path,'rb').read()); imgs,_=le.load()
        o=le.objects; s.code=bytes(imgs[1]); s.code_base=o[0]['base']; s.data=bytes(imgs[2]); s.data_base=o[1]['base']
        s.entry=le.summary()['entry']; s.fix={}
        for ob in o:
            for k in range(ob['page_count']):
                for st,so,t,off in le.fixups(ob['page_index']+k):
                    s.fix[ob['base']+k*le.page_size+so]=le.objects[t-1]['base']+off
    def is_code(s,a): return s.code_base<=a<s.code_base+len(s.code)
    def read(s,a,n):
        if s.is_code(a): return s.code[a-s.code_base:a-s.code_base+n]
        if s.data_base<=a<s.data_base+len(s.data): return s.data[a-s.data_base:a-s.data_base+n]
        return b''
    def u32(s,a):
        b=s.read(a,4); return struct.unpack('<I',b)[0] if len(b)==4 else None
    def cstr(s,a):
        b=s.read(a,200).split(b'\0')[0]
        return b.decode('latin1') if len(b)>1 and all(31<c or c in(10,13,9) for c in b) else None
def load(path,names):
    im=Img(path); d=funcs.Descent(im)
    extra=set(names)|{t for t in im.fix.values() if im.is_code(t)}
    # code pointers in data and code are function starts or jump tables; only trust those that decode
    d.run([im.entry],funcs.scan_calls(im)|{a for a in names if im.is_code(a)})
    fs=sorted(f for f in d.funcs if im.is_code(f))
    ptr={im.fix[a] for a in im.fix if im.data_base<=a and im.is_code(im.fix[a])}
    for a in list(im.fix):
        # mov reg/mem, offset func
        t=im.fix[a]
        if im.is_code(a) and im.is_code(t) and t not in d.insn: ptr.add(t)
    for p in sorted(ptr):
        if p not in d.funcs and p not in d.insn and d.walk(p,trial=True): d.funcs.add(p); d._drain()
    return im,d,sorted(f for f in d.funcs if im.is_code(f))
def body(im,d,fs,i):
    a=fs[i]; e=fs[i+1] if i+1<len(fs) else im.code_base+len(im.code)
    return a,e
def norm(im,d,a,e):
    b=bytearray(); toks=[]; x=a; n=0
    while x<e:
        ins=d.insn.get(x)
        if ins is None:
            x+=1; continue
        raw=bytearray(ins.bytes)
        for k in range(len(raw)):
            if x+k in im.fix:
                raw[k:k+4]=b'\0\0\0\0'
        if raw[0] in (0xe8,): raw[1:5]=b'\0'*4
        elif ins.mnemonic[0]=='j' and ins.operands and ins.operands[0].type==2:
            t=ins.operands[0].imm
            if not a<=t<e: raw=raw[:1]+b'X' if len(raw)<6 and raw[0]!=0x0f else raw[:2]+b'X'
        b+=raw; toks.append(bytes(raw)); x+=ins.size; n+=ins.size
    return bytes(b),toks,n
names={}
if __name__!="__main__": order=[]
for p in order:
    n={}
    for l in open(f'{up}/data/{p}_names.txt'):
        m=re.match(r'0x([0-9a-f]+)\s+(\S+)',l)
        if m: n[int(m[1],16)]=m[2]
    names[p]=n
exe={'rrr':'RRR.EXE','rrrmenu':'RRRMENU.EXE','reken':'REKEN.EXE','intro':'INTRO.EXE'}
if __name__=='__main__':
    lib={}; allf=[]
    for p in order:
        im,d,fs=load(f'{nldir}/{exe[p]}',names[p])
        for i in range(len(fs)):
            a,e=body(im,d,fs,i); b,t,n=norm(im,d,a,e)
            if n<4: continue
            lib.setdefault(b,[]).append((p,a,names[p].get(a,'?'))); allf.append((p,a,names[p].get(a,'?'),t,n))
    im,d,fs=load(de,{}); rows=[]; c={}
    seen=set(); cache=[(p,a,nm,t,n,set(t)) for p,a,nm,t,n in allf]
    for i in range(len(fs)):
        a,e=body(im,d,fs,i); b,t,n=norm(im,d,a,e)
        if n<1: continue
        strs=[]
        for x in range(a,e):
            if x in im.fix and im.fix[x]>=im.data_base:
                s=im.cstr(im.fix[x]); 
                if s and s not in strs: strs.append(s)
        if b in lib:
            h=lib[b]; best=h[0]
            for q in h:
                if q[2]!='?' : best=q;break
            r=('same',1.0,best)
        else:
            st=set(t); q=[]
            for p,aa,nm,tt,nn,ss in cache:
                if not(0.3<nn/max(n,1)<3): continue
                j=len(st&ss)/max(1,len(st|ss))
                q.append((j,p,aa,nm,tt))
            q.sort(key=lambda z:-z[0]); bestr=0;best=('',0,'')
            for j,p,aa,nm,tt in q[:12]:
                s=difflib.SequenceMatcher(None,t,tt,autojunk=False).ratio()
                if s>bestr: bestr=s;best=(p,aa,nm)
            r=('near' if bestr>=.6 else 'new',bestr,best)
        c.setdefault(r[0],[0,0]); c[r[0]][0]+=1; c[r[0]][1]+=n
        rows.append((a,n,r[0],r[1],r[2],strs))
    with open(out,'w') as f:
        for a,n,s,r,b,st in rows: f.write(f"{a:#x}\t{n}\t{s}\t{r:.2f}\t{b[0]}:{b[1]:#x}:{b[2]}\t{' | '.join(repr(x)[:60] for x in st[:6])}\n")
    print(os.path.basename(de),c)
