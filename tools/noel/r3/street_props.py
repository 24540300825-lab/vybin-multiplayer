"""R3-18: đồ lặp lại trên mặt đường (xe đậu, tàu điện + ray, trạm chờ, sạp báo, đồng hồ, bộ bàn cà phê, thông chậu, lính gỗ, thùng hàng) cho vùng máy quay thấy.
python3 street_props.py <ground.npy> <occ.npy> <kit.f32> <street gốc.json> <light gốc.webp> <out dir>
Luật: chỉ đứng trên nền đúng loại, không đè nhà / đèn / ghế / hàng rào / cây, không chặn máy quay, không lên cầu, chừa ngã tư."""
import sys,json,math,numpy as np,cv2,os
from contourpy import contour_generator
from scipy.spatial import cKDTree
GF,OF,KF,SJ,LW,OUT=sys.argv[1:7]; os.makedirs(OUT,exist_ok=True); G=np.load(GF); O=np.load(OF); S=4; X0,Y0,WX,WY=-480,-200,960,4400; J=json.load(open(SJ)); rg=np.random.default_rng(2412); R_=os.path.dirname(os.path.abspath(__file__))+'/../../../assets/noel/'
A=(O>0).astype('u1'); T=np.fromfile(KF,'f4').reshape(-1,3,3); T=T[T[:,:,2].max(1)>.42]
for t in np.round((T[:,:,:2]-[X0,Y0])*S*16).astype('i4'): cv2.fillConvexPoly(A,t,1,cv2.LINE_8,4)
RD={'kit:woodpile':1.2,'kit:snowman':.9,'kit:hedge':1.3,'Gas lantern':.45,'kit:boat':0}
for k,L in J['add'].items():
    if r:=RD.get(k,1.1): [cv2.circle(A,(int((x-X0)*S),int((y-Y0)*S)),int(r*S),1,-1) for x,y,*_ in L]
import re; D=re.search(r'DRESS = (\{.*?\});\n',open(R_+'../../src/features/noel/dress.js').read(),re.S); D=json.loads(D.group(1))
for k,L in D.items():
    for x,y,z,w,*s in L:
        for e in((-7.45*s[0],7.45*s[0]) if 'avenue swag' in k else (0,)): cv2.circle(A,(int((x+math.cos(w)*e-X0)*S),int((y+math.sin(w)*e-Y0)*S)),3,1,-1)
# ---- máy quay: khoảng cách gần nhất trong khung + vùng cấm chắn hình
C=np.concatenate([np.array(g['s']).reshape(-1,8)[::2] for g in json.load(open(R_+'cam-track.json'))]); CT=cKDTree(C[:,1:3]); H,W=WY//4,WX//4; yy,xx=np.meshgrid(np.arange(H)*4+Y0+2,np.arange(W)*4+X0+2,indexing='ij'); DN=np.full((H,W),1e9)
for t,x,y,z,dx,dy,dz,fv in C:
    vx,vy,vz=xx-x,yy-y,1.5-z; a=vx*dx+vy*dy+vz*dz; h=math.hypot(dx,dy); r=(dy/h,-dx/h); u=np.cross([*r,0],[dx,dy,dz]); k=math.tan(math.radians(fv/2))*1.05; m=(a>1)&(np.abs(vx*r[0]+vy*r[1])<a*k*1.78+3)&(np.abs(vx*u[0]+vy*u[1]+vz*u[2])<a*k+3); DN=np.where(m,np.minimum(DN,np.sqrt(vx*vx+vy*vy+vz*vz)),DN)
dn=lambda x,y:DN[min(H-1,max(0,int((y-Y0)/4))),min(W-1,max(0,int((x-X0)/4)))]
def camok(x,y,h,r):
    for i in CT.query_ball_point([x,y],26):      # không để vật che khung khi máy ở thấp, không để máy / xe bay xuyên qua
        t,cx,cy,cz,dx,dy,dz,fv=C[i]; d=math.hypot(x-cx,y-cy)
        if d<r+4.5 and cz<h+4.5: return False
        if cz<h+1.2 and d<24 and (x-cx)*dx+(y-cy)*dy>0: return False
    return True
