"""Bày phòng: đọc GLB phòng, đặt đồ từ thư viện (npz + ảnh c/n/r do tripo_prop.py nướng) đúng mặt bàn / kệ / tường bằng tia, gom một atlas + một lưới, báo chỗ đâm xuyên.
Mỗi phòng một tệp rooms/<phòng>.py gọi Room(...).drop / tint / put / wall / books / art / rug / save"""
import sys,os,math,numpy as np,cv2,trimesh,colorsys
from PIL import Image,ImageDraw,ImageFilter
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from world import World,trs
LIB=os.environ.get('LIB','/home/claude/tripo/lib'); NET=int(os.environ.get('NET','2'))      # NET: hệ số nét của atlas (lib2 = bản texture nướng lại ở độ nét gấp đôi)
def rgb(h): return np.array([int(h[i:i+2],16) for i in(1,3,5)],float)
def roty(P,a): c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); return P@np.array([[c,0,s],[0,1,0],[-s,0,c]]).T
def rotz(P,a): c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); return P@np.array([[c,-s,0],[s,c,0],[0,0,1]]).T
def rotx(P,a): c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); return P@np.array([[1,0,0],[0,c,-s],[0,s,c]]).T
def box(x0,x1,y0,y1,z0,z1,uv):      # 6 mặt; uv=(u0,v0,u1,v1) chung
    q=[]; c=np.array([[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]]); u=np.array([[uv[0],uv[3]],[uv[2],uv[3]],[uv[2],uv[1]],[uv[0],uv[1]]])
    for f,n in(((4,5,6,7),(0,0,1)),((1,0,3,2),(0,0,-1)),((5,1,2,6),(1,0,0)),((0,4,7,3),(-1,0,0)),((7,6,2,3),(0,1,0)),((0,1,5,4),(0,-1,0))): q.append((c[list(f)],np.tile(n,(4,1)).astype(float),u,np.array([[0,1,2],[0,2,3]])))
    return q
def cat(L):
    k=0; a=[[],[],[],[]]
    for P,N,U,I in L: a[0].append(P); a[1].append(N); a[2].append(U); a[3].append(I+k); k+=len(P)
    return tuple(np.concatenate(v) for v in a)
