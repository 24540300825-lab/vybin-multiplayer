"""GLB Tripo (đã giải nén bằng tools/noel/r3/tripo_dec.mjs) → đồ nội thất nhẹ cho map trong nhà: lưới thưa + UV mới + màu trung tính (gỡ sáng tối vẽ sẵn, gần như không nướng AO) / pháp tuyến tiếp tuyến / nhám-kim loại nướng từ lưới gốc.
python3 tripo_prop.py <in.glb> <out.npz> <rộng,cao,sâu mét; 0 = theo tỉ lệ gốc> <số tam giác> <px> [sofa3] [gain=1.2] [keep=.14: phần sáng tối gốc giữ lại; vải ca-rô / đồ Tripo đã gỡ sáng dùng .8–1] [soft=120] [rmin=250: vải lì] [yaw độ]
sofa3: sofa 2 chỗ → 3 chỗ (chèn đệm giữa ghép từ nửa đệm sát khe, đối xứng nên hai mép khớp tuyệt đối)"""
import sys,json,struct,ctypes,math,numpy as np,cv2,xatlas,fast_simplification as fs,trimesh
from scipy.spatial import cKDTree; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../noel/r3'); from neutral import flat
SRC,OUT,DIM,TC,TX=sys.argv[1:6]; DIM=np.array([float(v) for v in DIM.split(',')]); TC,TX=int(TC),int(TX); S3='sofa3' in sys.argv; AOK=.06; SNOW=next((float(a[5:]) for a in sys.argv if a[:5]=='snow='),0); KEEP=next((float(a[5:]) for a in sys.argv if a[:5]=='keep='),.14); RMIN=next((float(a[5:]) for a in sys.argv if a[:5]=='rmin='),0); SMO=next((int(a[5:]) for a in sys.argv if a[:5]=='soft='),0); GAIN=next((float(a[5:]) for a in sys.argv if a[:5]=='gain='),1.); YAW=float(sys.argv[-1]) if sys.argv[-1].lstrip('-').isdigit() and len(sys.argv)>6 else 0
b=open(SRC,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); o=28+n
def acc(i): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; return np.frombuffer(b,{5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],a['count']*c,o+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
im=lambda t:cv2.imdecode(np.frombuffer(b,'u1',j['bufferViews'][(q:=j['images'][j['textures'][t['index']]['source']])['bufferView']]['byteLength'],o+j['bufferViews'][q['bufferView']].get('byteOffset',0)),1)[:,:,::-1]
_ps=[[],[],[],[]]; MI=[]; MATS=[]; _k=0; one=np.ones((8,8,3),'u1')
for me in j['meshes']:          # gộp mọi phần lưới, mỗi phần nhớ vật liệu của mình
    for pr in me['primitives']:
        if j['materials'][pr.get('material',0)].get('alphaMode')=='BLEND': continue      # mặt kính: bỏ
        a_=pr['attributes']; p_=acc(a_['POSITION']).astype('f4'); f_=acc(pr['indices']).reshape(-1,3).astype('i8'); m=j['materials'][pr.get('material',0)]; q_=m.get('pbrMetallicRoughness',{}); t_=lambda d,k,f:im(d[k]) if k in d else (one*f).astype('u1')
        _ps[0].append(p_); _ps[1].append(acc(a_['NORMAL']).astype('f4')); _ps[2].append(acc(a_['TEXCOORD_0']).astype('f4') if 'TEXCOORD_0' in a_ else np.zeros((len(p_),2),'f4')); _ps[3].append(f_+_k); _k+=len(p_); MI+=[len(MATS)]*len(p_)
        cf=np.array(q_.get('baseColorFactor',[1,1,1,1])[:3]); MATS.append((np.clip(t_(q_,'baseColorTexture',255).astype('f4')*cf**(1/2.2),0,255).astype('u1'),np.clip(t_(q_,'metallicRoughnessTexture',255).astype('f4')*[1,q_.get('roughnessFactor',1),q_.get('metallicFactor',1)],0,255).astype('u1'),t_(m,'normalTexture',np.array([128,128,255])),m.get('alphaMode','OPAQUE')))
P,N,UV,I=map(np.concatenate,_ps); MI=np.array(MI,'f4'); UV=np.c_[UV,MI].astype('f4')      # UV cột 3 = số vật liệu
if any(x[3]!='OPAQUE' for x in MATS): print('CÓ vật liệu trong suốt',[x[3] for x in MATS])
N=N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-9)
def clip(P,N,U,I,ax,x0,keep):      # cắt lưới bằng mặt phẳng trục ax = x0, giữ phía keep (±1); đỉnh cắt nội suy
    d=(P[:,ax]-x0)*keep; s=d[I]>=0; c=s.sum(1); F=[I[c==3]]; nP,nN,nU=[P],[N],[U]; base=len(P)
    for cnt in(1,2):
        T=I[c==cnt]; q=s[c==cnt]; lone=np.argmax(q if cnt==1 else ~q,1); r=np.arange(len(T)); a,b_,c_=T[r,lone],T[r,(lone+1)%3],T[r,(lone+2)%3]
        def cut(u,v):
            global _; t=(d[u]/(d[u]-d[v]))[:,None]; nonlocal_[0]; i0=nonlocal_[0]; nP.append(P[u]+(P[v]-P[u])*t); nN.append(N[u]+(N[v]-N[u])*t); nU.append(U[u]+(U[v]-U[u])*t); nonlocal_[0]+=len(u); return np.arange(i0,i0+len(u))
        nonlocal_=[base]; e,f=cut(a,b_),cut(a,c_); base=nonlocal_[0]; F+=[np.c_[a,e,f]] if cnt==1 else [np.c_[e,b_,c_],np.c_[e,c_,f]]
    P2,N2,U2=map(np.concatenate,(nP,nN,nU)); F=np.concatenate(F); u,inv=np.unique(F,return_inverse=True); return P2[u].astype('f4'),N2[u].astype('f4'),U2[u].astype('f4'),inv.reshape(-1,3)