at=lambda M,x,y:M[min(M.shape[0]-1,max(0,int((y-Y0)*S))),min(M.shape[1]-1,max(0,int((x-X0)*S)))]
dW=cv2.distanceTransform((G!=4).astype('u1'),cv2.DIST_L2,5)/S; dR=cv2.distanceTransform((G==3).astype('u1'),cv2.DIST_L2,5)/S; dS=cv2.distanceTransform((O!=3).astype('u1'),cv2.DIST_L2,5)/S; PAINT=A.copy()
def rect(x,y,w,L,D,g=0): c,s=math.cos(w),math.sin(w); q=np.array([[-1,-1],[1,-1],[1,1],[-1,1]])*[L/2+g,D/2+g]; return np.round((np.c_[q[:,0]*c-q[:,1]*s+x-X0,q[:,0]*s+q[:,1]*c+y-Y0])*S*16).astype('i4')
def cells(q): a=q.min(0)//16-1; b=q.max(0)//16+2; m=np.zeros((b[1]-a[1],b[0]-a[0]),'u1'); cv2.fillPoly(m,[q-a*16],1,cv2.LINE_8,4); return (slice(a[1],b[1]),slice(a[0],b[0])),m>0
E={k:json.load(open(R_+'kit.json'))['models'][k]['ext'] for k in('car','van','tram','kiosk','shelter','cafe','tubtree','nutcracker','clock','crates')}; add={k:[] for k in E}
def put(k,x,y,w,s,z,okG,gap=.25,far=200):
    if not(X0+20<x<X0+WX-20 and Y0+20<y<Y0+WY-20) or dn(x,y)>far: return False
    e=E[k]; q=rect(x,y,w,e[0]*s,e[1]*s,gap); sl,m=cells(q)
    if PAINT[sl][m].any() or not np.isin(G[sl][m],okG).all() or not camok(x,y,s,max(e[:2])*s/2): return False
    PAINT[sl][m]=1; add[k].append([round(float(x),2),round(float(y),2),z,round(float(w)%(2*math.pi),3),round(float(s),3)]); return True
face=lambda dx,dy:math.atan2(dx,-dy)          # mặt trước (−Y) quay về hướng (dx,dy)
def lines(M,lv,y0=0):
    out=[]
    for c in contour_generator(z=M).lines(lv):
        P=(c+.5)/S+[X0,Y0]; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
        if d[-1]<12: continue
        t=np.arange(0,d[-1],.5); P=np.stack([np.interp(t,d,P[:,0]),np.interp(t,d,P[:,1])],1); P=np.stack([np.convolve(np.pad(P[:,k],4,'edge'),np.ones(9)/9,'valid') for k in(0,1)],1); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9; out.append((P,T))
    return out
# ---- 1. đại lộ ven sông: tim đường → ray đôi + tàu điện
ys=np.arange(Y0+300,Y0+WY-60,1.); mid=np.full(len(ys),np.nan); wid=mid.copy()
for i,y in enumerate(ys):
    row=G[int((y-Y0)*S)]; wt=np.flatnonzero(row==4)
    if not len(wt): continue
    rd=(row==3).astype(int); ed=np.flatnonzero(np.diff(np.r_[0,rd,0])); r=[(a,b) for a,b in zip(ed[::2],ed[1::2]) if a<wt[0] and 9*S<b-a<26*S]
    if r: a,b=r[-1]; mid[i]=(a+b)/2/S+X0; wid[i]=(b-a)/S
ok=~np.isnan(mid); mw=np.nanmedian(wid); ok&=np.abs(wid-mw)<1.5; med=np.interp(ys,ys[ok],mid[ok]); ok&=np.abs(mid-cv2.medianBlur(med.astype('f4')[None],5)[0])<2; med=np.interp(ys,ys[ok],mid[ok]); med=np.convolve(np.pad(med,12,'edge'),np.ones(25)/25,'valid'); dm=np.gradient(med); print('đại lộ rộng',mw,'m')
rail=[]; hw=min(1.95,mw/2-4.6)
for tr in(-hw,hw):
    for e in(-.72,.72):
        n=np.hypot(1,dm); X=med+(tr+e)/n; Y=ys-dm*(tr+e)/n; k=np.array([at(G,x,y)==3 and at(O,x,y)==0 and at(dW,x,y)>3 and dn(x,y)<230 for x,y in zip(X,Y)]); a=np.flatnonzero(np.diff(np.r_[0,k.astype(int),0]))
        for s,f in zip(a[::2],a[1::2]):
            if f-s>8: j=np.unique(np.r_[np.arange(s,f,3),f-1]); rail.append((np.c_[X[j],Y[j]],np.c_[1/n[j],-dm[j]/n[j]]))