class Room:
    def __init__(s,src,skip=()): s.f=src; s.W=World(src,skip); s.G=s.W.G; s.cells={}; s.items=[]; s.log=[]; s.sup=[]; s.stand=set()
    # ---- atlas
    def cell(s,key,c,n=None,r=None,px=None):
        px=px or c.shape[0]; h=px; w=round(px*c.shape[1]/c.shape[0]); f=lambda a:cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA)
        s.cells[key]=(f(c),f(n) if n is not None else np.full((h,w,3),(255,128,128),'u1'),f(r) if r is not None else np.full((h,w,3),(0,200,255),'u1')); return key
    def lib(s,n,px=256,sat=1.,val=1.,hue=0,tint=None,rough=0,key=None,d=None):
        px*=NET; key=key or f'{n}|{px}|{sat}|{val}|{hue}|{tint}'
        if key not in s.cells:
            f=n if '/' in n else f'{LIB}/{n}'; f=f'{LIB}2/{n}' if px>512 and os.path.exists(f'{LIB}2/{n}_c.png') else f; c=cv2.imread(f+'_c.png'); px=min(px,c.shape[0]); c=cv2.resize(c,(px,px),interpolation=cv2.INTER_AREA)
            if tint: g=cv2.cvtColor(c,cv2.COLOR_BGR2GRAY).astype('f4')/255; m=g[g>.03].mean(); t=rgb(tint)[::-1]; c=((g/m)[...,None]*t).clip(0,255).astype('u1')
            if sat!=1 or val!=1 or hue: h=cv2.cvtColor(c,cv2.COLOR_BGR2HSV).astype('f4'); h[...,0]=(h[...,0]+hue)%180; h[...,1]*=sat; h[...,2]*=val; c=cv2.cvtColor(h.clip(0,255).astype('u1'),cv2.COLOR_HSV2BGR)
            r=cv2.imread(f+'_r.png'); r[...,1]=np.maximum(r[...,1],max(rough,70)); s.cell(key,c,cv2.imread(f+'_n.png'),r,px)
        z=np.load((n if '/' in n else f'{LIB}/{n}')+'.npz'); return z['P'].astype(float),z['N'].astype(float),z['U'].astype(float),z['I'].astype(int),key
    # ---- tìm mặt đỡ
    def down(s,Q,top):      # Q: n×2 điểm (x,z); trả về y cao nhất trong nhóm + tên node đỡ
        o=np.c_[Q[:,0],np.full(len(Q),top),Q[:,1]]; d=np.tile([0,-1.,0],(len(o),1)); y=np.full(len(o),-9.); nm=['?']*len(o); t,r,l=s.W.ray(o,d); y[r]=l[:,1]
        for a,b in zip(r,t): nm[a]=s.W.names[s.W.n[b]]
        for k,R in s.sup:
            t,r,l=R.intersects_id(o,d,multiple_hits=False,return_locations=True)
            for a,h in zip(r,l[:,1]):
                if h>y[a]: y[a]=h; nm[a]='+'+k
        return y,nm
    def _add(s,name,P,N,U,I,key,check=True,y0=None):
        lo,hi=P.min(0),P.max(0)
        if check:      # đếm điểm mạng của map nằm trong hộp món đồ (co 12%)
            m=(hi-lo)*np.array([.1,.0,.1]); a,b=lo+m,hi-m; a[1]=(y0 if y0 is not None else lo[1])+.012; b[1]-=.01; C=s.W.cen if hasattr(s.W,'cen') else None
            if C is None: C=s.W.cen=np.concatenate([s.W.P[s.W.I].mean(1),s.W.P[s.W.I[:,0]],s.W.P[s.W.I[:,1]],s.W.P[s.W.I[:,2]]]); s.W.cn=np.tile(s.W.n,4)
            h=((C>a)&(C<b)).all(1)
            if h.any(): u,c=np.unique(s.W.cn[h],return_counts=True); print('  ⚠ xuyên',name,(lo+hi).round(2)/2,[(s.W.names[i],int(k)) for i,k in zip(u,c)][:4])
            for k,q0,q1 in s.log:
                o=np.minimum(hi,q1)-np.maximum(lo,q0)
                if (o>[.015,.015,.015]).all() and not name.startswith('~'): print('  ⚠ chạm đồ mới',name,k,o.round(3))
        s.items.append((name,P,N,U,I,key)); s.log.append((name,lo,hi)); s.sup.append((name,trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(P,I,process=False))))
    def put(s,n,x,z,top=2.6,yaw=0,sc=1.,y=None,lie=None,inset=.3,check=True,**k):      # đặt lên mặt đỡ dưới độ cao top
        P,N,U,I,key=s.lib(n,**k); P=P*sc
        if lie: P,N=(rotx(P,-90),rotx(N,-90)) if lie=='back' else (rotz(P,90),rotz(N,90)); P=P-[(P[:,0].min()+P[:,0].max())/2,P[:,1].min(),(P[:,2].min()+P[:,2].max())/2]
        P,N=roty(P,yaw),roty(N,yaw); lo,hi=P.min(0),P.max(0)
        if y is None:
            b=P[P[:,1]<lo[1]+max(.02,.06*(hi[1]-lo[1]))]; q0,q1=b.min(0),b.max(0); c=(q0+q1)/2; h=(q1-q0)/2*(1-inset); Q=np.array([[c[0]+a*h[0]+x,c[2]+e*h[2]+z] for a in(-1,0,1) for e in(-1,0,1)]); ys,nm=s.down(Q,top); y=ys.max(); lo_=ys.min(); print(f'{n:28s} y={y:.3f} trên {nm[int(ys.argmax())]}'+(f'  ⚠ hụt mép {y-lo_:.2f}' if y-lo_>.03 else ''))
        s._add(n,P+[x,y,z],N,U,I,key,check,y); return y
    def wall(s,n,at,d,yy,sc=1.,off=.004,roll=0,geo=None,py=0,**k):      # treo tường: at=(x,z) điểm trong phòng, d='-z'… hướng tới tường, yy = tâm cao
        P,N,U,I,key=geo if geo else s.lib(n,**k); P,N=roty(P*sc,py),roty(N,py); P=P-[(P[:,0].min()+P[:,0].max())/2,(P[:,1].min()+P[:,1].max())/2,P[:,2].min()]
        if roll: P,N=rotz(P,roll),rotz(N,roll)
        v={'-z':(0,0,-1),'+z':(0,0,1),'-x':(-1,0,0),'+x':(1,0,0)}[d]; a={'-z':0,'+z':180,'-x':90,'+x':-90}[d]; P,N=roty(P,a),roty(N,a); o=np.array([at[0],yy,at[1]],float); w=np.ptp(P,0); e=np.array([[i*w[0]*.4*(v[0]==0),j*w[1]*.4,i*w[2]*.4*(v[2]==0)] for i in(-1,0,1) for j in(-1,0,1)]); t,r,l=s.W.ray(o+e,np.tile(v,(9,1)).astype(float)); D=np.linalg.norm(l-(o+e)[r],axis=1); m=np.median(D); print(f'{n:28s} tường {s.W.names[s.W.n[t[np.argmin(abs(D-m))]]]} cách {m:.2f}'+(f'  ⚠ mặt không phẳng {D.min():.2f}–{D.max():.2f}' if np.ptp(D)>.03 else '')); s._add(n,P+o+np.array(v)*(D.min()-off),N,U,I,key,True)
    # ---- sách: gáy vẽ theo bảng màu
    def spines(s,key,pal,seed=1,px=512,n=16):
        px*=NET
        rg=np.random.default_rng(seed); im=Image.new('RGB',(px*2,px*2)); d=ImageDraw.Draw(im); w=px*2//n
        for i in range(n):
            c=rgb(pal[i%len(pal)])*rg.uniform(.86,1.08); c=tuple(c.clip(0,255).astype(int)); g=tuple(int(v) for v in((np.array(c)*.45+np.array([238,214,160])*.55) if sum(c)<430 else np.array(c)*.55)); x=i*w; d.rectangle((x,0,x+w-1,px*2),fill=c); H=px*2; t=rg.integers(4)
            if t!=1: [d.rectangle((x+3,int(H*a),x+w-4,int(H*a)+5*NET),fill=g) for a in(.07,.10,.88,.91)]
            if t in(0,2): d.rectangle((x+w*.22,H*.2,x+w*.78,H*(.45 if t else .6)),fill=g)
            else: [d.rounded_rectangle((x+w*.38,H*(.2+k*.06),x+w*.62,H*(.2+k*.06)+int(H*rg.uniform(.02,.045))),4,fill=g) for k in range(rg.integers(4,8))]
            if t==2: d.ellipse((x+w*.3,H*.72,x+w*.7,H*.72+w*.4),fill=g)
        im=im.resize((px,px),Image.LANCZOS); a=np.array(im)[:,:,::-1].copy(); a[-px//16:]=np.clip(np.array([214,234,244])+np.random.default_rng(1).normal(0,7,(px//16,px,1)),0,255).astype('u1'); r=np.full((px,px,3),(0,190,255),'u1'); s.cell(key,a,None,r,px); s.nb=n; return key
    def books(s,key,x0,x1,z,top,face='+z',h=(.17,.25),dp=.15,seed=0,lean=True,y=None,fill=1.):      # hàng sách dọc trục ngang; face = hướng gáy
        rg=np.random.default_rng(seed); L=[]; x=0; W=(x1-x0)*fill; n=16
        while True:
            t=rg.uniform(.020,.042); 
            if x+t>W: break
            H=rg.uniform(*h); d_=dp*rg.uniform(.86,1); i=int(rg.integers(n)); u0,u1=(i+.04)/n,(i+.96)/n; b=box(x,x+t-.0015,0,H,-d_,0,(u0,.0,u1,.93)); pg=(u0,.95,u1,.99); b[4]=(b[4][0],b[4][1],np.array([[pg[0],pg[3]],[pg[2],pg[3]],[pg[2],pg[1]],[pg[0],pg[1]]]),b[4][3]); q=cat([b[0],b[2],b[3],b[4]])
            if lean and x+t*2+.05>W and rg.random()<.75: q=(rotz(q[0]-[x,0,0],8)+[x+.035,0,0],rotz(q[1],8),q[2],q[3]); q=(q[0]-[0,q[0][:,1].min(),0],*q[1:]); L.append(q); break
            L.append(q); x+=t
        P,N,U,I=cat(L); a={'+z':0,'-z':180,'+x':90,'-x':-90}[face]; P=P-[W/2/fill,0,-dp/2]; P,N=roty(P,a),roty(N,a); c=np.array([(x0+x1)/2,0,z]) if face[1]=='z' else np.array([z,0,(x0+x1)/2])
        if y is None: ys,nm=s.down(np.array([[c[0],c[2]]]),top); y=ys[0]; print(f'sách{seed:3d} y={y:.3f} trên {nm[0]}')
        s._add('sách',P+c+[0,y,0],N,U,I,key,True,y)
    def stack(s,key,x,z,top,k=3,yaw=0,seed=0,y=None):      # chồng sách nằm
        rg=np.random.default_rng(seed); L=[]; Y=0
        for q in range(k):
            t=rg.uniform(.022,.038); w,dp=rg.uniform(.20,.25)-.012*q,rg.uniform(.14,.18)-.008*q; i=int(rg.integers(16)); u0,u1=(i+.04)/16,(i+.96)/16; b=box(-w/2,w/2,Y,Y+t-.001,-dp/2,dp/2,(u0,0,u1,.93)); f=b[0]; b[0]=(f[0],f[1],np.array([[u0,.93],[u0,0],[u1,0],[u1,.93]]),f[3]); pg=np.array([[u0,.99],[u1,.99],[u1,.95],[u0,.95]]); b[1]=(b[1][0],b[1][1],pg,b[1][3]); b[2]=(b[2][0],b[2][1],pg,b[2][3]); b[4]=(b[4][0],b[4][1],b[4][2]*[0,0]+[(u0+u1)/2,.66],b[4][3]); P,N,U,I=cat(b[:5]); a=rg.uniform(-9,9); L.append((roty(P,a),roty(N,a),U,I)); Y+=t
        P,N,U,I=cat(L); P,N=roty(P,yaw),roty(N,yaw)
        if y is None: ys,nm=s.down(np.array([[x,z]]),top); y=ys[0]; print(f'chồng sách y={y:.3f} trên {nm[0]}')
        s._add('chồng',P+[x,y,z],N,U,I,key,True,y); return y+Y
    # ---- tranh: khung gỗ + bo giấy + hình vẽ (ảnh PIL RGB)
    def art(s,key,im,at,d,yy,w,h,frame='#8a5a34',mat=.12,t=.028,px=256,dep=.026):
        px*=NET
        if key not in s.cells:
            H=px; W=round(px*w/h); A=Image.new('RGB',(W+24,H),tuple(int(v) for v in rgb('#f4ecdd'))); m=int(min(W,H)*mat); A.paste(im.resize((W-2*m,H-2*m),Image.LANCZOS),(m,m)); q=ImageDraw.Draw(A); q.rectangle((W,0,W+24,H),fill=tuple(int(v) for v in rgb(frame))); s.cell(key,np.array(A)[:,:,::-1],None,None,H)
        c=s.cells[key][0]; W=c.shape[1]-24*c.shape[0]/px; uf=((W+8*c.shape[0]/px)/c.shape[1],.2,(W+16*c.shape[0]/px)/c.shape[1],.8); w2,h2=w/2,h/2; B=[]
        for a in((-w2-t,w2+t,h2,h2+t),(-w2-t,w2+t,-h2-t,-h2),(-w2-t,-w2,-h2,h2),(w2,w2+t,-h2,h2)): q=box(*a,0,dep,uf); B+=[q[0],q[2],q[3],q[4],q[5]]
        P=np.array([[-w2,-h2,dep*.45],[w2,-h2,dep*.45],[w2,h2,dep*.45],[-w2,h2,dep*.45]]); ue=(W-1)/c.shape[1]; B.append((P,np.tile([0,0,1.],(4,1)),np.array([[0.004,.996],[ue,.996],[ue,.004],[0.004,.004]]),np.array([[0,1,2],[0,2,3]]))); s.wall(f'tranh {key}',at,d,yy,geo=(*cat(B),key))
    def rug(s,key,im,x,z,w,l,top=.5,yaw=0,px=512,y=None,round_=False):      # thảm mỏng 1 cm
        px*=NET
        if key not in s.cells: a=np.array(im.convert('RGB').resize((round(px*w/l),px),Image.LANCZOS)).astype('f4'); g=np.random.default_rng(2).normal(0,1,a.shape[:2]); g=cv2.GaussianBlur(g.astype('f4'),(0,0),.8); a=(a*(1+.05*g[...,None]/g.std())).clip(0,255).astype('u1')[:,:,::-1]; r=np.full((*a.shape[:2],3),(0,245,255),'u1'); h_=cv2.GaussianBlur(np.random.default_rng(5).normal(0,1,a.shape[:2]).astype('f4'),(0,0),1.1); h_/=h_.std(); gx,gy=cv2.Sobel(h_,-1,1,0),cv2.Sobel(h_,-1,0,1); a=(a*(1+.045*h_[...,None])).clip(0,255).astype('u1'); s.cell(key,a,np.dstack([np.full_like(h_,255),128+gy*9,128-gx*9]).clip(0,255).astype('u1'),r,px)
        n=48; T=.011
        if round_: th=np.linspace(0,2*math.pi,n,endpoint=False); E=np.c_[np.cos(th),np.sin(th)]
        else:
            r=.03; E=[]
            for cx,cz,a0 in((1-r,1-r,0),(-1+r,1-r,90),(-1+r,-1+r,180),(1-r,-1+r,270)): E+=[(cx+r*math.cos(math.radians(a0+q)),cz+r*math.sin(math.radians(a0+q))) for q in(0,30,60,90)]
            E=np.array(E)
        n=len(E); X=E*[w/2,l/2]; U=(E*.985+1)/2; tp=np.c_[X[:,0],np.full(n,T),X[:,1]]; bt=tp*[1.006,0,1.006]; en=np.c_[E[:,0],np.full(n,.5),E[:,1]]; en/=np.linalg.norm(en,axis=1,keepdims=True); P=np.r_[tp,tp,bt]; N=np.r_[np.tile([0,1.,0],(n,1)),en,en]; I=[[0,i+1,i] for i in range(1,n-1)]+[t for i in range(n) for j in((i+1)%n,) for t in([n+i,n+j,2*n+j],[n+i,2*n+j,2*n+i])]; P,N=roty(P,yaw),roty(N,yaw)
        if y is None: Q=np.array([[x,z],[x+w*.3,z+l*.3],[x-w*.3,z-l*.3]]); y=max(-9,np.median(s.down(Q,top)[0]))
        s._add('~thảm',P+[x,y+.001,z],N,np.r_[U,U,U],np.array(I),key,False)
    def quilt(s,col,x0,x1,z0,z1,top,drop=.22,foot='+z',pat='trần',fold=None,seed=1,n=30,lift=.028,out=.0):      # chăn mềm phủ giường: rủ hai bên + phía chân, đường trần; fold=(màu, bề rộng) dải gấp ở đầu giường
        key=f'chăn{col}{pat}{fold}'; px=384
        if key not in s.cells:
            a=np.ones((px,px,3),'f4')*rgb(col); g=np.random.default_rng(seed).normal(0,1,(px,px)).astype('f4'); g=cv2.GaussianBlur(g,(0,0),1); a*=(1+.035*g/g.std())[...,None]; yy,xx=np.mgrid[0:px,0:px]/px
            if pat=='trần': q=np.minimum(np.abs(((xx+yy)*7)%1-.5),np.abs(((xx-yy)*7)%1-.5)); a*=(.90+.10*np.clip((.5-q)*0+q*9,0,1))[...,None]
            if pat=='sọc': a=np.where((((xx*11)%1)<.22)[...,None],a*.5+rgb('#f4ead8')*.5,a)
            if pat=='ô': w=(((xx*8)%1)<.18)*.35+(((yy*8)%1)<.18)*.35; a=a*(1-w[...,None])+rgb('#f4ead8')*w[...,None]
            if fold: a[:int(px*fold[1])]=rgb(fold[0])*(1+.03*g[:int(px*fold[1])]/g.std())[...,None]
            s.cell(key,a.clip(0,255).astype('u1')[:,:,::-1],None,np.full((px,px,3),(0,240,255),'u1'),px)
        W,L=x1-x0,z1-z0; u=np.linspace(-1,1,n); v=np.linspace(0,1,n); U,V=np.meshgrid(u,v); hw=W/2; sw=(hw+drop)*U; ov=np.maximum(np.abs(sw)-hw+.03,0); X=np.sign(U)*np.minimum(np.abs(sw),hw+.012+.0*ov); sl=(L+drop)*V; ovz=np.maximum(sl-L+.03,0); Z=np.minimum(sl,L+.012); rg=np.random.default_rng(seed); ph=rg.uniform(0,6,6)
        puff=.030*np.abs(np.sin((U*3.5+V*3.5)*math.pi)*np.sin((U*3.5-V*3.5)*math.pi))**.5*(1-np.clip(ov*9,0,1))*(1-np.clip(ovz*9,0,1)); wav=.012*np.sin(U*4+ph[0]+V*3)+.008*np.sin(V*9+ph[1]-U*5); Y=lift+puff*(pat=='trần')+wav*(1-np.clip(ov*6,0,1))*(pat=='trần')-np.maximum(ov,0)-np.maximum(ovz,0); X+=np.sign(U)*np.clip(ov*3,0,1)*(.016+out+.016*np.sin(V*22+ph[2])); Z+=np.clip(ovz*3,0,1)*(.016+out+.016*np.sin(U*17+ph[3])); Y=np.where(V<.001,.0,Y)
        P=np.stack([X,Y,Z],-1).reshape(-1,3); UV=np.c_[(U.ravel()+1)/2,V.ravel()]*.98+.01; I=[]
        for j in range(n-1):
            for i in range(n-1): k=j*n+i; I+=[[k,k+n,k+n+1],[k,k+n+1,k+1]]
        I=np.array(I); e=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); N=np.zeros_like(P); [np.add.at(N,I[:,q],e) for q in range(3)]; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        if foot=='-z': P,N=roty(P,180),roty(N,180)
        s._add('~chăn',P+[(x0+x1)/2,top,z0 if foot=='+z' else z1],N,UV,I,key,False)
    # ---- sửa phòng sẵn có
    def dropn(s,*names):
        for n in names:
            for i,x in enumerate(s.G.j['nodes']):
                if x.get('name')==n and 'mesh' in x: del x['mesh']; break
            else: print('không thấy node',n)
    def tint(s,mat,hexc=None,mul=None,**k):
        for m in s.G.j['materials']:
            if m['name']==mat:
                q=m.setdefault('pbrMetallicRoughness',{}); c=q.get('baseColorFactor',[1,1,1,1])
                if hexc: v=rgb(hexc)/255; q['baseColorFactor']=[*[float(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in v],c[3]]
                if mul: q['baseColorFactor']=[c[i]*mul[i] for i in range(3)]+[c[3]]
                q.update(k); hit=1
        if 'hit' not in locals(): print('không thấy vật liệu',mat)
    def reseat(s,node,c,sz):      # node chỗ ngồi: hai tam giác 1 mm ở hai góc hộp bao (game chỉ đọc hộp) — không nhìn thấy
        i=next(i for i,x in enumerate(s.G.j['nodes']) if x.get('name')==node); x=s.G.j['nodes'][i]; M=np.linalg.inv(s.W.w(i)); c,z=np.array(c,float),np.array(sz)/2; a,b=c-z*[1,2,1],c+z*[1,0,1]; e=.001
        P=np.array([a,a+[0,0,e],a+[e,0,0],b,b-[0,0,e],b-[e,0,0]]); N=np.tile([0,1.,0],(6,1)); m=s.G.j['meshes'][x['mesh']]['primitives'][0]['material']; s.G.j['meshes'].append({'name':node,'primitives':[s.G.prim(P@M[:3,:3].T+M[:3,3],N@M[:3,:3].T,np.zeros((6,2)),np.array([[0,1,2],[3,4,5]]),m)]}); x['mesh']=len(s.G.j['meshes'])-1
    def pillow(s,col,x,z,top,w=.45,h=.45,t=.15,yaw=0,tilt=0,y=None,pat=None,seed=1):      # gối vải: siêu ellip, viền chỉ
        key=f'gối{col}{pat}'
        if key not in s.cells:
            a=np.ones((192,192,3),'f4')*rgb(col); g=np.random.default_rng(seed).normal(0,1,(192,192)).astype('f4'); g=cv2.GaussianBlur(g,(0,0),1); a*=(1+.045*g/g.std())[...,None]; a[::3]*=.975; a[:,::3]*=.975
            if pat=='sọc': [a.__setitem__((slice(k,k+7),slice(None)),a[k:k+7]*.55+np.array([244,234,214])*.45) for k in range(16,192,26)]
            if pat=='ô': 
                for k in range(8,192,32): a[k:k+6]=a[k:k+6]*.6+np.array([244,234,214])*.4; a[:,k:k+6]=a[:,k:k+6]*.6+np.array([244,234,214])*.4
            s.cell(key,a.clip(0,255).astype('u1')[:,:,::-1],None,np.full((192,192,3),(0,235,255),'u1'),192)
        n=13; u=np.linspace(-1,1,n); X,Y=np.meshgrid(u,u); ed=(1-np.abs(X)**2.6)*(1-np.abs(Y)**2.6); T=t/2*np.clip(ed,0,1)**.5; sx=1-.07*(1-Y**2)*0-.06*np.abs(Y)**0*(1-np.abs(Y))*np.abs(X)**6; sy=1-.06*(1-np.abs(X))*np.abs(Y)**6; F=np.stack([X*sx*w/2,Y*sy*h/2,T],-1).reshape(-1,3); Bk=F*[1,1,-1]; U=np.c_[(X.ravel()+1)/2*.96+.02,1-((Y.ravel()+1)/2*.96+.02)]; I=[]
        for j in range(n-1):
            for i in range(n-1): k=j*n+i; I+=[[k,k+1,k+n+1],[k,k+n+1,k+n]]
        I=np.array(I); P=np.r_[F,Bk]; II=np.r_[I,I[:,::-1]+len(F)]; e=np.cross(P[II[:,1]]-P[II[:,0]],P[II[:,2]]-P[II[:,0]]); N=np.zeros_like(P); [np.add.at(N,II[:,q],e) for q in range(3)]; rim=(T.ravel()<1e-6); m=(N[:len(F)]+N[len(F):])/2; N[:len(F)][rim]=m[rim]; N[len(F):][rim]=m[rim]; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; P,N=rotx(P,tilt),rotx(N,tilt); P,N=roty(P,yaw),roty(N,yaw); P=P-[0,P[:,1].min(),0]
        if y is None: ys,nm=s.down(np.array([[x,z]]),top); y=ys[0]; print(f'gối y={y:.3f} trên {nm[0]}')
        s._add('~gối',P+[x,y-.012,z],N,np.r_[U,U],II,key,False)
    def softao(s,wall=.22,rest=.6):      # bóng tiếp xúc nướng sẵn là của cách bày CŨ → tường chỉ giữ vệt mờ ở góc, chỗ khác nhạt bớt; ghi ra tệp mới, tệp gốc giữ nguyên
        import hashlib; A=os.path.dirname(os.path.abspath(__file__))+'/../../'; j=s.G.j
        for im in j['images']:
            if not im.get('name','').endswith('_ContactAO') or 'uri' not in im: continue
            ii=j['images'].index(im); tx=[i for i,t in enumerate(j['textures']) if ii in(t.get('source'),t.get('extensions',{}).get('EXT_texture_webp',{}).get('source'))]; c=cv2.imread(A+im['uri']); H,W=c.shape[:2]; M=np.zeros((H,W),'u1')
            for x in j['nodes']:
                if 'mesh' not in x: continue
                for p in j['meshes'][x['mesh']]['primitives']:
                    if not(x.get('name','').startswith('Walls') or 'material' in p and 'wall' in j['materials'][p['material']]['name'].lower()) or 'material' not in p or j['materials'][p['material']].get('occlusionTexture',{}).get('index') not in tx or 'TEXCOORD_1' not in p['attributes']: continue
                    q=j['accessors'][p['attributes']['TEXCOORD_1']]; U=s.G.rd(p['attributes']['TEXCOORD_1']).astype(float); U/={5123:65535,5121:255}.get(q['componentType'],1) if q.get('normalized') else 1; I=s.G.rd(p['indices']).reshape(-1,3).astype(int); [cv2.fillConvexPoly(M,np.round(U[t]*[W,H]).astype('i4'),255) for t in I]
            M=cv2.dilate(M,np.ones((5,5),'u1')); k=np.where(M>0,wall,rest)[...,None]; c=(255-(255-c.astype('f4'))*k).clip(0,255).astype('u1'); b=cv2.imencode('.webp',c,[cv2.IMWRITE_WEBP_QUALITY,88])[1].tobytes(); f='assets/vl/'+hashlib.sha1(b).hexdigest()[:12]+'.webp'; open(A+f,'wb').write(b); print('AO',im['uri'],'→',f,len(b)>>10,'KB · tường',round((M>0).mean(),2)); im['uri']=f
    def pack(s,its,W,mx=12.58e6):      # xếp ô thành atlas rộng W; bộ mã hoá KTX2 nhận tối đa ~12,6 triệu điểm ảnh → quá thì thu dần các ô
        ks=sorted({i[5] for i in its},key=lambda k:-s.cells[k][0].shape[0])
        while True:
            x=y=rh=0; pos={}
            for k in ks:
                h,w=s.cells[k][0].shape[:2]
                if x+w>W: x=0; y+=rh; rh=0
                pos[k]=(x,y); x+=w; rh=max(rh,h)
            H=-(-(y+rh)//256)*256
            if H*W<=mx: break
            for k in ks:
                a=s.cells[k]; h,w=a[0].shape[:2]
                if h>200: s.cells[k]=tuple(cv2.resize(v,(max(8,round(w*.9/4)*4),round(h*.9/4)*4),interpolation=cv2.INTER_AREA) for v in a)
            print('thu ô 0.9 vì cao',H)
        at={t:np.zeros((H,W,3),'u1') for t in 'cnr'}; at['n'][:]=(255,128,128); at['r'][:]=(0,200,255)
        for k,(X,Y) in pos.items():
            for t,a in zip('cnr',s.cells[k]): at[t][Y:Y+a.shape[0],X:X+a.shape[1]]=a
        return pos,at,H
    def save(s,out,name='Dress_Props',W=2048*NET,sat=.86):      # hai atlas: món lớn nhìn gần / món nhỏ + tranh; tranh sát tường thành lưới riêng không đổ bóng
        s.softao(); G=s.G; root=G.j['scenes'][G.j.get('scene',0)]['nodes']; big=lambda i:s.cells[i[5]][0].shape[0]>560 and not i[0].startswith('tranh'); half=lambda a,f:cv2.resize(a,None,fx=f,fy=f,interpolation=cv2.INTER_AREA)
        for tag,its in(('A',[i for i in s.items if big(i)]),('B',[i for i in s.items if not big(i)])):
            if not its: continue
            pos,at,H=s.pack(its,W); h=cv2.cvtColor(at['c'],cv2.COLOR_BGR2HSV).astype('f4'); h[...,1]*=sat; at['c']=cv2.cvtColor(h.astype('u1'),cv2.COLOR_HSV2BGR); tx=G.ktx({'c':at['c'],'n':half(at['n'],.5),'r':half(at['r'],.25)},'DRS'+tag); M=len(G.j['materials'])
            G.j['materials'].append({'name':'DRS_Props'+tag,'pbrMetallicRoughness':{'baseColorTexture':{'index':tx['c']},'metallicRoughnessTexture':{'index':tx['r']},'metallicFactor':0.0,'roughnessFactor':1.0},'normalTexture':{'index':tx['n'],'scale':.7},'extras':{'noSty':True}}); L=[]
            for n,P,N,U,I,k in its: X,Y=pos[k]; h,w=s.cells[k][0].shape[:2]; L.append((P,N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-9),np.c_[(U[:,0]*(w-1)+.5+X)/W,(U[:,1]*(h-1)+.5+Y)/H],I))
            fl=[i[0].startswith('tranh') for i in its]
            for nm,LL in((name+tag,[q for q,f in zip(L,fl) if not f]),('Flat_Art',[q for q,f in zip(L,fl) if f])):
                if LL: G.j['meshes'].append({'name':nm,'primitives':[G.prim(*cat(LL),M)]}); G.j['nodes'].append({'name':nm,'mesh':len(G.j['meshes'])-1}); root.append(len(G.j['nodes'])-1)
        print('TỔNG',len(s.items),'món',sum(len(i[4]) for i in s.items),'tam giác'); G.save(out)
def pre(src,fn,tag):      # sửa GLB gốc trước (bỏ mảnh rời theo vật liệu / kích thước) rồi mới dựng World
    from glbkit import Glb
    g=Glb(src); fn(g); o=f'/tmp/_pre_{tag}.glb'; g.save(o); return o
def isbook(m,lo,hi): d=hi-lo; return d[0]<.075 and .12<d[1]<.36 and d[2]<.24
