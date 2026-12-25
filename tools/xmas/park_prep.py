"""Công viên: gom atlas món + dựng lưới đường/quảng trường (viền đá, tuyết đọng mép và khe) → thư mục thô cho park_pack.mjs
python3 park_prep.py <props pk/> <ext.json> <pht/> <ra/>"""
import sys,os,json,math,re,numpy as np,cv2; H=os.path.dirname(os.path.abspath(__file__)); PK,EX,PH,OUT=sys.argv[1:5]; sys.argv=[sys.argv[0],EX]; sys.path.insert(0,H); import park_layout as L; os.makedirs(OUT,exist_ok=True)
C={'PK_Gazebo':('pgazebo',0,0,1024),'PK_Fountain':('pfountain',1024,0,1024),'PK_Swing':('pswing',2048,0,1024),'PK_FlowerBed':('pbed',0,1024,1024),'PK_RockGarden':('prock',1024,1024,1024),'PK_Campfire':('pfire',2048,1024,1024),'PK_Hedge':('phedge',0,2048,512),'PK_Bench':('pbench',512,2048,512),'PK_BirdFeeder':('pfeeder',1024,2048,512)}
F_=1.25; C={k:(f,int(x*F_),int(y*F_),int(q*F_)) for k,(f,x,y,q) in C.items()}; W,HH=3840,3200; at={t:np.zeros((HH,W,3),'u1') for t in 'cnr'}; at['n'][:]=(255,128,128); at['r'][:]=(0,220,255); J={}
def dump(n,P,N,U,I): [np.ascontiguousarray(a.astype(t)).tofile(f'{OUT}/{n}.{e}') for a,t,e in((P,'<f4','P'),(N,'<f4','N'),(U,'<f4','U'),(I,'<u4','I'))]; J[n]=len(I)
for k,(f,x,y,s) in C.items():
    z=np.load(f'{PK}/{f}.npz'); im={t:cv2.resize(cv2.imread(f'{PK}2/{f}_{t}.png' if os.path.exists(f'{PK}2/{f}_{t}.png') else f'{PK}/{f}_{t}.png'),(s,s),interpolation=cv2.INTER_AREA) for t in 'cnr'}
    if k=='PK_Hedge': h=cv2.cvtColor(im['c'],cv2.COLOR_BGR2HSV).astype('f4'); h[...,1]*=.62; h[...,2]=np.minimum(h[...,2]*1.55+14,252); im['c']=cv2.cvtColor(h.astype('u1'),cv2.COLOR_HSV2BGR)
    if k=='PK_FlowerBed': im['c']=np.clip(im['c'].astype('f4')*1.35+12,0,250).astype('u1')
    for t in 'cnr': at[t][y:y+s,x:x+s]=im[t]
    U=np.c_[(z['U'][:,0]*s+x)/W,(z['U'][:,1]*s+y)/HH]; I=z['I'].astype(int); P=z['P']
    if k=='PK_Campfire':      # ngọn lửa tách riêng để tự phát sáng
        m=z['U'][I].mean(1)*s; c=im['c'][m[:,1].astype(int).clip(0,s-1),m[:,0].astype(int).clip(0,s-1)].astype(int); fl=(c[:,2]>170)&(c[:,0]<110)&(c[:,1]>50)&(np.hypot(*P[I].mean(1)[:,[0,2]].T)<.75)
        for n,q in(('PK_Campfire',I[~fl]),('PK_Campfire_Flame',I[fl])): u,iv=np.unique(q,return_inverse=True); dump(n,P[u],z['N'][u],U[u],iv.reshape(-1,3))
        print('lửa',fl.sum())
    else: dump(k,P,z['N'],U,I)