y=ys[0]+40
while y<ys[-1]-20:
    i=int(y-ys[0]); d=1 if len(add['tram'])%2 else -1; n=math.hypot(1,dm[i]); x=med[i]+d*hw/n
    if put('tram',x,y-dm[i]*d*hw/n,math.atan2(1,dm[i]),4.5,.09,(3,),.3): y+=rg.uniform(120,190)
    else: y+=9
for x,y,z,w,s in add['tram'][::2]:          # trạm chờ ngang tàu
    i=int(np.clip(y-ys[0],0,len(ys)-1))
    for t in np.arange(-9,9.1,1.5):
        done=False
        for sd in(-1,1):
            for o in(1.25,1.6,2.0,2.6): 
                if put('shelter',med[int(np.clip(i+t,0,len(ys)-1))]+sd*(mw/2+o),y+t,face(-sd,0),2.9,.06,(1,2),.1): done=True; break
            if done: break
        if done: break
# ---- 2. xe đậu dọc lề
PP=lines(cv2.GaussianBlur(dR,(0,0),2),1.30); LEN=sum(len(p) for p,_ in PP)/2
for P,T in PP:
    i=int(rg.uniform(10,30)); n=len(P)
    while i<n-12:
        t=T[i]; a=T[max(0,i-9)]; b=T[min(n-1,i+9)]; dens=.5+.5*math.sin(P[i,1]/47.+P[i,0]/31.)
        if abs(a[0]*b[1]-a[1]*b[0])<.22 and at(dW,*P[i])>6 and rg.random()<.35+.5*dens:
            nr=np.array([-t[1],t[0]]); inw=1 if at(dR,*(P[i]+nr*.8))>at(dR,*(P[i]-nr*.8)) else -1; curb=-nr*inw; v=rg.random()<.17
            if v: k=put('van',*(P[i]-curb*.12),face(*curb),rg.uniform(2.95,3.15),.08,(3,),.1)
            else: fw=t if curb@np.array([t[1],-t[0]])>0 else -t; fw=-fw if rg.random()<.06 else fw; k=put('car',*(P[i]+nr*rg.uniform(-.1,.1)),math.atan2(-fw[1],-fw[0])+rg.normal(0,.02),rg.uniform(2.35,2.5),.08,(3,),.1)
            if k: i+=int(rg.uniform(11.5,17 if dens>.5 else 30)); continue
        i+=3
# ---- 3. vỉa hè: chuỗi đồ nhỏ, xen kẽ theo nhịp
oR=cv2.distanceTransform((G!=3).astype('u1'),cv2.DIST_L2,5)/S; seq=['tubtree','crates','cafe','tubtree','nutcracker','tubtree','cafe','crates','tubtree','kiosk','tubtree','cafe','crates','tubtree','cafe','clock','tubtree','crates','nutcracker','cafe']; SC={'tubtree':(2.2,3.1),'crates':(1.45,1.8),'cafe':(2.45,2.7),'nutcracker':(2.3,2.7),'kiosk':(3.7,4.0),'clock':(4.3,4.7)}; q=0
for P,T in lines(cv2.GaussianBlur(oR,(0,0),2),.95):
    i=int(rg.uniform(4,14)); n=len(P)
    while i<n-4:
        t=T[i]; nr=np.array([-t[1],t[0]]); out=nr if at(oR,*(P[i]+nr*.8))>at(oR,*(P[i]-nr*.8)) else -nr; k=seq[q%len(seq)]; s=rg.uniform(*SC[k]); d=E[k][1]*s/2; done=False
        if at(dW,*P[i])>5:
            for o in(max(0,d-.70),max(0,d-.70)+.5,max(0,d-.70)+1.1,max(0,d-.70)+1.8):
                p=P[i]+out*o; w=face(*-out)+(rg.uniform(-.5,.5) if k in('cafe','crates') else rg.uniform(-3,3) if k=='tubtree' else 0)
                if put(k,*p,w,s,.05,(1,2),.12,170): done=True; break
        if done: q+=1; i+=int(rg.uniform(9,19)); 
        else: i+=2; q+=rg.random()<.12
