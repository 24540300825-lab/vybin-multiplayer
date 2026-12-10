# Trọng số skin ĐẦY ĐỦ từ .blend → studio_weights.bin/.json (glTF chỉ giữ 4 influence/đỉnh).
# Đỉnh GLB ↔ đỉnh Blender khớp theo VỊ TRÍ CHÍNH XÁC (fit affine mesh Blender → không gian GLB, sai số ~1e-7),
# không dò tuần tự theo chữ ký 4 influence như bản cũ (bản cũ gán nhầm đỉnh → cape / cổ áo / tóc Vy biến dạng sai khi pose).
# Chỉ lấy vertex group của xương Deform (Blender bỏ qua xương tắt Deform). Cần rig.blend (đã giải nén) ở thư mục chạy.
# python3 weights.py studio_chars.glb OUT [OLD_weights_prefix] [orig_glb_for_fit] [Blender_Source_Inspection.json]
# Full Blender weights mapped to GLB vertices by EXACT position correspondence (affine fit of Blender mesh -> GLB space).
import sys,json,struct,numpy as np
from ext import extract,b,idname,world,mesh_of_object
from scipy.spatial import cKDTree
import itertools
def rots():
  out=[]
  for p in itertools.permutations(range(3)):
    for s in itertools.product([1,-1],repeat=3):
      R=np.zeros((3,3))
      for i in range(3): R[i,p[i]]=s[i]
      if np.linalg.det(R)>0: out.append(R)
  return out
def proc(A,B):
  ma,mb=A.mean(0),B.mean(0); H=(A-ma).T@(B-mb); U,S_,Vt=np.linalg.svd(H); D=np.eye(3)
  if np.linalg.det(Vt.T@U.T)<0: D[2,2]=-1
  R=Vt.T@D@U.T; s=(S_*np.diag(D)).sum()/((A-ma)**2).sum(); t=mb-s*R@ma; return R,s,t
def align(A,G):
  """find s,R,t so that s R A + t matches G (point sets, unknown correspondence, exact subset)."""
  T=cKDTree(G); best=None
  dA=np.linalg.norm(np.ptp(A,0)); dG=np.linalg.norm(np.ptp(G,0)); s0=dG/dA
  for R0 in rots():
    R,s,t=R0,s0,G.mean(0)-s0*R0@A.mean(0)
    for it in range(40):
      X=(s*(R@A.T)).T+t; d,i=T.query(X)
      if d.max()<1e-5: break
      R,s,t=proc(A,G[i])
    X=(s*(R@A.T)).T+t; d,_=T.query(X); r=d.mean()
    if best is None or r<best[0]: best=(r,R,s,t)
    if r<1e-6: break
  return best
def align_affine(A,G):
  r,R,s,t=align(A,G); T=cKDTree(G); M=np.eye(4); M[:3,:3]=s*R; M[:3,3]=t
  Ah=np.c_[A,np.ones(len(A))]
  for it in range(30):
    X=(Ah@M.T)[:,:3]; d,i=T.query(X)
    if d.max()<1e-6: break
    sol,*_=np.linalg.lstsq(Ah,G[i],rcond=None); M[:3,:]=sol.T
  X=(Ah@M.T)[:,:3]; return M,X

def bones_of(armobj):
  for i,x in enumerate(b.blocks):
    if x[0][:2]==b'OB' and idname(x[5])=='OB'+armobj:
      b.ctx=i; arm=b.at(b.get(x[5],'Object','data')); b.ctx=b.blocks.index(arm)
      AL=b.layout('bArmature'); BL=b.layout('Bone'); out={}
      def walk(first):
        while first:
          blk=b.at(first); o=blk[5]; out[b.get(o,'Bone','name')]=not (b.get(o,'Bone','flag') & (1<<12))
          walk(struct.unpack_from('<Q',b.d,o+BL['childbase'][0])[0]); first=b.get(o,'Bone','next')
      walk(struct.unpack_from('<Q',b.d,arm[5]+AL['bonebase'][0])[0]); return out

