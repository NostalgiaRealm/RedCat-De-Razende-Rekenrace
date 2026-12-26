import struct,os,hashlib,sys
def ci(d):return {f.upper():os.path.join(d,f) for f in os.listdir(d)}
def load(d):
    f=ci(d);out={}
    for k in f:
        if k.endswith('.IND') and k[:-4]+'.IMG' in f:
            i=open(f[k],'rb').read();m=open(f[k[:-4]+'.IMG'],'rb').read();n=struct.unpack_from('<H',i)[0]
            if len(i)==2+24*n: e=[(i[2+24*j:22+24*j].split(b'\0')[0].decode('latin1').lower(),struct.unpack_from('<I',i,22+24*j)[0]) for j in range(n)]
            else: e=[(str(j),struct.unpack_from('<I',i,2+4*j)[0]) for j in range(n)]
            off=[x[1] for x in e]+[len(m)]
            out[k[:-4]]={e[j][0]:m[off[j]:off[j+1]] for j in range(n)}
    return out
N=load(sys.argv[1]);D=load(sys.argv[2]); H=lambda b:hashlib.sha1(b).hexdigest()
nh={H(b):(a,k) for a in N for k,b in N[a].items()}
for a in N: print('NL',a,len(N[a]),sum(map(len,N[a].values())),(list(N[a])[:60] if not list(N[a])[0].isdigit() else ''))
print()
tot=same=0
for a in D:
    s=[k for k,b in D[a].items() if H(b) in nh]; sb=sum(len(D[a][k]) for k in s); t=sum(map(len,D[a].values())); tot+=t;same+=sb
    print('DE',a,len(D[a]),t,'identical to NL:',len(s),sb, [ (k,len(b)) for k,b in D[a].items() if H(b) not in nh][:45] if not list(D[a])[0].isdigit() else [k for k,b in D[a].items() if H(b) not in nh][:20])
print(tot,same)