# ---- 4. quảng trường lát đá
sq=cv2.distanceTransform((G==2).astype('u1'),cv2.DIST_L2,5)/S; ii=np.argwhere(sq[::8,::8]>3.2)*8; rg.shuffle(ii); keep=[]; tr=None
for a,b in ii:
    x,y=b/S+X0,a/S+Y0
    if keep and min((x-u)**2+(y-v)**2 for u,v in keep[-4000:])<5.2**2: continue
    ds=at(dS,x,y); k='crates' if ds<4 and rg.random()<.7 else rg.choice(['tubtree','cafe','nutcracker','kiosk','crates','clock'],p=[.38,.34,.09,.05,.12,.02]); s=rg.uniform(*SC[k])
    if rg.random()<.75 and put(k,x,y,rg.uniform(0,6.28),s,.05,(2,),.5,200): keep.append((x,y))
print({k:len(v) for k,v in add.items()},'tổng',sum(map(len,add.values())),'· ray',round(sum(np.linalg.norm(np.diff(p,axis=0),axis=1).sum() for p,_ in rail)),'m')
J['add']={k:v for k,v in J['add'].items() if k[4:] not in E}|{'kit:'+k:v for k,v in add.items()}; json.dump(J,open(OUT+'/street_add.json','w'),separators=(',',':'))
json.dump([[p.round(3).tolist(),n.round(4).tolist()] for p,n in rail],open(OUT+'/rail.json','w'))
# ---- 5. bản đồ ánh sáng: vũng ấm quanh đồ có đèn (R), bóng trăng dưới chân vật to (G)
im=cv2.imread(LW); im=im[::-1].copy(); r=im[:,:,2].astype('f4')/255; w=r*r*9; hot=np.zeros_like(w)
for k,v in {'tram':34,'kiosk':14,'shelter':9,'tubtree':6,'clock':8,'cafe':7,'crates':2.5}.items():
    for x,y,*_ in add[k]: hot[int(y-Y0),int(x-X0)]+=v
w+=cv2.GaussianBlur(hot,(0,0),2.4)*.55+cv2.GaussianBlur(hot,(0,0),6)*.7; g=im[:,:,1].astype('f4')/255*50
for k,h in {'car':.62,'van':.95,'tram':.95,'kiosk':.9,'cafe':.8,'shelter':.9}.items():
    for x,y,z,a,s in add[k]:
        m=np.zeros((14,14),'u1'); ox,oy=int(x-X0)-7,int(y-Y0)-7; q=rect(x+.5,y+.35,a,E[k][0]*s,E[k][1]*s)/S/16-np.array([ox,oy]); cv2.fillPoly(m,[np.round(q*16).astype('i4')],1,cv2.LINE_8,4); gg=g[oy:oy+14,ox:ox+14]; np.maximum(gg,m*h*s*.8,out=gg)
im[:,:,2]=(np.sqrt(np.clip(w/9,0,1))*255).round(); im[:,:,1]=(np.clip(g/50,0,1)*255).round(); cv2.imwrite(OUT+'/light.webp',im[::-1],[cv2.IMWRITE_WEBP_QUALITY,92])
V=np.array([[20,20,20],[235,235,240],[170,190,200],[90,90,95],[140,90,30],[110,110,120],[230,200,150]],'u1')[np.minimum(G,6)]; V[O==2]=(60,60,160); V[(A>0)&(O!=2)]=(150,150,120)
for k,c in {'car':(0,0,255),'van':(0,120,0),'tram':(255,0,255),'kiosk':(255,120,0),'shelter':(255,255,0),'cafe':(0,140,255),'tubtree':(0,200,0),'nutcracker':(80,0,160),'clock':(0,0,0),'crates':(0,90,140)}.items():
    for x,y,z,a,s in add[k]: cv2.fillPoly(V,[rect(x,y,a,E[k][0]*s,E[k][1]*s)],c,cv2.LINE_8,4)
np.save(OUT+'/V.npy',V)
