# Trọng số skin ĐẦY ĐỦ từ .blend (glTF exporter chỉ giữ 4 influence/đỉnh → cape, cổ áo lông của Vy bị răng cưa khi gập).
# Xuất assets/photobooth/studio_weights.bin + .json: mỗi primitive skin → K influence (4/8/12/16) theo thứ tự đỉnh của GLB.
import json,struct,sys,numpy as np
from ext import extract, b, idname
import ext
GLB=sys.argv[1]; OUT=sys.argv[2]
raw=open(GLB,'rb').read(); l=struct.unpack('<I',raw[12:16])[0]; g=json.loads(raw[20:20+l]); bl=struct.unpack('<I',raw[20+l:24+l])[0]; B=raw[28+l:28+l+bl]
def acc(i):
  a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
  dt={5126:np.float32,5123:np.uint16,5121:np.uint8}[a['componentType']]; st=bv.get('byteStride',0); off=bv.get('byteOffset',0)+a.get('byteOffset',0)
  if st and st!=n*np.dtype(dt).itemsize:
    r=np.frombuffer(B,np.uint8,a['count']*st,off).reshape(a['count'],st)[:,:n*np.dtype(dt).itemsize].copy(); return r.view(dt).reshape(a['count'],n)
  return np.frombuffer(B,dt,a['count']*n,off).reshape(a['count'],n)
N=g['nodes']; sname=lambda i:(N[i].get('extras') or {}).get('sourceName',N[i]['name'])
# armature modifier: DQ (Preserve Volume) theo từng object
OL=b.layout('Object'); dq={}
for x in b.blocks:
  if x[0][:2]!=b'OB': continue
  f=struct.unpack_from('<Q',b.d,x[5]+OL['modifiers'][0])[0]
  while f:
    blk=b.byold[f]
    if b.structs[blk[1]][0]=='ArmatureModifierData': dq[idname(x[5])[2:]]=bool(b.get(blk[5],'ArmatureModifierData','deformflag')&4)
    f=b.get(blk[5],'ModifierData','next')
out={'meshes':{}}; chunks=[]; off=0
for ni,n in enumerate(N):
  if 'mesh' not in n or 'skin' not in n: continue
  obj=sname(ni)
  try: P,W,G=extract(obj)
  except Exception as e: print('skip',obj,e); continue
  joints=[sname(j) for j in g['skins'][n['skin']]['joints']]; jix={nm:i for i,nm in enumerate(joints)}
  # đỉnh GLB ↔ đỉnh Blender: exporter xếp đỉnh theo chỉ số đỉnh Blender (tách đôi ở seam) → dò tuần tự, khớp chữ ký 4 influence lớn nhất
  def top4(ws):
    ws=[(jix[gn],w) for gn,w in ws if gn in jix and w>1e-5]; ws.sort(key=lambda t:-t[1]); ws=ws[:4]; s_=sum(w for _,w in ws) or 1
    return [(j,w/s_) for j,w in ws]
  sig=[top4(ws) for ws in W]
  def match(a,j4,w4):
    m={j:w for j,w in a if w>2e-3}
    got=[(int(j),float(w)) for j,w in zip(j4,w4) if w>2e-3]
    if len(got)!=len(m): return False
    return all(j in m and abs(m[j]-w)<0.03 for j,w in got)
  prims=[]
  for pi,pr in enumerate(g['meshes'][n['mesh']]['primitives']):
    J0=acc(pr['attributes']['JOINTS_0']); W0=acc(pr['attributes']['WEIGHTS_0']).astype(np.float64)
    if W0.max()>1.5: W0=W0/(255. if W0.max()<=255 else 65535.)
    cnt=len(J0); rows=[]; miss=0; p=0
    for k in range(cnt):
      q=p
      while q<len(sig) and not match(sig[q],J0[k],W0[k]): q+=1
      if q>=len(sig): miss+=1; rows.append([(int(j),float(w)) for j,w in zip(J0[k],W0[k]) if w>0]); continue
      p=q; ws=[(jix[gn],w) for gn,w in W[q] if gn in jix and w>1e-5]; ws.sort(key=lambda t:-t[1]); rows.append(ws[:16])
    K=max(4,min(16,-(-max(len(r) for r in rows)//4)*4))
    J=np.zeros((cnt,K),np.uint16); Wt=np.zeros((cnt,K),np.float32)
    for r,ws in enumerate(rows):
      s=sum(w for _,w in ws) or 1
      for k,(j,w) in enumerate(ws): J[r,k]=j; Wt[r,k]=w/s
    jb=J.tobytes(); wb=Wt.tobytes()
    prims.append({'count':cnt,'k':K,'j':off,'w':off+len(jb)}); chunks+= [jb,wb]; off+=len(jb)+len(wb)
    print(f'{obj} p{pi}: {cnt} verts K={K} miss={miss}')
  out['meshes'][obj]={'dq':dq.get(obj,False),'prims':prims}
open(OUT+'.bin','wb').write(b''.join(chunks)); json.dump(out,open(OUT+'.json','w'))
print('bytes',off)
