import struct,re
class Blend:
  def __init__(s,path):
    d=s.d=open(path,'rb').read(); assert d[:7]==b'BLENDER'
    hl=17 if d[7:9]==b'17' else 12
    off=hl; s.blocks=[]
    while off<len(d):
      code=d[off:off+4]; sdna,old,ln,nr=struct.unpack_from('<iQqq',d,off+4); off+=32
      s.blocks.append((code,sdna,old,ln,nr,off)); off+=ln
      if code==b'ENDB': break
    s.byold={b[2]:b for b in s.blocks}
    s.multi={}
    for i,bb in enumerate(s.blocks): s.multi.setdefault(bb[2],[]).append(i)
    s.ctx=0
    dna=[b for b in s.blocks if b[0]==b'DNA1'][0]; s._sdna(dna[5])
  def at(s,ptr):
    L=s.multi[ptr]
    if len(L)==1: return s.blocks[L[0]]
    after=[i for i in L if i>=s.ctx]
    return s.blocks[after[0] if after else L[-1]]
  def _sdna(s,o):
    d=s.d; assert d[o:o+4]==b'SDNA'; o0=o; o+=4; al=lambda x:o0+((x-o0+3)&~3)
    def strs(o):
      assert d[o:o+4] in (b'NAME',b'TYPE'),d[o:o+4]; n=struct.unpack_from('<i',d,o+4)[0]; o+=8; out=[]
      for _ in range(n):
        e=d.index(b'\0',o); out.append(d[o:e].decode('latin1')); o=e+1
      return out,al(o)
    s.names,o=strs(o); s.types,o=strs(o)
    assert d[o:o+4]==b'TLEN'; o+=4; s.tlen=struct.unpack_from('<%dh'%len(s.types),d,o); o+=2*len(s.types); o=al(o)
    assert d[o:o+4]==b'STRC'; n=struct.unpack_from('<i',d,o+4)[0]; o+=8; s.structs=[]
    for _ in range(n):
      t,nf=struct.unpack_from('<hh',d,o); o+=4; f=[]
      for _ in range(nf): ft,fn=struct.unpack_from('<hh',d,o); o+=4; f.append((s.types[ft],s.names[fn]))
      s.structs.append((s.types[t],f))
    s.sidx={n:i for i,(n,_) in enumerate(s.structs)}
  def layout(s,sname):
    off=0; L={}
    for t,n in s.structs[s.sidx[sname]][1]:
      cnt=1
      for m in re.findall(r'\[(\d+)\]',n): cnt*=int(m)
      ptr=n.startswith('*') or n.startswith('(*')
      sz=8 if ptr else s.tlen[s.types.index(t)]
      key=re.sub(r'[\*\(\)]|\[.*','',n)
      L[key]=(off,t,ptr,cnt,sz); off+=sz*cnt
    return L
  def get(s,boff,sname,field):
    off,t,ptr,cnt,sz=s.layout(sname)[field]; o=boff+off
    if ptr: return struct.unpack_from('<Q',s.d,o)[0]
    fm={'int':'i','float':'f','short':'h','char':'b','uchar':'B','int64_t':'q','uint64_t':'Q','double':'d','int8_t':'b','uint8_t':'B','uint':'I','ushort':'H','int16_t':'h','int32_t':'i','uint32_t':'I'}.get(t)
    if t=='char' and cnt>1: return s.d[o:o+cnt].split(b'\0')[0].decode('latin1')
    if fm: v=struct.unpack_from('<%d%s'%(cnt,fm),s.d,o); return v[0] if cnt==1 else v
    return o  # nested struct offset