if S3:
    h=.19; L=clip(P,N,UV,I,0,0,-1); R=clip(P,N,UV,I,0,0,1); Mi=clip(*L,0,-h,1); fl=np.array([-1,1,1],'f4'); sh=lambda M,x:(M[0]+np.array([x,0,0],'f4'),*M[1:]); mir=lambda M:(M[0]*fl,M[1]*fl,M[2],M[3][:,::-1])
    parts=[sh(L,-h),sh(mir(Mi),-h),sh(Mi,h),sh(R,h)]; k=0; A=[[],[],[],[]]
    for p,q,u,f in parts: A[0].append(p); A[1].append(q); A[2].append(u); A[3].append(f+k); k+=len(p)
    P,N,UV,I=map(np.concatenate,A)
if 'tallest' in sys.argv:      # chỉ lấy món cao nhất trong bộ (ấm trà)
    from scipy.sparse import coo_matrix as CM; from scipy.sparse.csgraph import connected_components as CC
    w_=np.unique(P.round(5),axis=0,return_inverse=True)[1].reshape(-1); E=w_[I]; k=w_.max()+1; cc=CC(CM((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,2]])),(k,k)),False)[1][w_]; t_=np.argmax(P[:,1]); c0=P[cc==cc[t_]].mean(0); R0=.13*float(1); ids=[i for i in np.unique(cc) if np.hypot(*(P[cc==i].mean(0)-c0)[[0,2]])<R0]; I=I[np.isin(cc[I[:,0]],ids)]; u,iv=np.unique(I,return_inverse=True); P,N,UV,I=P[u],N[u],UV[u],iv.reshape(-1,3); print('lấy',len(ids),'mảnh',np.ptp(P,0).round(3))
