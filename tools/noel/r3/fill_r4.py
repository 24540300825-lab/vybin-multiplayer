"""Lấp chỗ trống R4: khinh khí cầu (cảnh ngước lên trời), thuyền kênh + mảng băng (mặt sông: nước ở −1,55; mặt hồ −0,85), lều sưởi + tượng băng (hồ), vòng ngựa gỗ + cầu trang trí (quảng trường). Không đụng đồ cũ.
python3 fill_r4.py <ground.npy> <occ.npy> <sl.json: vị trí xe theo giây> <street vào> <street ra>"""
import sys,json,math,numpy as np,cv2,os
from contourpy import contour_generator
from scipy.spatial import cKDTree
GF,OF,SL,SI,SO=sys.argv[1:6]; S=4; X0,Y0=-480,-200; R_=os.path.dirname(os.path.abspath(__file__))+'/../../../assets/noel/'; rg=np.random.default_rng(26); U=rg.uniform
G=np.load(GF,mmap_mode='r'); O=np.load(OF,mmap_mode='r'); H,W=G.shape; KJ=json.load(open(R_+'kit.json'))['models']; J=json.load(open(SI)); NEW='balloon barge floe ponyride icehut icedeer baubles'.split(); add={k:[] for k in NEW}; EX={k:KJ[k]['ext'] for k in NEW}
CT=json.load(open(R_+'cam-track.json')); C=np.concatenate([np.array(g['s']).reshape(-1,8) for g in CT]); sl=json.load(open(SL)); SP=np.array(sl['o']); SQ=np.stack([np.interp(C[:,0],SP[:,0],SP[:,k]) for k in(1,2,3)],1); TC=cKDTree(C[:,1:4]); TS=cKDTree(SP[:,1:4]); rnd=lambda *a:[round(float(v),3) for v in a]
A=np.zeros((H,W),'u1'); px=lambda q:np.round((np.asarray(q)-[X0,Y0])*S*16).astype('i4')
def rect(x,y,w,L,D,g=0): c,s=math.cos(w),math.sin(w); q=np.array([[-1,-1],[1,-1],[1,1],[-1,1]])*[L/2+g,D/2+g]; return px(np.c_[q[:,0]*c-q[:,1]*s+x,q[:,0]*s+q[:,1]*c+y])
for k,L in J['add'].items():
    if k[4:] in NEW: continue
    m=KJ.get(k[4:]) if k[:4]=='kit:' else None
    for x,y,z,w,s in L: cv2.fillPoly(A,[rect(x,y,w,m['ext'][0]*s,m['ext'][1]*s,.1)],1,cv2.LINE_8,4) if m else cv2.circle(A,(int((x-X0)*S),int((y-Y0)*S)),int(.6*S),1,-1)
