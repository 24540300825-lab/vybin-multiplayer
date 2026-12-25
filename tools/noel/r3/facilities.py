"""Rải đồ Tripo (18 món facilities: rào / tường nối đoạn quanh lô đất, đồ vỉa hè theo nhịp, cụm bụi – đá, cây trụi, bến thuyền) vào street.json ĐANG CHẠY, không đụng đồ cũ.
python3 facilities.py <ground.npy> <occ.npy> <kit.f32> <street vào.json> <street ra.json> <y0> <y1>
Luật như street_props.py: không đè nhà / cây / đèn / đồ cũ, không lên đường / cầu, không chắn máy quay."""
import sys,json,math,numpy as np,cv2,os
from contourpy import contour_generator
from scipy.spatial import cKDTree
GF,OF,KF,SI,SO,YA,YB=sys.argv[1:8]; YA,YB=float(YA),float(YB); S=4; X0,Y0=-480,-200; R_=os.path.dirname(os.path.abspath(__file__))+'/../../../assets/noel/'; rg=np.random.default_rng(2512)
SKIP='fence phonebooth shrub baretree snowpile rock stonewall handsled bollard mailbox hydrant bikerack signpost aboard postercol brazier barrels dock'.split(); DZ=float(os.environ.get('DZ','-1.1')); J=json.load(open(SI)); KJ=json.load(open(R_+'kit.json'))['models']; j0=max(0,int((YA-60-Y0)*S)); j1=int((YB+60-Y0)*S); G=np.load(GF,mmap_mode='r')[j0:j1].copy(); O=np.load(OF,mmap_mode='r')[j0:j1].copy(); YO=Y0+j0/S; H,W=G.shape
px=lambda q:np.round((np.asarray(q)-[X0,YO])*S*16).astype('i4')
A=(O>0).astype('u1'); T=np.fromfile(KF,'f4').reshape(-1,3,3); T=T[(T[:,:,2].max(1)>.42)&(T[:,:,1].max(1)>YO)&(T[:,:,1].min(1)<YO+H/S)]
for t in px(T[:,:,:2]): cv2.fillConvexPoly(A,t,1,cv2.LINE_8,4)
def rect(x,y,w,L,D,g=0): c,s=math.cos(w),math.sin(w); q=np.array([[-1,-1],[1,-1],[1,1],[-1,1]])*[L/2+g,D/2+g]; return px(np.c_[q[:,0]*c-q[:,1]*s+x,q[:,0]*s+q[:,1]*c+y])
for k,L in J['add'].items():
    if k[4:] in SKIP: continue
    m=KJ.get(k[4:]) if k[:4]=='kit:' else None
    for x,y,z,w,s in L:
        if not YO-5<y<YO+H/S+5: continue
        if m and max(m['ext'][:2])*s>1.4: cv2.fillPoly(A,[rect(x,y,w,m['ext'][0]*s,m['ext'][1]*s,.15)],1,cv2.LINE_8,4)
        else: cv2.circle(A,tuple(int(v) for v in (np.array([x,y])-[X0,YO])*S),int((1.0 if 'Spruce' in k else .5)*S),1,-1)
C=np.concatenate([np.array(g['s']).reshape(-1,8) for g in json.load(open(R_+'cam-track.json'))]); CT=cKDTree(C[:,1:3])
def camok(x,y,h,r):
    for i in CT.query_ball_point([x,y],26):
        t,cx,cy,cz,dx,dy,dz,fv=C[i]; d=math.hypot(x-cx,y-cy)
        if (d<r+4.5 and cz<h+4.5) or (cz<h+1.2 and d<24 and (x-cx)*dx+(y-cy)*dy>0): return False
    return True