MESH=next((a[5:] for a in sys.argv if a[:5]=='mesh='),''); MZ=np.load(MESH) if MESH else None      # mesh=<npz>: giữ nguyên lưới + UV đã duyệt, chỉ nướng lại texture nét hơn (tự tìm góc quay)
if MESH:
    MP=MZ['P'].astype('f8'); DIM=np.ptp(MP,0); mv=MP[np.random.default_rng(1).choice(len(MP),min(len(MP),900),False)]; bq=(9,0)
    for a in(0,90,180,-90,45,-45,135,-135):
        c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); q_=P[I].mean(1)[::max(1,len(I)//60000)]@np.array([[c,0,s],[0,1,0],[-s,0,c]]).T; f_=P@np.array([[c,0,s],[0,1,0],[-s,0,c]]).T; l_,h_=f_.min(0),f_.max(0); q_=(q_-[(l_[0]+h_[0])/2,l_[1],(l_[2]+h_[2])/2])*(DIM/(h_-l_))+[(MP[:,0].min()+MP[:,0].max())/2,MP[:,1].min(),(MP[:,2].min()+MP[:,2].max())/2]; e_=np.median(cKDTree(q_).query(mv)[0])/DIM.max(); bq=min(bq,(e_,a))
    YAW=bq[1]; print('KHỚP yaw',YAW,'lệch %.4f'%bq[0])
if YAW: c,s=math.cos(math.radians(YAW)),math.sin(math.radians(YAW)); Q=np.array([[c,0,s],[0,1,0],[-s,0,c]],'f4'); P,N=P@Q.T,N@Q.T
YM=next((float(a[5:]) for a in sys.argv if a[:5]=='ymin='),0)
if YM:      # chỉ giữ phần trên (cắt theo tỉ lệ chiều cao)
    y_=P[:,1].min()+YM*np.ptp(P[:,1]); P,N,UV,I=clip(P,N,UV,I,1,y_,1)
lo,hi=P.min(0),P.max(0); DIM=(hi-lo) if not DIM.any() else DIM; K=np.where(DIM>0,DIM/(hi-lo),0); K=np.where(K>0,K,K[K>0].min()); DIM=K*(hi-lo); P=((P-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])*K).astype('f4'); N=(N/K).astype('f4'); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; print('kéo theo trục',(K/K.min()).round(3))
q=np.round(P*1e5).astype('i8'); _,fi,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); W=P[fi]; F=inv.reshape(-1)[I]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
if SM:=SMO:      # làm mềm nếp nhăn sâu (Taubin) để đèn không cắt thành vệt đen; pháp tuyến gốc chỉ giữ 35%
    from scipy.sparse import coo_matrix,diags
    E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; A_=coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(len(W),len(W))).tocsr(); A_=diags(1/np.maximum(np.asarray(A_.sum(1)).ravel(),1))@A_; w0=W.astype('f8')
    for _ in range(SM): w0+=.5*(A_@w0-w0); w0-=.505*(A_@w0-w0)
    e=np.cross(w0[F[:,1]]-w0[F[:,0]],w0[F[:,2]]-w0[F[:,0]]); sn=np.zeros_like(w0); [np.add.at(sn,F[:,q_],e) for q_ in range(3)]; sn/=np.linalg.norm(sn,axis=1,keepdims=True)+1e-12
    SN=sn.copy()
    for _ in range(SM*3): SN=A_@SN
    SN/=np.linalg.norm(SN,axis=1,keepdims=True)+1e-12; sn=SN*.8+sn*.2; W=w0.astype('f4'); P=W[inv.reshape(-1)]; N=(N*.25+sn[inv.reshape(-1)]*.75).astype('f4'); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
V,G=W,F
if MESH: V=MZ['P'].astype('f4'); V=V-np.array([(V[:,0].min()+V[:,0].max())/2,V[:,1].min(),(V[:,2].min()+V[:,2].max())/2],'f4'); G=MZ['I'].astype('i8'); SM=0
for ag in(3,5,7,8,9):
    if not MESH and len(G)>TC*1.03: V,G=fs.simplify(V.astype('f4'),G.astype('i4'),target_count=TC,agg=ag)