def free(q,ok):
    a=np.maximum(q.min(0)//16-1,0); b=q.max(0)//16+2
    if b[0]>=W or b[1]>=H: return False
    m=np.zeros((b[1]-a[1],b[0]-a[0]),'u1'); cv2.fillPoly(m,[q-a*16],1,cv2.LINE_8,4); m=m>0; sl_=(slice(a[1],b[1]),slice(a[0],b[0])); return m.any() and not A[sl_][m].any() and not (O[sl_][m]>0).any() and np.isin(G[sl_][m],ok).all()
def camok(x,y,h,r,near=5):      # không chắn máy: không ở sát máy, không đứng giữa máy và xe
    P=np.array([x,y,h*.5]); d=np.linalg.norm(C[:,1:3]-P[:2],axis=1); 
    if ((d<r+near)&(C[:,3]<h+3.5)).any(): return False
    v=SQ-C[:,1:4]; L=np.linalg.norm(v,axis=1); u=v/L[:,None]; q=P-C[:,1:4]; a=(q*u).sum(1); off=np.linalg.norm(q-u*a[:,None],axis=1); return not ((a>0)&(a<L)&(off<max(r,h*.5)+1.6)).any()
def put(k,x,y,w,s,z,ok,gap=.2,near=5):
    e=EX[k]; q=rect(x,y,w,e[0]*s,e[1]*s,gap)
    if not free(q,ok) or not camok(x,y,s+max(z,0),max(e[:2])*s/2,near): return False
    cv2.fillPoly(A,[q],1,cv2.LINE_8,4); add[k].append(rnd(x,y,z,w%(2*math.pi),s)); return True
far=lambda k,x,y,d:all((x-b[0])**2+(y-b[1])**2>d*d for b in add[k])
# 1. sông: đường giữa dòng → thuyền kênh lệch sang một bên, mảng băng thành dải trôi theo dòng, dồn vào hai bờ
g4=(np.array(G)==4).astype('u1'); wt=cv2.GaussianBlur(cv2.distanceTransform(g4,cv2.DIST_L2,5)/S,(0,0),2); mid=[]
for lv in(2.6,5.):
    for c in contour_generator(z=wt).lines(lv):
        P=(c[::6]+.5)/S+[X0,Y0]
        for i in range(4,len(P)-4,3): t=P[i+4]-P[i-4]; mid.append((*P[i],*(t/(np.linalg.norm(t)+1e-9)),lv))
rg.shuffle(mid)
for x,y,tx,ty,lv in mid:
    if TC.query([x,y,8])[0]>230 or not far('barge',x,y,62): continue
    put('barge',x,y,math.atan2(ty,tx)+(math.pi if U()<.5 else 0),U(3.5,3.9),-1.95,(4,),.7,7)
n=0; ys,xs=np.nonzero(np.array(G[::4,::4])==4); I=rg.permutation(len(xs))[:60000]
for i in I:
    x,y=X0+xs[i]+U(0,1),Y0+ys[i]+U(0,1); d=wt[min(H-1,int((y-Y0)*S)),min(W-1,int((x-X0)*S))]
    if TC.query([x,y,8])[0]>170: continue
    band=.5+.5*math.sin(x*.021+y*.034)*math.sin(y*.013+2.)      # có chỗ dày chỗ thưa
    if U()>band*(.9 if d<4 else .35): continue
    for q in range(int(rg.integers(1,4))): q_=U(.12,.30) if U()<.72 else U(.3,.48); n+=put('floe',x+U(-3,3),y+U(-3,3),U(0,6.28),q_,-1.55-.42*q_,(4,),.12,3)
    if n>1400: break
# 2. hồ băng: vành tượng băng quanh nhà bát giác, từng cụm lều sưởi gần bờ (mỗi cụm 3 cái), chừa khoảng băng trống ở giữa
gz=(-184,2429.8)
for i in range(8): t=i/8*2*math.pi+.2; put('icedeer',gz[0]+17*math.cos(t),gz[1]+17*math.sin(t),t+math.pi,2.9,-.88,(6,),.2)
sh=cv2.distanceTransform((np.array(G[9400:11200])==6).astype('u1'),cv2.DIST_L2,5)/S; cl=[]
for lv in(9.,):
    for c in contour_generator(z=sh).lines(lv):
        P=(c+.5)/S+[X0,Y0+9400/S]
        for i in range(30,len(P),60):
            x,y=P[i]
            if all((x-a)**2+(y-b)**2>34**2 for a,b in cl):
                k0=len(add['icehut']); b0=U(0,6.28)
                for q in range(3): t=b0+q*2.1; put('icehut',x+5.2*math.cos(t),y+5.2*math.sin(t),t+math.pi+U(-.4,.4),U(3.0,3.4),-.88,(6,),.4)
                if len(add['icehut'])>k0: cl.append((x,y)); put('baubles',x,y,U(0,6.28),1.5,-.88,(6,),.1)
# 3. quảng trường cây Royal: 3 vòng ngựa gỗ (hai bên trục + trước cung điện), cầu trang trí cỡ lớn thành cặp dọc trục và quanh gốc cây
tr=(-35.6,3815)
def near(k,x,y,s,w=0,R=30,cam=6):      # tìm chỗ trống gần điểm mong muốn nhất
    for r in np.arange(0,R,.7):
        for a in np.arange(0,6.28,.5):
            if put(k,x+r*math.cos(a),y+r*math.sin(a),w,s,.05,(2,),.5,cam): return True
    return False
for x,y in((-68,3790),(-3,3790),(-36,3862)): near('ponyride',x,y,7.2,cam=17)
for i in range(14): t=i/14*2*math.pi; near('baubles',tr[0]+29*math.cos(t),tr[1]+29*math.sin(t),U(1.9,2.6),t,4)
sq=(-24.8,645)
for dx in(-24,24): near('ponyride',sq[0]+dx,sq[1],6.4,cam=17)
for i in range(8): t=i/8*2*math.pi; near('baubles',sq[0]+16*math.cos(t),sq[1]+16*math.sin(t),1.9,t,4)
# 4. khinh khí cầu: chỉ ở chỗ máy nhìn thấy trên nền trời, không trùng xe trên khung hình, thưa và so le cao thấp
P=np.c_[U(-900,420,110000),U(-60,4060,110000),U(44,150,110000)]; P=P[TS.query(P)[0]>62]; P=P[TC.query(P)[0]>78]; P=P[(P[:,0]>-430)|(P[:,1]>3200)][:34000]; D=C[:,4:7]; hv=np.hypot(D[:,0],D[:,1]); R=np.c_[D[:,1]/hv,-D[:,0]/hv,0*hv]; UP=np.cross(R,D); k=np.tan(np.radians(C[:,7]/2)); v=SQ-C[:,1:4]; sd=np.linalg.norm(v,axis=1); su=v/sd[:,None]
def proj(p):
    q=p+[0,0,9]-C[:,1:4]; a=(q*D).sum(1); d=np.linalg.norm(q,axis=1); x=(q*R).sum(1)/np.maximum(a,.1)/k/1.78; y=(q*UP).sum(1)/np.maximum(a,.1)/k; return a>1,x,y,d,np.degrees(np.arccos(np.clip((q*su).sum(1)/d,-1,1)))
ft_,TX,_,_,_=proj(np.array([-35.6,3815,38.])); TV=ft_&(abs(TX)<1)&(C[:,0]>116)&(C[:,0]<158)      # cảnh có cây Royal: chừa khoảng trời quanh ngọn cây
sc=[]
for p in P:
    f,x,y,d,an=proj(p); vis=f&(abs(x)<.95)&(y<.86)&(y>.02)&(d<620); own=np.degrees(np.arctan(np.clip(5.5/sd,0,1)))+np.degrees(np.arctan(10/d))
    clash=f&(abs(x)<1.05)&(abs(y)<1.05)&((an<own+1.5)|(TV&(abs(x-TX)<.26)))&(d<620); sc.append((vis*np.clip(300/d,.4,2)).sum() if clash.sum()<=1 else -1)
sc=np.array(sc); cnt=np.zeros(len(C)); order=np.argsort(-sc)
for i in order:
    if sc[i]<5 or len(add['balloon'])>=84: break
    p=P[i]
    if not all((p[0]-b[0])**2+(p[1]-b[1])**2+4*(p[2]-b[2])**2>70**2 for b in add['balloon']): continue
    f,x,y,d,an=proj(p); vis=f&(abs(x)<1)&(abs(y)<1)&(d<620)
    if (cnt[vis]>=5).mean()>.35 if vis.any() else True: continue
    cnt+=vis; add['balloon'].append(rnd(*p,U(0,6.28),U(14,20)))
for k in NEW: J['add']['kit:'+k]=add[k]
json.dump(J,open(SO,'w'),separators=(',',':')); print({k:len(v) for k,v in add.items()})
for g in CT:
    q=np.array(g['s']).reshape(-1,8)[:,0]; m=np.isin(C[:,0],q); print(g['ids'][0],round(cnt[m].mean(),1),end=' ')
