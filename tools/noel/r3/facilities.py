"""Rải đồ Tripo (hàng rào nối đoạn quanh lô đất, bốt điện thoại trên vỉa hè) vào street.json ĐANG CHẠY, không đụng đồ cũ.
python3 facilities.py <ground.npy> <occ.npy> <kit.f32> <street vào.json> <street ra.json> <y0> <y1>
Luật như street_props.py: không đè nhà / cây / đèn / đồ cũ, không lên đường / cầu, không chắn máy quay."""
import sys,json,math,numpy as np,cv2,os
from contourpy import contour_generator
from scipy.spatial import cKDTree
GF,OF,KF,SI,SO,YA,YB=sys.argv[1:8]; YA,YB=float(YA),float(YB); S=4; X0,Y0=-480,-200; R_=os.path.dirname(os.path.abspath(__file__))+'/../../../assets/noel/'; rg=np.random.default_rng(2512)
J=json.load(open(SI)); KJ=json.load(open(R_+'kit.json'))['models']; j0=max(0,int((YA-60-Y0)*S)); j1=int((YB+60-Y0)*S); G=np.load(GF,mmap_mode='r')[j0:j1].copy(); O=np.load(OF,mmap_mode='r')[j0:j1].copy(); YO=Y0+j0/S; H,W=G.shape
px=lambda q:np.round((np.asarray(q)-[X0,YO])*S*16).astype('i4')
A=(O>0).astype('u1'); T=np.fromfile(KF,'f4').reshape(-1,3,3); T=T[(T[:,:,2].max(1)>.42)&(T[:,:,1].max(1)>YO)&(T[:,:,1].min(1)<YO+H/S)]
for t in px(T[:,:,:2]): cv2.fillConvexPoly(A,t,1,cv2.LINE_8,4)
def rect(x,y,w,L,D,g=0): c,s=math.cos(w),math.sin(w); q=np.array([[-1,-1],[1,-1],[1,1],[-1,1]])*[L/2+g,D/2+g]; return px(np.c_[q[:,0]*c-q[:,1]*s+x,q[:,0]*s+q[:,1]*c+y])
for k,L in J['add'].items():
    if k in('kit:fence','kit:phonebooth'): continue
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
# ---- 1. hàng rào: đi theo mép lô đất, lùi vào sau vỉa hè; mỗi đoạn nối cột chồng cột; đứt ở chỗ có nhà / cây, chừa cổng
E=KJ['fence']['ext']; PIT=E[0]-.27; dN=cv2.GaussianBlur(cv2.distanceTransform((G==1).astype('u1'),cv2.DIST_L2,5)/S,(0,0),3); fence=[]
for lv,share in((3.1,1.),(9.5,.55)):
    for P in lines(dN,lv,24):
        if rg.random()>share: continue
        s=rg.uniform(1.12,1.28); L=PIT*s; i=0; run=[]; gate=int(rg.integers(6,12)); n=len(P)
        def flush():
            if len(run)>=3:
                for x,y,w in run: cv2.fillPoly(A,[rect(x,y,w,E[0]*s,E[1]*s,.1)],1,cv2.LINE_8,4); fence.append(rnd(x,y,.02,(w+(math.pi if rg.random()<.5 else 0))%(2*math.pi),s))
            run.clear()
        while i<n-4:
            k=i+1
            while k<n and np.hypot(*(P[k]-P[i]))<L: k+=1
            if k>=n: break
            m=(P[i]+P[k])/2; w=math.atan2(*(P[k]-P[i])[::-1]); bend=run and abs((w-run[-1][2]+math.pi)%(2*math.pi)-math.pi)>.75
            if len(run)>=gate: flush(); gate=int(rg.integers(6,12)); i=k; continue
            if inY(m[1]) and not bend and free(rect(*m,w,E[0]*s*.96,E[1]*s,.12),(1,)) and camok(*m,s,L/2): run.append((*m,w)); i=k
            else: flush(); i+=3
        flush()
# ---- 2. bốt điện thoại: mép vỉa hè, cửa quay ra đường, cách nhau xa
E=KJ['phonebooth']['ext']; oR=cv2.distanceTransform((G!=3).astype('u1'),cv2.DIST_L2,5)/S; booth=[]; cand=[]
for P in lines(cv2.GaussianBlur(oR,(0,0),2),1.5,12):
    for i in range(6,len(P)-6,8): t=P[i+4]-P[i-4]; cand.append((*P[i],*(t/np.linalg.norm(t))))
rg.shuffle(cand)
for x,y,tx,ty in cand:
    if not inY(y) or any((x-b[0])**2+(y-b[1])**2<58**2 for b in booth): continue
    nx,ny=-ty,tx; q=oR[int((y+ny-YO)*S)%H,int((x+nx-X0)*S)%W]; q2=oR[int((y-ny-YO)*S)%H,int((x-nx-X0)*S)%W]
    if q>q2: nx,ny=-nx,-ny          # n: hướng ra đường
    s=rg.uniform(2.55,2.75); w=math.atan2(ny,nx)
    if free(rect(x,y,w,E[0]*s,E[1]*s,.3),(1,2)) and camok(x,y,s,.7): booth.append(rnd(x,y,.05,w%(2*math.pi),s)); cv2.fillPoly(A,[rect(x,y,w,E[0]*s,E[1]*s,.3)],1,cv2.LINE_8,4)
J['add']['kit:fence']=fence; J['add']['kit:phonebooth']=booth; json.dump(J,open(SO,'w'),separators=(',',':')); print('hàng rào',len(fence),'đoạn ·',round(len(fence)*PIT*1.2),'m · bốt',len(booth))
if os.environ.get('MAP'):
    V=np.array([[20,20,20],[235,235,240],[170,190,200],[90,90,95],[140,90,30],[110,110,120],[230,200,150]],'u1')[np.minimum(G,6)]; V[A>0]=(150,150,120)
    for L,e,c in((fence,KJ['fence']['ext'],(0,0,230)),(booth,E,(0,160,0))):
        for x,y,z,w,s in L: cv2.fillPoly(V,[rect(x,y,w,e[0]*s,e[1]*s,.15)],c,cv2.LINE_8,4)
    cx=int((60-X0)*S); cv2.imwrite(os.environ['MAP'],V[::-1][:,max(0,cx-640):cx+640])
