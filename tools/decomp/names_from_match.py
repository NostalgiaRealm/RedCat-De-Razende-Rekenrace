"""match_programs.py's table -> 'address name' lines for DecompileWatcom.java"""
import sys
seen={}
for l in open(sys.argv[1]):
    a,n,st,r,b,*s=l.rstrip('\n').split('\t'); p,ba,nm=b.split(':',2)
    if st=='same' or (st=='near' and float(r)>=.93): name=nm if nm!='?' else f'{p}_{ba[2:]}'
    elif st=='near' and nm!='?' and float(r)>=.8: name=nm+'_DE'
    else: name='f_'+a[2:]
    k=seen.get(name,0); seen[name]=k+1
    if k: name+=f'__{a[2:]}'
    print(a,name)