[cv2.imwrite(f'{OUT}/atlas_{t}.png',at[t] if t=='c' else cv2.resize(at[t],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)) for t in 'cnr']
# ---- vân đường: 512×1024 = bề ngang đường × 4 m dọc
rd=lambda e:cv2.imread(f'{PH}/cobblestone_floor_08_{e}.jpg'); g=lambda sx,sy,sd:cv2.resize(np.random.default_rng(sd).normal(0,1,(sy,sx)).astype('f4'),(512,1024),interpolation=cv2.INTER_CUBIC)
def til(im): a=cv2.resize(im,(512,512),interpolation=cv2.INTER_AREA); return np.vstack([a,a])
def per(sx,sy,sd): n=np.random.default_rng(sd).normal(0,1,(sy,sx)).astype('f4'); n=np.vstack([n,n[:2]]); r=cv2.resize(n,(512,round(1024*(sy+2)/sy)),interpolation=cv2.INTER_CUBIC); return r[:1024]
c,n,r=til(rd('c')).astype('f4'),til(rd('n')),til(rd('r'))[:,:,1].astype('f4'); lum=c.mean(2); ln=cv2.GaussianBlur(lum,(0,0),2.2); c=(c*.55+lum[...,None]*np.array([.90,.98,1.08])*.45)*1.12
u=np.linspace(0,1,512)[None]; ed=np.minimum(u,1-u); no=per(5,9,1)*.5+per(16,30,2)*.28
joint=np.clip((128-ln)/34,0,1); sn=np.clip(joint*(.62+.5*no)+np.clip((.20+.055*no-ed)/.13,0,1),0,1); sn=cv2.GaussianBlur(sn,(0,0),1.2)
S=np.array([246,241,236]); c=c*(1-sn[...,None])+S*sn[...,None]; r=r*(1-sn)+205*sn; n=(n*(1-sn[...,None]*.7)+np.array([255,128,128])*sn[...,None]*.7)
cw=int(512*.075); seg=np.arange(1024)//64; rg=np.random.default_rng(4); tone=rg.uniform(.84,1.06,16)      # viền đá xẻ 25 cm
for sl in(slice(0,cw),slice(512-cw,512)):
    st=np.ones((1024,cw,3))*np.array([150,158,164])*tone[seg][:,None,None]*(1+.03*g(512,1024,7)[:,:cw,None]); st[np.arange(1024)%64<3]*=.55; e=np.clip(.55+no[:,sl]*.7,0,1)[...,None]; c[:,sl]=st*(1-e)+S*e; n[:,sl]=(255,128,128); r[:,sl]=215
cv2.imwrite(f'{OUT}/path_c.png',c.clip(0,255).astype('u1')); cv2.imwrite(f'{OUT}/path_n.png',cv2.resize(n.astype('u1'),(256,512),interpolation=cv2.INTER_AREA)); cv2.imwrite(f'{OUT}/path_r.png',cv2.resize(np.dstack([np.zeros_like(r),r,np.full_like(r,255)]).clip(0,255).astype('u1'),(128,256),interpolation=cv2.INTER_AREA))
# ---- lưới đường
Pv,Nv,Uv,Iv=[],[],[],[]; k=0; CU=.075; TOP,CR_=.012,.045
def quadstrip(A,B,na,nb,ua,ub,va,flip=False):      # dải giữa hai đường đồng mức
    global k; m=len(A); Pv.extend([*A,*B]); Nv.extend([*na,*nb]); Uv.extend([*np.c_[np.full(m,ua),va],*np.c_[np.full(m,ub),va]]); q=[]
    for i in range(m-1):
        if keep[i]: q+=[[i,m+i,i+1],[i+1,m+i,m+i+1]]
    Iv.extend([[a+k,(c_ if flip else b)+k,(b if flip else c_)+k] for a,b,c_ in q]); k+=2*m