GLB=sys.argv[1]; OUT=sys.argv[2]; OLD=sys.argv[3] if len(sys.argv)>3 else None; FIT=sys.argv[4] if len(sys.argv)>4 else None
raw=open(GLB,'rb').read(); l=struct.unpack('<I',raw[12:16])[0]; g=json.loads(raw[20:20+l]); B=raw[28+l:]
def acc(i):
  a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
  dt={5126:np.float32,5123:np.uint16,5121:np.uint8}[a['componentType']]; off=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',0); isz=np.dtype(dt).itemsize
  if st and st!=n*isz: return np.frombuffer(B,np.uint8,a['count']*st,off).reshape(a['count'],st)[:,:n*isz].copy().view(dt).reshape(a['count'],n)
  return np.frombuffer(B,dt,a['count']*n,off).reshape(a['count'],n)
N=g['nodes']; sname=lambda i:(N[i].get('extras') or {}).get('sourceName',N[i]['name'])
OL=b.layout('Object'); dq={}
for x in b.blocks:
  if x[0][:2]!=b'OB': continue
  f=struct.unpack_from('<Q',b.d,x[5]+OL['modifiers'][0])[0]
  while f:
    blk=b.byold[f]
    if b.structs[blk[1]][0]=='ArmatureModifierData': dq[idname(x[5])[2:]]=bool(b.get(blk[5],'ArmatureModifierData','deformflag')&4)
    f=b.get(blk[5],'ModifierData','next')
INS={o['name']:o for o in json.load(open(sys.argv[5] if len(sys.argv)>5 else 'Blender_Source_Inspection.json'))['objects']}
_dc={}
def deformset(obj):
  arms=[m['object'] for m in INS.get(obj,{}).get('modifiers',[]) if m['type']=='ARMATURE' and m.get('object')]
  out=set(); known=set()
  for a in arms:
    if a not in _dc: _dc[a]=bones_of(a) or {}
    out|={k for k,v in _dc[a].items() if v}; known|=set(_dc[a])
  return out,known