if not MESH: atl=xatlas.Atlas(); atl.add_mesh(V.astype('f4'),G.astype('u4')); co=xatlas.ChartOptions(); co.max_iterations=3; co.normal_deviation_weight=1.; co.max_cost=4.; po=xatlas.PackOptions(); po.resolution=TX; po.padding=4; po.bilinear=True; atl.generate(co,po); vm,G2,uv=atl[0]
else: vm,G2,uv=np.arange(len(V)),G,MZ['U'].astype('f4')[:,:2]
HR=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(P,I,process=False)); T=cKDTree(P); V2=V[vm].astype('f4'); e=np.cross(V[G[:,1]]-V[G[:,0]],V[G[:,2]]-V[G[:,0]]); vn=np.zeros_like(V); [np.add.at(vn,G[:,k],e) for k in range(3)]; vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12; vn=(vn*.1+SN[cKDTree(W).query(V)[1]]*.9) if SM else vn; vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12; N2=MZ['N'].astype('f4') if MESH else vn[vm].astype('f4'); uv=uv.astype('f4')
lib=ctypes.CDLL('/tmp/raster.so'); f=lambda a,t:np.ascontiguousarray(a).ctypes.data_as(ctypes.POINTER(t)); oP=np.zeros((TX*TX,3),'f4'); oN=np.zeros_like(oP); M=np.zeros(TX*TX,'u1'); g=G2.astype('u4'); lib.raster(len(g),f(g,ctypes.c_uint),f(V2,ctypes.c_float),f(N2,ctypes.c_float),f(uv,ctypes.c_float),TX,f(oP,ctypes.c_float),f(oN,ctypes.c_float),f(M,ctypes.c_ubyte))
k=np.nonzero(M)[0]; X,Nn=oP[k],oN[k]; Nn=Nn/(np.linalg.norm(Nn,axis=1,keepdims=True)+1e-9); D=float(DIM.max()); tri=np.full(len(k),-1); loc=X.copy(); best=np.full(len(k),1e9)
for off in(.006,.02):
    ht,ri,lc=HR.intersects_id((X+Nn*off*D).astype('f8'),(-Nn).astype('f8'),multiple_hits=False,return_locations=True); dd=np.linalg.norm(lc-X[ri],axis=1); fn=np.cross(P[I[ht][:,1]]-P[I[ht][:,0]],P[I[ht][:,2]]-P[I[ht][:,0]]); ok=(dd<best[ri])&(dd<off*D*1.5)&((fn*Nn[ri]).sum(1)>0); tri[ri[ok]]=ht[ok]; loc[ri[ok]]=lc[ok]; best[ri[ok]]=dd[ok]
mi=tri<0; print('bắn trượt',round(mi.mean(),4)); nv=T.query(X[mi])[1]; tof=np.zeros(len(P),'i8'); tof[I.ravel()]=np.repeat(np.arange(len(I)),3); tri[mi]=tof[nv]; loc[mi]=P[nv]
Tq=I[tri]; w=np.nan_to_num(trimesh.triangles.points_to_barycentric(P[Tq],loc)).clip(0,1); w/=w.sum(1,keepdims=True)+1e-9; hn=(N[Tq]*w[:,:,None]).sum(1); hu=(UV[Tq]*w[:,:,None]).sum(1).astype('f4')
HM=UV[I[tri][:,0],2].astype(int)
def sam(ch):
    r=np.zeros((len(hu),3),'f4')
    for mi in np.unique(HM):
        im=MATS[mi][ch]; w_=np.flatnonzero(HM==mi); u_=np.mod(hu[w_,:2],1)
        for i in range(0,len(w_),30000): r[w_[i:i+30000]]=cv2.remap(im,(u_[i:i+30000,0]*im.shape[1]-.5)[None].astype('f4'),(u_[i:i+30000,1]*im.shape[0]-.5)[None].astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)[0].reshape(-1,3)
    return r
def frame(p,u,n):      # khung tiếp tuyến giống three.js (đạo hàm), v hướng lên
    u=u[:,:,:2]
    a,b_=p[:,1]-p[:,0],p[:,2]-p[:,0]; du,dv=u[:,1]-u[:,0],u[:,2]-u[:,0]; det=du[:,0]*dv[:,1]-du[:,1]*dv[:,0]; det=np.where(np.abs(det)<1e-14,1e-14,det)[:,None]; t=(a*dv[:,1:]-b_*du[:,1:])/det; bt=-(b_*du[:,:1]-a*dv[:,:1])/det
    t=t-n*(t*n).sum(1,keepdims=True); bt=bt-n*(bt*n).sum(1,keepdims=True); return t/(np.linalg.norm(t,axis=1,keepdims=True)+1e-9),bt/(np.linalg.norm(bt,axis=1,keepdims=True)+1e-9)