def free(q,ok):
    a=np.maximum(q.min(0)//16-1,0); b=q.max(0)//16+2
    if b[0]>=W or b[1]>=H: return False
    m=np.zeros((b[1]-a[1],b[0]-a[0]),'u1'); cv2.fillPoly(m,[q-a*16],1,cv2.LINE_8,4); sl=(slice(a[1],b[1]),slice(a[0],b[0])); m=m>0
    return m.any() and not A[sl][m].any() and np.isin(G[sl][m],ok).all()
def lines(M,lv,mn):
    for c in contour_generator(z=M).lines(lv):
        P=(c+.5)/S+[X0,YO]; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
        if d[-1]<mn: continue
        t=np.arange(0,d[-1],.25); P=np.stack([np.interp(t,d,P[:,k]) for k in(0,1)],1); yield np.stack([np.convolve(np.pad(P[:,k],12,'edge'),np.ones(25)/25,'valid') for k in(0,1)],1)
rnd=lambda *a:[round(float(v),3) for v in a]; inY=lambda y:YA<y<YB
NEW='fence phonebooth shrub baretree snowpile rock stonewall handsled bollard mailbox hydrant bikerack signpost aboard postercol brazier barrels dock'.split(); add={k:[] for k in NEW}; EX={k:KJ[k]['ext'] for k in NEW}
# khoảng cách gần nhất tới máy quay khi vật nằm trong khung (lưới 4 m): chỉ rải chỗ nhìn thấy
gh,gw=H//16,W//16; yy,xx=np.meshgrid(np.arange(gh)*4+YO+2,np.arange(gw)*4+X0+2,indexing='ij'); DN=np.full((gh,gw),1e9)
for t,x,y,z,dx,dy,dz,fv in C[::2]:
    if not YO-260<y<YO+H/S+260: continue
    vx,vy,vz=xx-x,yy-y,1.-z; a=vx*dx+vy*dy+vz*dz; h=math.hypot(dx,dy); r=(dy/h,-dx/h); u=np.cross([*r,0],[dx,dy,dz]); k=math.tan(math.radians(fv/2))*1.05; m=(a>1)&(np.abs(vx*r[0]+vy*r[1])<a*k*1.78+4)&(np.abs(vx*u[0]+vy*u[1]+vz*u[2])<a*k+4); DN=np.where(m,np.minimum(DN,np.sqrt(vx*vx+vy*vy+vz*vz)),DN)
dn=lambda x,y:DN[min(gh-1,max(0,int((y-YO)/4))),min(gw-1,max(0,int((x-X0)/4)))]
at=lambda M,x,y:M[min(H-1,max(0,int((y-YO)*S))),min(W-1,max(0,int((x-X0)*S)))]
def put(k,x,y,w,s,z,ok,far,gap=.15,cam=True):
    if not inY(y) or not X0+15<x<X0+W/S-15 or dn(x,y)>far: return False
    e=EX[k]; q=rect(x,y,w,e[0]*s,e[1]*s,gap)
    if k=='baretree': q=rect(x,y,w,.28*s,.28*s,.6)
    if not free(q,ok) or cam and not camok(x,y,s,max(e[:2])*s/2): return False
    cv2.fillPoly(A,[q],1,cv2.LINE_8,4); add[k].append(rnd(x,y,z,w%(2*math.pi),s)); return True
U=rg.uniform
# ---- 1. hàng rào gỗ / tường đá theo mép lô đất
dN=cv2.GaussianBlur(cv2.distanceTransform((G==1).astype('u1'),cv2.DIST_L2,5)/S,(0,0),3)
for lv,share in((3.1,1.),(9.5,.5)):
    for P in lines(dN,lv,24):
        if rg.random()>share: continue
        kd='stonewall' if rg.random()<.38 else 'fence'; E=EX[kd]; s=U(1.32,1.5) if kd=='fence' else U(1.0,1.18); L=(E[0]-(.27 if kd=='fence' else .12))*s; i=0; run=[]; gate=int(rg.integers(6,12)) if kd=='fence' else int(rg.integers(4,8)); g0=gate; n=len(P)
        def flush():
            if len(run)>=2:
                for x,y,w in run: cv2.fillPoly(A,[rect(x,y,w,E[0]*s,E[1]*s,.1)],1,cv2.LINE_8,4); add[kd].append(rnd(x,y,.02,(w+(math.pi if rg.random()<.5 else 0))%(2*math.pi),s))
            run.clear()
        while i<n-4:
            k=i+1
            while k<n and np.hypot(*(P[k]-P[i]))<L: k+=1
            if k>=n: break
            m=(P[i]+P[k])/2; w=math.atan2(*(P[k]-P[i])[::-1]); bend=run and abs((w-run[-1][2]+math.pi)%(2*math.pi)-math.pi)>(.75 if kd=='fence' else .4)
            if len(run)>=gate: flush(); gate=g0; i=k; continue
            if inY(m[1]) and dn(*m)<190 and not bend and free(rect(*m,w,E[0]*s*.96,E[1]*s,.12),(1,)) and camok(*m,s,L/2): run.append((*m,w)); i=k
            else: flush(); i+=3
        flush()
print('rào',len(add['fence']),'tường',len(add['stonewall']),flush=True)
# ---- 2. vỉa hè: đồ theo nhịp, mỗi món cách nhau xa đủ để không thấy lặp
oR=cv2.distanceTransform((G!=3).astype('u1'),cv2.DIST_L2,5)/S; dH=cv2.distanceTransform((O!=2).astype('u1'),cv2.DIST_L2,5)/S if (O==2).any() else np.full(G.shape,9.,'f4')
GAPS={'phonebooth':62,'postercol':70,'mailbox':44,'hydrant':30,'bikerack':40,'signpost':52,'aboard':24,'barrels':46}; SZ={'phonebooth':(2.55,2.75),'postercol':(3.3,3.7),'mailbox':(1.5,1.65),'hydrant':(.82,.92),'bikerack':(1.08,1.15),'signpost':(2.2,2.5),'aboard':(1.05,1.2),'barrels':(.85,1.0)}; FR={'phonebooth':'x','mailbox':'x','signpost':'x','aboard':'x'}
cand=[]
for P in lines(cv2.GaussianBlur(oR,(0,0),2),1.35,12):
    for i in range(6,len(P)-6,10): t=P[i+4]-P[i-4]; cand.append((*P[i],*(t/(np.linalg.norm(t)+1e-9))))
rg.shuffle(cand); order=list(GAPS)
for c0 in range(len(cand)):
    x,y,tx,ty=cand[c0]
    if not inY(y) or dn(x,y)>150: continue
    nx,ny=-ty,tx
    if at(oR,x+nx,y+ny)>at(oR,x-nx,y-ny): nx,ny=-nx,-ny
    for k in rg.permutation(order)[:4]:
        if any((x-b[0])**2+(y-b[1])**2<GAPS[k]**2 for b in add[k]) or (k=='aboard' and at(dH,x,y)>9): continue
        s=U(*SZ[k]); w=math.atan2(ny,nx) if k in FR else math.atan2(ny,nx)+math.pi/2*rg.integers(0,2)+U(-.08,.08); o=0
        if k in('bikerack','barrels'): o=.5
        if put(k,x-nx*o,y-ny*o,w,s,.05,(1,2),150,.25): break
# cọc chắn: từng hàng 4–6 cây sát lề ở gần ngã tư và quảng trường
for P in lines(cv2.GaussianBlur(oR,(0,0),2),.62,12):
    i=int(U(0,40)); n=len(P)
    while i<n-60:
        if rg.random()<.55 and dn(*P[i])<120:
            for q in range(int(rg.integers(4,7))): j=min(n-1,i+q*8); put('bollard',*P[j],U(0,6.28),.92,.05,(1,2),120,.05,False)
        i+=int(U(120,260))
print({k:len(v) for k,v in add.items()},flush=True)
# ---- 3. trong lô đất: cây trụi lá, cụm bụi / đá sát rào và tường nhà, đống tuyết ở cổng, góc sinh hoạt
def scat(k,n,far,sz,z,dmin,ok=(1,),pick=None,gap=.2):
    c=0
    for _ in range(n*30):
        if c>=n: break
        i,j=rg.integers(0,gh),rg.integers(0,gw)
        if DN[i,j]>far: continue
        x,y=X0+j*4+U(0,4),YO+i*4+U(0,4)
        if pick and not pick(x,y) or dmin and any((x-b[0])**2+(y-b[1])**2<dmin**2 for b in add[k][-1500:]): continue
        c+=put(k,x,y,U(0,6.28),U(*sz),z,ok,far,gap)
    return c
LN=(YB-YA)/1000
scat('baretree',int(520*LN),170,(4.6,7.8),-.05,8,pick=lambda x,y:at(dN,x,y)>1.6)
scat('brazier',int(26*LN),120,(1.25,1.4),.03,48,(1,2),lambda x,y:at(oR,x,y)<16,.6)
scat('handsled',int(60*LN),120,(.62,.75),.02,20,(1,))
# cụm bụi + đá: tâm cụm bám mép rào / nhà
F=(A>0).astype('u1'); dA=cv2.distanceTransform(1-F,cv2.DIST_L2,5)/S; nc=0; T0=int(2900*LN)
for _ in range(T0*25):
    if nc>=T0: break
    i,j=rg.integers(0,gh),rg.integers(0,gw)
    if DN[i,j]>150: continue
    x,y=X0+j*4+U(0,4),YO+i*4+U(0,4)
    if at(G,x,y)!=1 or not .5<at(dA,x,y)<(3.4 if rg.random()<.62 else 12): continue
    kd='rock' if rg.random()<.30 else 'shrub'; ok=0
    for q in range(int(rg.integers(2,5))):
        r_=U(.9,3.6) if q else 0; t=U(0,6.28); b='rock' if (kd=='rock')!=(rg.random()<.22) else 'shrub'; ok+=put(b,x+r_*math.cos(t),y+r_*math.sin(t),U(0,6.28),U(1.0,1.95) if b=='shrub' else U(.7,1.5),-.05,(1,),150,-.05)
    nc+=ok>0
scat('snowpile',int(260*LN),130,(.95,1.5),-.03,11,(1,),lambda x,y:1.3<at(oR,x,y)<16)
# ---- 4. bến thuyền: nhô ra sông, mặt sàn ngang bờ kè
wt=cv2.GaussianBlur(cv2.distanceTransform((G==4).astype('u1'),cv2.DIST_L2,5)/S,(0,0),2); dk=[]
for P in lines(wt,2.0,20):
    for i in range(20,len(P)-20,16): t=P[i+6]-P[i-6]; dk.append((*P[i],*(t/(np.linalg.norm(t)+1e-9))))
rg.shuffle(dk); AW=A.copy()
for x,y,tx,ty in dk:
    if any((x-b[0])**2+(y-b[1])**2<75**2 for b in add['dock']) or not inY(y) or dn(x,y)>170: continue
    s=2.15; w=math.atan2(ty,tx); q=rect(x,y,w,EX['dock'][0]*s,EX['dock'][1]*s,.6); a=np.maximum(q.min(0)//16-1,0); b=q.max(0)//16+2; m=np.zeros((b[1]-a[1],b[0]-a[0]),'u1'); cv2.fillPoly(m,[q-a*16],1,cv2.LINE_8,4); sl=(slice(a[1],b[1]),slice(a[0],b[0]))
    if A[sl].shape!=m.shape or (A[sl][m>0]).mean()>.02 or not camok(x,y,1.2,2): continue
    add['dock'].append(rnd(x,y,DZ,w,s)); cv2.fillPoly(A,[q],1,cv2.LINE_8,4)
for k in NEW: J['add']['kit:'+k]=add[k]
json.dump(J,open(SO,'w'),separators=(',',':')); print({k:len(v) for k,v in add.items()},'tổng',sum(map(len,add.values())))
if os.environ.get('MAP'):
    V=np.array([[20,20,20],[235,235,240],[170,190,200],[90,90,95],[140,90,30],[110,110,120],[230,200,150]],'u1')[np.minimum(G,6)]; V[O>0]=(150,150,120); CO={'fence':(0,0,230),'stonewall':(40,40,40),'shrub':(0,130,0),'rock':(120,60,120),'baretree':(0,90,200),'dock':(0,255,255)}
    for k in NEW:
        for x,y,z,w,s in add[k]: cv2.fillPoly(V,[rect(x,y,w,EX[k][0]*s,EX[k][1]*s,.15)],CO.get(k,(255,0,200)),cv2.LINE_8,4)
    c=int((float(os.environ.get('MY','1150'))-YO)*S); cx=int((60-X0)*S); cv2.imwrite(os.environ['MAP'],V[c-900:c+900][::-1][:,max(0,cx-900):cx+900])