old=None
if OLD: old=(json.load(open(OLD+'.json'))['meshes'],open(OLD+'.bin','rb').read())
out={'meshes':{}}; chunks=[]; off=0; report=[]
for ni,n in enumerate(N):
  if 'mesh' not in n or 'skin' not in n: continue
  obj=sname(ni)
  try: P,W,G=extract(obj)
  except Exception as e: print('skip',obj,e); continue
  A=np.array(P,np.float64); prs=g['meshes'][n['mesh']]['primitives']
  Gp=[acc(p['attributes']['POSITION']).astype(np.float64) for p in prs]
  M,X=align_affine(A,np.concatenate(Gp))
  if FIT:
    rf=open(FIT,'rb').read(); lf=struct.unpack('<I',rf[12:16])[0]; gf=json.loads(rf[20:20+lf]); Bf=rf[28+lf:]
    for nj,nn in enumerate(gf['nodes']):
      if 'mesh' in nn and 'skin' in nn and (nn.get('extras') or {}).get('sourceName',nn['name'])==obj:
        GG=[]
        for p in gf['meshes'][nn['mesh']]['primitives']:
          a=gf['accessors'][p['attributes']['POSITION']]; bv=gf['bufferViews'][a['bufferView']]
          GG.append(np.frombuffer(Bf,np.float32,a['count']*3,bv.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3).astype(np.float64))
        M2,X2=align_affine(A,np.concatenate(GG)); d2=cKDTree(np.concatenate(GG)).query(X2)[0].max(); d1=cKDTree(np.concatenate(Gp)).query(X)[0].max()
        if d2<d1: M,X=M2,X2
        break
  if cKDTree(np.concatenate(Gp)).query(X)[0].max()>1e-4:   # fit affine mơ hồ (mesh dẹt / đối xứng như lông mày LazyRig) → thử toạ độ world Y-up của chính object trong .blend
    _,ob=mesh_of_object(obj); Mw=np.array(world(ob)); Pw=(Mw@np.c_[A,np.ones(len(A))].T).T[:,:3]; Xw=np.stack([Pw[:,0],Pw[:,2],-Pw[:,1]],1)
    if cKDTree(np.concatenate(Gp)).query(Xw)[0].max()<cKDTree(np.concatenate(Gp)).query(X)[0].max(): X=Xw
  T=cKDTree(X)
  joints=[sname(j) for j in g['skins'][n['skin']]['joints']]; jix={nm:i for i,nm in enumerate(joints)}
  prims=[]; lost=set(); DEF,KNOWN=deformset(obj); nondef=set()
  for pi,pr in enumerate(prs):
    pos=Gp[pi]; cnt=len(pos)
    J0=acc(pr['attributes']['JOINTS_0']).astype(int); W0=acc(pr['attributes']['WEIGHTS_0']).astype(np.float64)
    if W0.max()>1.5: W0=W0/(255. if W0.max()<=255 else 65535.)
    cand=T.query_ball_point(pos, 1e-5); dist,_=T.query(pos)
    rows=[]; amb=0; far=0
    for v in range(cnt):
      cs=cand[v]
      if not cs: far+=1; rows.append([(int(j),float(w)) for j,w in zip(J0[v],W0[v]) if w>0]); continue
      if len(cs)>1:   # several Blender verts at the same spot: pick the one whose top-4 matches glTF's 4 influences
        amb+=1; g4={int(j):w for j,w in zip(J0[v],W0[v]) if w>1e-3}
        def sc(q):
          ws=sorted([(jix[gn],w) for gn,w in W[q] if gn in jix and w>1e-5],key=lambda t:-t[1])[:4]; s_=sum(w for _,w in ws) or 1
          d={j:w/s_ for j,w in ws}; return sum(abs(d.get(k,0)-g4.get(k,0)) for k in set(d)|set(g4))
        cs=[min(cs,key=sc)]
      q=cs[0]; ws={}
      for gn,w in W[q]:
        if w<=1e-5: continue
        if gn in KNOWN and gn not in DEF: nondef.add(gn); continue
        if gn in jix: ws[jix[gn]]=ws.get(jix[gn],0)+w
        else: lost.add(gn)
      it=list(ws.items())   # GIỮ thứ tự vertex group của Blender (MDeformVert): DQ của Blender lật dấu quaternion theo tổng đang cộng dồn → thứ tự có ảnh hưởng
      if len(it)>16: keep={j for j,_ in sorted(it,key=lambda t:-t[1])[:16]}; it=[t for t in it if t[0] in keep]
      rows.append(it)
    K=max(4,min(16,-(-max(len(r) for r in rows)//4)*4))
    J=np.zeros((cnt,K),np.uint16); Wt=np.zeros((cnt,K),np.float32)
    for r,ws in enumerate(rows):
      s=sum(w for _,w in ws) or 1
      for k,(j,w) in enumerate(ws): J[r,k]=j; Wt[r,k]=w/s
    ndiff=0
    if old and obj in old[0]:
      inf=old[0][obj]['prims'][pi]; ok=inf['k']; oJ=np.frombuffer(old[1],np.uint16,cnt*ok,inf['j']).reshape(cnt,ok); oW=np.frombuffer(old[1],np.float32,cnt*ok,inf['w']).reshape(cnt,ok)
      for v in range(cnt):
        a={};c={}
        for k in range(K):
          if Wt[v,k]>0: a[int(J[v,k])]=a.get(int(J[v,k]),0)+float(Wt[v,k])
        for k in range(ok):
          if oW[v,k]>0: c[int(oJ[v,k])]=c.get(int(oJ[v,k]),0)+float(oW[v,k])
        if sum(abs(a.get(k,0)-c.get(k,0)) for k in set(a)|set(c))>0.02: ndiff+=1
    jb=J.tobytes(); wb=Wt.tobytes()
    prims.append({'count':cnt,'k':K,'j':off,'w':off+len(jb)}); chunks+=[jb,wb]; off+=len(jb)+len(wb)
    report.append(f'{obj} p{pi}: n={cnt} K={K} fit-maxdist={dist.max():.1e} far={far} ambiguous={amb} changed-vs-old={ndiff}')
  if nondef: report.append(f'   {obj}: groups of NON-deform bones ignored (Blender ignores them too): {sorted(nondef)}')
  if lost: report.append(f'   {obj}: vertex groups with no GLB joint (dropped): {sorted(lost)}')
  out['meshes'][obj]={'dq':dq.get(obj,False),'prims':prims}
open(OUT+'.bin','wb').write(b''.join(chunks)); json.dump(out,open(OUT+'.json','w'))
print('\n'.join(report))
