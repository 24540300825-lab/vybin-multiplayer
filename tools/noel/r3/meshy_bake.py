"""(GLB Tripo: chạy tools/noel/r3/tripo_dec.mjs trước — bộ đọc ở đây cần dữ liệu không nén, không xen kẽ.)
Dept 02D: GLB thô Meshy (1–8 triệu tam giác) → 2 mức lưới thật (gần / trung) với UV mới, nướng màu + pháp tuyến + che khuất từ lưới gốc, và 1 tấm xa chụp 16 hướng × 2 độ cao.
python3 meshy_bake.py <in.glb> <out dir> <tên> <tri0,tri1> <tex0,tex1> <px tấm xa> [emissive 0/1]"""
import sys,json,struct,ctypes,time,numpy as np,cv2,xatlas,fast_simplification as fs,trimesh
from scipy.spatial import cKDTree
SRC,OUT,NAME=sys.argv[1:4]; TRI=[int(v) for v in sys.argv[4].split(',')]; TEX=[int(v) for v in sys.argv[5].split(',')]; IPX=int(sys.argv[6]); EM=int(sys.argv[7]) if len(sys.argv)>7 else 1; t0=time.time()
import os; from neutral import flat; AOK,KEEP=(.08,.45) if NAME in('fence','phonebooth') or os.environ.get('TRIPO') else (.58,1); KEEP=float(os.environ.get('KEEP',KEEP))   # đồ mới: màu trung tính, gần như không nướng bóng
b=open(SRC,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); o=20+n+8
def acc(i): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; return np.frombuffer(b,{5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],a['count']*c,o+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
im=[cv2.imdecode(np.frombuffer(b,'u1',j['bufferViews'][i['bufferView']]['byteLength'],o+j['bufferViews'][i['bufferView']].get('byteOffset',0)),1)[:,:,::-1] for i in j['images']]; m=j['materials'][0]; base=im[j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']] if len(im)>1 else im[0]
p=j['meshes'][0]['primitives'][0]; A=p['attributes']; ax=lambda v:np.stack([v[:,0],-v[:,2],v[:,1]],1)
P=ax(acc(A['POSITION'])).astype('f4'); N=ax(acc(A['NORMAL'])).astype('f4'); UV=acc(A['TEXCOORD_0']); I=acc(p['indices']).reshape(-1,3).astype('i8'); lo,hi=P.min(0),P.max(0); s=1/(hi[2]-lo[2]); c=(lo+hi)/2; P=(P-[c[0],c[1],lo[2]])*s; P=P.astype('f4')
hs,ws=base.shape[:2]; uu=np.clip(UV[:,0]*ws,0,ws-1).astype('f4'); vv=np.clip(UV[:,1]*hs,0,hs-1).astype('f4'); mr=im[j['textures'][m['pbrMetallicRoughness']['metallicRoughnessTexture']['index']]['source']]; mr=cv2.resize(mr,(ws,hs)) if mr.shape[:2]!=(hs,ws) else mr; base=np.dstack([base,mr[:,:,1]]); C=np.concatenate([cv2.remap(base,uu[k:k+30000][None],vv[k:k+30000][None],cv2.INTER_LINEAR)[0] for k in range(0,len(uu),30000)])
q=np.round(P*2e5).astype('i8'); key=(q[:,0]+400000)*(1<<42)+(q[:,1]+400000)*(1<<21)+q[:,2]; _,first,inv=np.unique(key,return_index=True,return_inverse=True); W=P[first]; F=inv.reshape(-1)[I]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; print(NAME,'gốc',len(F),'tam giác',round(time.time()-t0,1),'s',flush=True)
MV,MF=fs.simplify(W,F.astype('i4'),target_count=min(len(F)-1,320000),agg=4) if len(F)>330000 else (W,F)
if len(P)>2600000: k=np.random.default_rng(0).permutation(len(P))[:2600000]; HP,HN,HC=P[k],N[k],C[k]
else: HP,HN,HC=P,N,C
T=cKDTree(HP); lib=ctypes.CDLL('/tmp/raster.so'); f=lambda a,t:np.ascontiguousarray(a).ctypes.data_as(ctypes.POINTER(t))
R=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(np.r_[MV,[[-9,-9,-.002],[9,-9,-.002],[9,9,-.002],[-9,9,-.002]]],np.r_[MF,[[len(MV),len(MV)+1,len(MV)+2],[len(MV),len(MV)+2,len(MV)+3]]],process=False)) if hasattr(trimesh.ray,'ray_pyembree') else None
def ao(X,Nn,k=28,dist=.16):
    g=np.random.default_rng(3); a=np.ones(len(X),'f4'); 
    if R is None: return a
    h=np.zeros(len(X),'f4'); 
    for i in range(k):
        d=g.normal(size=(len(X),3)); d/=np.linalg.norm(d,axis=1,keepdims=True); d=d+Nn*1.02; d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9
        tri,_,loc=R.intersects_id(X+Nn*.003,d,multiple_hits=False,return_locations=True); 
        idx=_; l=np.linalg.norm(loc-X[idx],axis=1); h[idx]+=np.clip(1-l/dist,0,1)
    return 1-h/k
# ---- cửa sổ cho mặt tường trống (Meshy chỉ làm kỹ mặt tiền): dò mảng tường phẳng bằng tia, đặt cửa sổ thẳng hàng tầng với cửa sổ có sẵn; vẽ vào texture nên mọi mức và tấm xa đều có
WINS=[]; WALLW=len(sys.argv)>8 and sys.argv[8]=='win'
def emis(c4): h=cv2.cvtColor(c4[None,:,:3].clip(0,255).astype('u1'),cv2.COLOR_RGB2HSV)[0].astype('f4'); return np.clip((h[:,1]-95)/50,0,1)*np.clip((h[:,2]-165)/45,0,1)*np.clip((h[:,0]-13)/3,0,1)*np.clip((33-h[:,0])/3,0,1)*np.clip((132-c4[:,3])/18,0,1)
if WALLW and R is not None:
    ex=(hi-lo)*s; g_=.008; DIR=[(1,0),(-1,0),(0,1),(0,-1)]; faces=[]; rows=[]
    for dx,dy in DIR:
        dv=np.array([dx,dy,0.]); uv_=np.array([-dy,dx,0.]); hu=(ex[1] if dx else ex[0])/2; us=np.arange(-hu,hu,g_); zs=np.arange(.02,.98,g_); U_,Z_=np.meshgrid(us,zs); O_=dv*3+uv_*U_.reshape(-1,1)+np.array([0,0,1.])*Z_.reshape(-1,1); _h,ri_,lc=R.intersects_id(O_,np.tile(-dv,(len(O_),1)),multiple_hits=False,return_locations=True); dep=np.full(U_.size,-9.); dep[ri_]=lc@dv; _,q_=T.query(np.where(dep[:,None]>-8,O_*[1-abs(dx),1-abs(dy),1]+dv*dep[:,None],0)); em_=emis(HC[q_].astype('f4')); nd=(HN[q_]@dv); lum=HC[q_][:,:3].astype('f4'); sh=U_.shape; ok=(dep>-8)&(nd>.93)&(em_<.2)&(lum.min(1)<205); faces.append((dv,uv_,us,zs,dep.reshape(sh),ok.reshape(sh),em_.reshape(sh),lum.reshape(sh+(3,)))); e2=(em_>.6).reshape(sh)
        n_,lb,stt,cen=cv2.connectedComponentsWithStats(cv2.morphologyEx(e2.astype('u1'),cv2.MORPH_CLOSE,np.ones((5,5),'u1')),8)
        for k_ in range(1,n_):
            w_,h_,ar=stt[k_][2]*g_,stt[k_][3]*g_,stt[k_][4]*g_*g_
            if ar>.0009 and .03<h_<.2 and .02<w_<.2: rows.append((zs[0]+cen[k_][1]*g_,h_,w_))
    if rows:
        rows=np.array(rows); hw=float(np.clip(np.median(rows[:,1]),.045,.11)); ww=float(np.clip(min(np.median(rows[:,2]),hw*.8),.03,.09)); zz=np.sort(rows[:,0]); lv=[]
        for z_ in zz:
            if not lv or z_-lv[-1][-1]>hw*.75: lv.append([z_])
            else: lv[-1].append(z_)
        lv=[float(np.median(l)) for l in lv]; rg=np.random.default_rng(5)
        for dv,uv_,us,zs,dep,ok,em_,lum in faces[:3]:      # mặt tiền (−Y) giữ nguyên thiết kế của Meshy
            for z_ in lv:
                pos=[]; 
                for uc in np.arange(us[0]+ww*.9,us[-1]-ww*.9,g_):
                    a0,a1=np.searchsorted(us,[uc-ww*.80,uc+ww*.80]); b0,b1=np.searchsorted(zs,[z_-hw*.72,z_+hw*.72]); D_=dep[b0:b1,a0:a1]; K_=ok[b0:b1,a0:a1]
                    if D_.size==0 or K_.mean()<.965: continue
                    if np.ptp(np.percentile(D_,[4,96]))>.010: continue
                    c_=lum[b0:b1,a0:a1].reshape(-1,3); 
                    if c_.std(0).mean()>26: continue
                    pos.append((uc,float(np.median(D_))))
                last=-9; run=[p_ for p_ in pos]; 
                if not run: continue
                # chia đều trong từng đoạn trống
                seg=[[run[0]]]; [seg[-1].append(p_) if p_[0]-seg[-1][-1][0]<g_*1.6 and abs(p_[1]-seg[-1][-1][1])<.012 else seg.append([p_]) for p_ in run[1:]]
                for sg in seg:
                    L_=sg[-1][0]-sg[0][0]; m_=int(L_/(ww*2.75))+1; cs=np.linspace(sg[0][0],sg[-1][0],m_+2)[1:-1] if m_<3 else np.linspace(sg[0][0]+ww*.25,sg[-1][0]-ww*.25,m_)
                    for uc in cs: k_=int(np.argmin([abs(p_[0]-uc) for p_ in sg])); WINS.append((dv,uv_,float(uc),float(z_),sg[k_][1],ww/2,hw/2,rg.random()))
    print('  thêm',len(WINS),'cửa sổ',flush=True)
def paint(X,Nn,col,em,nn):
    for dv,uv_,uc,z_,dp,w2,h2,rr in WINS:
        a=np.nonzero((np.abs(X@uv_-uc)<w2*1.55)&(np.abs(X[:,2]-z_)<h2*1.75)&(np.abs(X@dv-dp)<.014)&(Nn@dv>.75))[0]
        if not len(a): continue
        u=(X[a]@uv_-uc)/w2; v_=(X[a][:,2]-z_)/h2; pane=(np.abs(u)<.80)&(np.abs(v_)<.86); mul=pane&((np.abs(u)<.085)|(np.abs(v_-.22)<.06)); fr=(~pane)&(np.abs(u)<1.0)&(np.abs(v_)<1.02); sill=(np.abs(u)<1.28)&(v_<-1.02)&(v_>-1.24); snow=(np.abs(u)<1.24)&(v_<-.84+.08*np.cos(u*2.2))&(v_>-1.05); lin=(np.abs(u)<1.22)&(v_>1.02)&(v_<1.24); shd=(np.abs(u)<1.3)&(v_<-1.24)&(v_>-1.40)
        c=col[a].copy(); e=em[a].copy(); n_=nn[a].copy(); up=np.array([0,0,1.]); c[shd]*=.62; c[lin]=(206,196,178); c[fr]=(74,50,40); c[pane]=np.array([255,176,66])*(.86+.14*rr); e[pane]=1; c[pane&(v_>.62)]=np.array([190,112,44]); e[pane&(v_>.62)]=.55; c[mul]=(66,44,36); e[mul]=0; c[sill]=(196,186,170); c[snow]=(240,245,252); e[snow|sill|lin|fr|shd]=0
        n_[fr&(u<-.8)]=dv*.8-uv_*.6; n_[fr&(u>.8)]=dv*.8+uv_*.6; n_[snow]=dv*.55+up*.83; n_[lin&(v_>1.12)]=dv*.6+up*.8; n_[sill&(v_<-1.14)]=dv*.7-up*.7; n_/=np.linalg.norm(n_,axis=1,keepdims=True)+1e-9; col[a]=c; em[a]=e; nn[a]=n_
# ---- đèn của đồ đường phố (Meshy gỡ ánh sáng khỏi texture nên phải thắp lại theo vị trí)
DOTS=None
def glow(X,Nn,col,em):
    global DOTS
    x,y,z=X.T; r=np.hypot(x,y); mn,mx=col.min(1),col.max(1); on=np.zeros(len(X),bool)
    if NAME=='tram': on=((np.abs(y)<.02)&(z>.41)&(z<.735)&(np.abs(x)<.69))|((np.abs(x)>.74)&((y/.062)**2+((z-.262)/.062)**2<1)&(mn>110))
    elif NAME=='kiosk': on=(r<.225)&(z>.22)&(z<.60)
    elif NAME=='shelter': on=(np.abs(x)<.06)&(z>.58)&(z<.715)&(mn>105)
    elif NAME=='cafe': on=(z>.55)&(z<.695)&(r>.30)&(mn>115)&(np.cos(28*np.arctan2(y,x))>.1)
    elif NAME=='clock': on=(z>.70)&(z<.91)&(np.abs(Nn[:,2])<.45)&(mn>125)
    elif NAME=='crates': on=(z>.87)&(z<.96)&(mn>75)&(col[:,0]>120)
    elif NAME=='phonebooth': on=(z>.52)&(z<.80)&(np.abs(Nn[:,2])<.35)&(col[:,0]>120)&(col[:,0]-col[:,2]>38)&(r<.215)
    elif NAME=='brazier': on=(z>.42)&(col[:,0]>150)&(col[:,0]-col[:,2]>90)&(r<.35)
    elif NAME=='dock': on=(col[:,0]>170)&(col[:,1]>110)&(col[:,0]-col[:,2]>85)&(z>.45)
    elif NAME=='tubtree':
        if DOTS is None: g=np.random.default_rng(7); c=HP[(HP[:,2]>.26)&(HP[:,2]<.90)&((HN[:,:2]*HP[:,:2]).sum(1)>.4*np.hypot(HP[:,0],HP[:,1]))]; q=c[g.choice(len(c),4000,False)]; k=[]; [k.append(v) for v in q if len(k)<95 and all(np.linalg.norm(v-w)>.062 for w in k)]; DOTS=cKDTree(np.array(k))
        on=(DOTS.query(X)[0]<.0125)|((z>.925)&(col[:,0]>110)&(col[:,0]-col[:,2]>45))
    if on.any(): em[on]=1; col[on]=np.array([255,176,66])
info={'name':NAME,'ext':[round(float(v),4) for v in (hi-lo)*s],'lods':[]}
for li,(tc,tx) in enumerate(zip(TRI,TEX)):
    V,G=MV,MF
    for ag in(3,5,7,8,9):
        if len(G)>tc*1.03: V,G=fs.simplify(V,G.astype('i4'),target_count=tc,agg=ag)
    if NAME=='tram':      # khoang tàu sáng đèn: tấm sáng mỏng giữa khoang (thêm sau khi giảm lưới), nhìn qua cửa sổ thấy ánh ấm + bóng ghế
        for sd in(-1,1): Q_=np.array([[-.66,sd*.012,.42],[.66,sd*.012,.42],[.66,sd*.012,.725],[-.66,sd*.012,.725]],V.dtype); fo=np.array([[0,1,2],[0,2,3]] if sd<0 else [[0,2,1],[0,3,2]],G.dtype); G=np.r_[G,fo+len(V)]; V=np.r_[V,Q_]
    tm=trimesh.Trimesh(V,G,process=False); vm,G2,uv=xatlas.parametrize(V.astype('f4'),G.astype('u4'),np.asarray(tm.vertex_normals,'f4')) if 0 else (None,)*3
    at=xatlas.Atlas(); at.add_mesh(V.astype('f4'),G.astype('u4')); co=xatlas.ChartOptions(); co.max_iterations=2; co.normal_deviation_weight=1.2; co.max_cost=3.; po=xatlas.PackOptions(); po.resolution=tx; po.padding=3 if tx>=1024 else 2; po.bilinear=True; po.bruteForce=False
    at.generate(co,po); vm,G2,uv=at[0]; V2=V[vm].astype('f4'); e=np.cross(V[G[:,1]]-V[G[:,0]],V[G[:,2]]-V[G[:,0]]); vn=np.zeros_like(V); [np.add.at(vn,G[:,k],e) for k in range(3)]; vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
    if at.atlas_count>1: print('  !! tràn',at.atlas_count)
    _,vi=T.query(V+vn*.002,k=6); hn=HN[vi]; w=np.clip((hn*vn[:,None]).sum(-1,keepdims=True),0,1); vs=(hn*w).sum(1)+vn*.35; vs/=np.linalg.norm(vs,axis=1,keepdims=True)+1e-9; N2=vs[vm].astype('f4'); uv=uv.astype('f4')
    oP=np.zeros((tx*tx,3),'f4'); oN=np.zeros((tx*tx,3),'f4'); M=np.zeros(tx*tx,'u1'); g=G2.astype('u4'); lib.raster(len(g),f(g,ctypes.c_uint),f(V2,ctypes.c_float),f(N2,ctypes.c_float),f(uv,ctypes.c_float),tx,f(oP,ctypes.c_float),f(oN,ctypes.c_float),f(M,ctypes.c_ubyte))
    k=np.nonzero(M)[0]; X,Nn=oP[k],oN[k]; Nn=Nn/(np.linalg.norm(Nn,axis=1,keepdims=True)+1e-9); off=(.007,.016)[li]; XQ=X.copy(); 
    if R is not None:      # bắn tia từ ngoài vào theo pháp tuyến: lấy đúng mặt nhìn thấy (ô kính, song cửa), không lấy nhầm khung
        hx_,ri_,lc=R.intersects_id((X+Nn*off).astype('f8'),(-Nn).astype('f8'),multiple_hits=False,return_locations=True); dd=np.linalg.norm(lc-X[ri_],axis=1); okk=dd<off*1.6; XQ[ri_[okk]]=lc[okk]
    d,ii=T.query(XQ,k=8,workers=1); sc=d/.0025-(HN[ii]*Nn[:,None]).sum(-1)*(1.0 if li==0 else .5); bi=ii[np.arange(len(ii)),sc.argmin(1)]
    # màu: trung bình 3 mẫu gần nhất cùng mặt để không vỡ hạt
    r=np.argsort(sc,1)[:,:3]; col=HC[np.take_along_axis(ii,r,1)].astype('f4').mean(1); rough=col[:,3]; col=col[:,:3]; nn=HN[bi]; bad=(nn*Nn).sum(1)<(.1 if li==0 else -.2); nn=np.where(bad[:,None],Nn,nn)
    st=2 if tx>=1024 else 1; sel=((k//tx)%st==0)&((k%tx)%st==0); ka=k[sel]; ima=np.ones(tx*tx,'f4')*-1; ima[ka]=ao(HP[bi[sel]].astype('f8'),HN[bi[sel]].astype('f8')); ima=ima.reshape(tx,tx)[::st,::st]; ok=(ima>=0).astype('f4'); w=cv2.GaussianBlur(ok,(0,0),1.2); ima=np.where(w>1e-3,cv2.GaussianBlur(np.maximum(ima,0),(0,0),1.2)/np.maximum(w,1e-3),1); ima=cv2.resize(ima.astype('f4'),(tx,tx),interpolation=cv2.INTER_LINEAR).ravel()[k]
    hsv=cv2.cvtColor(col.clip(0,255).astype('u1')[None],cv2.COLOR_RGB2HSV)[0].astype('f4'); em=np.clip((hsv[:,1]-95)/50,0,1)*np.clip((hsv[:,2]-165)/45,0,1)*np.clip((hsv[:,0]-13)/3,0,1)*np.clip((33-hsv[:,0])/3,0,1)*np.clip((132-rough)/18,0,1)*EM; ex_=np.clip((col[:,0]-col[:,2])-66,0,None)*(1-em); gy=col.mean(1); kx=np.clip(1-ex_/np.maximum(col[:,0]-col[:,2],1),0,1) if EM else np.ones(len(col)); col=gy[:,None]+(col-gy[:,None])*kx[:,None]
    if KEEP<1:
        col=flat(col,KEEP); g_={'shrub':1.9,'rock':1.45,'bollard':1.5}.get(NAME,1)
        if g_>1: dk=np.clip(1-(col.min(1,keepdims=True)-90)/60,0,1); col=np.clip(col*(1+(g_-1)*dk),0,255)
    paint(X,Nn,col,em,nn)
    glow(X,Nn,col,em)
    A4=np.zeros((tx*tx,4),'u1'); NM=np.full((tx*tx,3),128,'u1'); A4[k,:3]=(col*(1-AOK+AOK*ima[:,None]**1.1)*(1-em[:,None])+col*em[:,None]).clip(0,255); A4[k,3]=em*255; NM[k]=((nn*.5+.5)*255).round(); A4=A4.reshape(tx,tx,4); NM=NM.reshape(tx,tx,3); mk=M.reshape(tx,tx).copy()
    for _ in range(5):      # loang mép
        kn=np.ones((3,3),'f4'); w=cv2.filter2D(mk.astype('f4'),-1,kn,borderType=cv2.BORDER_CONSTANT); new=(mk==0)&(w>0)
        for ar in(A4,NM): sm=cv2.filter2D(ar.astype('f4')*mk[...,None],-1,kn,borderType=cv2.BORDER_CONSTANT); ar[new]=(sm[new]/w[new][:,None]).astype('u1')
        mk[new]=1
    if li==0:
        # tấm xa: 16 hướng × 2 độ cao (6°, 30°), lấy mẫu 4× rồi thu nhỏ có alpha nhân sẵn
        AZ,EL=16,(6.,30.); ex=info['ext']; hx=float(np.hypot(ex[0],ex[1])/2*1.02); cc=np.array([0,0,.5],'f4'); SS=4; WW=max(8,int(np.ceil(IPX*2*hx/1.0/8)*8)); hy=.5*1.24; HH=int(IPX*1.24/8+.5)*8; IC=np.zeros((HH*2,WW*AZ,4),'f4'); IN=np.zeros((HH*2,WW*AZ,3),'f4'); im8,nm8=A4.reshape(tx,tx,4),NM.reshape(tx,tx,3); B8=np.ascontiguousarray(im8); D8=np.ascontiguousarray(nm8)
        for ei,el in enumerate(EL):
            for ai in range(AZ):
                th=2*np.pi*ai/AZ; er=np.radians(el); tc=np.array([np.cos(th)*np.cos(er),np.sin(th)*np.cos(er),np.sin(er)]); ri=np.array([-np.sin(th),np.cos(th),0]); up=np.cross(tc,ri); R_=np.stack([ri,up,tc]).astype('f4'); oc=np.zeros((HH*SS,WW*SS,4),'u1'); on=np.zeros((HH*SS,WW*SS,3),'u1'); zb=np.zeros(HH*SS*WW*SS,'f4'); lib.impostor(len(g),f(g,ctypes.c_uint),f(V2,ctypes.c_float),f(N2,ctypes.c_float),f(uv,ctypes.c_float),f(B8,ctypes.c_ubyte),f(D8,ctypes.c_ubyte),tx,f(R_,ctypes.c_float),f(cc,ctypes.c_float),ctypes.c_float(hx),ctypes.c_float(hy),WW*SS,HH*SS,f(oc,ctypes.c_ubyte),f(on,ctypes.c_ubyte),f(zb,ctypes.c_float))
                al=(zb.reshape(HH*SS,WW*SS)>-1e8).astype('f4'); e_=oc[:,:,3:]/255.; rgb=oc[:,:,:3]*(1-e_)+np.array([255,176,66],'f4')*e_; ds=lambda a:cv2.resize(a.astype('f4'),(WW,HH),interpolation=cv2.INTER_AREA); IC[ei*HH:(ei+1)*HH,ai*WW:(ai+1)*WW]=np.dstack([ds(rgb*al[...,None]),ds(al)*255]); a_=ds(al)[...,None]; nn_=ds((on.astype('f4')-128)*al[...,None])/np.maximum(a_,1e-3); IN[ei*HH:(ei+1)*HH,ai*WW:(ai+1)*WW]=np.where(a_>.02,nn_+128,128)
        un=IC.copy(); un[...,:3]/=np.maximum(IC[...,3:]/255,1e-3); cv2.imwrite(f'{OUT}/{NAME}_imp_c.png',un.clip(0,255).astype('u1')[:,:,[2,1,0,3]]); cv2.imwrite(f'{OUT}/{NAME}_imp_n.png',IN.clip(0,255).astype('u1')[:,:,::-1]); info['imp']={'az':AZ,'el':EL,'hx':round(hx,4),'hy':hy,'w':WW,'h':HH}
    np.savez(f'{OUT}/{NAME}_{li}.npz',P=V2,N=N2,U=uv,I=g); cv2.imwrite(f'{OUT}/{NAME}_{li}_c.png',A4[:,:,[2,1,0,3]]); cv2.imwrite(f'{OUT}/{NAME}_{li}_n.png',NM[:,:,::-1]); info['lods'].append({'t':len(g),'v':len(V2),'tex':tx,'fill':round(float(M.mean()),2),'em':round(float(em.mean()),3)}); print('  LOD',li,info['lods'][-1],round(time.time()-t0,1),'s',flush=True)
json.dump(info,open(f'{OUT}/{NAME}.json','w'))