Yg=lambda Q:np.array([L.gy(*q) for q in Q]); v3=lambda Q,y:np.c_[Q[:,0],y,Q[:,1]]; inpl=lambda q,d=0:any(math.hypot(q[0]-x,q[1]-z)<r-d for x,z,r in L.PLAZAS)
UPN=lambda m:np.tile([0,1.,0],(m,1))
for ip,(p,w) in enumerate(L.PATHS):
    TOP=.012+ip*.0012; oth=[(q,v) for q,v in L.PATHS if q is not p]; t=np.gradient(p,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); nn=np.c_[-t[:,1],t[:,0]]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; va=s/4; keep=[not(inpl(p[i],.12) and inpl(p[i+1],.12)) for i in range(len(p)-1)]; cw_=.15; hw=w/2; y=Yg(p); L_=lambda o,h:v3(p+nn*o,y+h); n3=np.c_[nn[:,0],np.zeros(len(p)),nn[:,1]]
    quadstrip(L_(-hw+cw_,TOP),L_(hw-cw_,TOP),UPN(len(p)),UPN(len(p)),CU,1-CU,va)
    keep0=keep
    for sg in(-1,1):
        ed_=[p[i]+nn[i]*sg*(hw-.07) for i in range(len(p))]; cov=[inpl(e_,.05) or any(np.min(np.hypot(q[:,0]-e_[0],q[:,1]-e_[1]))<v/2-.03 for q,v in oth) for e_ in ed_]; keep=[keep0[i] and not(cov[i] or cov[i+1]) for i in range(len(p)-1)]
        a,b=sg*(hw-cw_),sg*hw; ua,ub=(CU*.96,.004) if sg<0 else (1-CU*.96,.996); fl=sg<0
        quadstrip(L_(a,CR_),L_(b,CR_),UPN(len(p)),UPN(len(p)),ua,ub,va,fl); quadstrip(L_(b,CR_),L_(b*1.02,-.06),n3*sg,n3*sg,ub,ub,va,fl); quadstrip(L_(a,TOP),L_(a,CR_),-n3*sg,-n3*sg,ua,ua,va,fl)
PW=[(p,w) for p,w in L.PATHS]
for x,z,R in L.PLAZAS:
    m=max(36,int(R*20)); th=np.linspace(0,2*math.pi,m+1); D=np.c_[np.cos(th),np.sin(th)]; y=L.gy(x,z)+TOP+.006; cc=np.array([x,z]); cw_=.17; nr=max(1,round((R-cw_)/1.25)); rr=np.linspace(0.02,R-cw_,nr+1); keep=[True]*m; f=lambda r,h:v3(cc+D*r,np.full(m+1,y+h))
    for i in range(nr): rm=(rr[i]+rr[i+1])/2; va=th/(2*math.pi)*max(.5,round(2*math.pi*rm/4*2)/2); ua,ub=(.2,.8) if i%2 else (.8,.2); quadstrip(f(rr[i],0),f(rr[i+1],0),UPN(m+1),UPN(m+1),ua,ub,va)
    mid=cc+np.c_[np.cos((th[1:]+th[:-1])/2),np.sin((th[1:]+th[:-1])/2)]*R; keep=[not any(np.min(np.hypot(p[:,0]-q[0],p[:,1]-q[1]))<w/2-.02 for p,w in PW) and not any(math.hypot(q[0]-a,q[1]-b)<c_-.05 for a,b,c_ in L.PLAZAS if (a,b)!=(x,z)) for q in mid]; va=th/(2*math.pi)*round(2*math.pi*R/4); n3=np.c_[D[:,0],np.zeros(m+1),D[:,1]]
    quadstrip(f(R-cw_,.033),f(R,.033),UPN(m+1),UPN(m+1),CU*.96,.004,va); quadstrip(f(R,.033),f(R*1.01,-.08),n3,n3,.004,.004,va); quadstrip(f(R-cw_,0),f(R-cw_,.033),-n3,-n3,CU*.96,CU*.9,va)
P,N,U,I=map(np.array,(Pv,Nv,Uv,Iv)); fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); bad=(fn*N[I[:,0]]).sum(1)<0; I[bad]=I[bad][:,::-1]; dump('PARK_Path',P,N,U,I); print('đường',len(I),'tam giác, lật',bad.sum()); json.dump(J,open(OUT+'/parts.json','w'))
