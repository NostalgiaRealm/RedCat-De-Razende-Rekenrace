"""16-bit disassembly of MOTOR.EXE or OVERZICH.EXE. usage: disassemble16.py EXE FROM TO [DATA_SEGMENT], in hex; needs capstone"""
import sys,struct,re
from capstone import *
d=open(sys.argv[1],'rb').read()
h=struct.unpack('<14H',d[:28]); hdr=h[4]*16; nrel=h[3]; rt=h[12]
print('hdr',hex(hdr),'cs:ip',hex(h[11]),hex(h[10]),'ss',hex(h[7]))
img=d[hdr:]
rel=[struct.unpack('<HH',d[rt+4*i:rt+4*i+4]) for i in range(nrel)]
segs=sorted({struct.unpack('<H',img[s*16+o:s*16+o+2])[0] for o,s in rel}); print([hex(s) for s in segs],nrel)
i=d.find(b'intro.exe'); print('intro.exe at img',hex(i-hdr))
md=Cs(CS_ARCH_X86,CS_MODE_16)
lo,hi=int(sys.argv[2],16),int(sys.argv[3],16)
ds=int(sys.argv[4],16)*16 if len(sys.argv)>4 else None
for x in md.disasm(img[lo:hi],lo):
    s=''
    if ds is not None:
        m=re.search(r'(?:, |push )(0x[0-9a-f]+)$',(x.mnemonic+' '+x.op_str))
        if m:
            q=img[ds+int(m[1],16):ds+int(m[1],16)+60].split(b'\0')[0]
            if len(q)>2 and all(c>=9 for c in q): s=' ; '+repr(q.decode('cp437'))
    print('%04x %s %s%s'%(x.address,x.mnemonic,x.op_str,s))