hn/=np.linalg.norm(hn,axis=1,keepdims=True)+1e-9; t,bt=frame(P[Tq],UV[Tq],hn); d=sam(2)/127.5-1; wn=t*d[:,:1]+bt*d[:,1:2]+hn*d[:,2:]; wn/=np.linalg.norm(wn,axis=1,keepdims=True)+1e-9
fid=np.full(TX*TX,-1,'i4'); idm=np.full((TX,TX),-1,'i4'); [cv2.fillConvexPoly(idm,np.round((uv[t_]*TX-.5)*16).astype('i4'),i,cv2.LINE_8,4) for i,t_ in enumerate(G2)]; fk=idm.ravel()[k]; fk[fk<0]=0; tl,bl=frame(V2[G2[fk]],uv[G2[fk]],Nn); nt=np.stack([(wn*tl).sum(1),(wn*bl).sum(1),(wn*Nn).sum(1).clip(.15,1)],1); nt/=np.linalg.norm(nt,axis=1,keepdims=True)
rg=np.random.default_rng(3); h_=np.zeros(len(X),'f4'); SX=X+Nn*.004*D
for i in range(0 if MESH else 40):
    d=rg.normal(size=X.shape); d/=np.linalg.norm(d,axis=1,keepdims=True); d+=wn*1.02; d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9; _,ri,lc=HR.intersects_id(SX,d,multiple_hits=False,return_locations=True); h_[ri]+=np.clip(1-np.linalg.norm(lc-SX[ri],axis=1)/(.16*D),0,1)
A=np.ones(TX*TX,'f4'); A[k]=1-h_/40; W_=cv2.GaussianBlur(M.reshape(TX,TX).astype('f4'),(0,0),1.5); A=(cv2.GaussianBlur((A*M).reshape(TX,TX),(0,0),1.5)/np.maximum(W_,1e-3)).ravel(); ao=A[k,None]
col=flat(sam(0),KEEP) if KEEP<1 else sam(0); mr=sam(1); mr[:,1]=np.maximum(mr[:,1],RMIN); 
if SNOW:      # tuyết phủ: mặt ngửa + thoáng trời (không bị che) → trắng; bỏ qua lửa
    up=np.ones(len(X)); _,ri,_l=HR.intersects_id(X+Nn*.01*D,np.tile([0,1.,0],(len(X),1)),multiple_hits=False,return_locations=True); up[ri]=0; nz=np.sin(X[:,0]*23/D+X[:,2]*17/D)*.5+np.sin(X[:,0]*61/D-X[:,2]*47/D+1)*.3; e_=np.clip((Nn[:,1]*.75+wn[:,1]*.25+nz*.10-(1-SNOW*.62))/.16,0,1); ST=next((float(a[8:]) for a in sys.argv if a[:8]=='snowtop='),0); hy_=(X[:,1]-X[:,1].min())/np.ptp(X[:,1]); e_=np.clip((hy_+nz*.09-ST)/.16,0,1) if ST else e_; up=np.ones(len(X)) if ST else up; up=cv2.GaussianBlur(np.where(M.reshape(TX,TX)>0,np.bincount(k,up,TX*TX).reshape(TX,TX),0).astype('f4'),(0,0),1.6)/np.maximum(cv2.GaussianBlur(M.reshape(TX,TX).astype('f4'),(0,0),1.6),1e-3); sn_=e_*e_*(3-2*e_)*np.clip(up.ravel()[k]*1.3-.15,0,1); fire=(col[:,0]>185)&(col[:,2]<95)&(col[:,1]>60); sn_[fire]=0; sn_=sn_[:,None]; col=col*(1-sn_)+np.array([236,241,247])*sn_; mr[:,1:2]=mr[:,1:2]*(1-sn_)+205*sn_; mr[:,2:3]*=1-sn_; print('tuyết',sn_.mean().round(2))
out=[np.zeros((TX*TX,3),'f4') for _ in range(3)]; out[0][k]=GAIN*col*(1-AOK+AOK*ao); out[1][k]=(nt*.5+.5)*255; out[2][k]=np.c_[ao*255,mr[:,1:2],mr[:,2:3]]
mk=M.reshape(TX,TX).astype('f4'); im3=[x.reshape(TX,TX,3) for x in out]
for _ in range(10):
    w_=cv2.blur(mk,(3,3)); nw=(mk==0)&(w_>0)
    for a in im3: s_=cv2.blur(a*mk[...,None],(3,3)); a[nw]=s_[nw]/w_[nw][:,None]
    mk[nw]=1
np.savez(OUT,P=V2,N=N2,U=uv,I=G2.astype('u4')); [cv2.imwrite(OUT.replace('.npz',f'_{t}.png'),a.clip(0,255).astype('u1')[:,:,::-1]) for t,a in zip('cnr',im3)]; print(len(G2),'tam giác',len(V2),'đỉnh · phủ',round(M.mean(),2),'· nhám tb',mr[:,1].mean().round(),'kim loại',mr[:,2].mean().round(1),'AO',ao.mean().round(2))
