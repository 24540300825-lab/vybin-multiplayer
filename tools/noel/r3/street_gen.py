"""Dept 01B: hạ tầng phố + sân nhà cho đúng vùng máy quay thấy, dựng bằng hình khối thật, cùng bảng vật liệu của Noel Expanse.
python3 street_gen.py <worldDump> <scanDir> <gbuf log> <fix.json> <outDir>
Ra: outDir/chunk_<i>_<land|kit>.npz + street_add.json (cây, đèn, ghế thêm bằng lưới có sẵn) + bulbs.f32 (bóng đèn dây)."""
import sys,json,math,numpy as np,cv2,os
from contourpy import contour_generator
from scipy.spatial import cKDTree
D,SC,LOG,FIX,OUT=sys.argv[1:6]; D+='/'; os.makedirs(OUT,exist_ok=True); me=json.load(open(D+'meta.json')); A={a['id']:a for a in me['assets']}; MI={m['n']:i for i,m in enumerate(me['materials'])}
S=4; X0,Y0,WX,WY=-480,-200,960,4400; G=np.load(SC+'/ground.npy'); OCC=np.load(SC+'/occ.npy'); v=np.load(SC+'/vis.npz'); DN=cv2.erode(v['dn'],np.ones((7,7),'u1')); fix=json.load(open(FIX))
CAM=np.array([r['p'] for r in json.load(open(LOG))['rows']]); CT=cKDTree(CAM[:,:2]); rng=np.random.default_rng(24)
def at(R,x,y,s=S): i=np.clip(((np.asarray(y)-Y0)*s).astype(int),0,R.shape[0]-1); j=np.clip(((np.asarray(x)-X0)*s).astype(int),0,R.shape[1]-1); return R[i,j]
def dn(x,y): return at(DN,x,y,1)
def vn(x,y,k=0):
    def h(i,j): q=np.sin(i*127.1+j*311.7+k*74.7)*43758.5453; return q-np.floor(q)
    i,j=np.floor(x),np.floor(y); f,g=x-i,y-j; f=f*f*(3-2*f); g=g*g*(3-2*g); return (h(i,j)*(1-f)+h(i+1,j)*f)*(1-g)+(h(i,j+1)*(1-f)+h(i+1,j+1)*f)*g
sm=lambda t:(lambda t:t*t*(3-2*t))(np.clip(t,0,1))
# ================= khối dựng
class Acc:
    def __init__(s): s.P=[];s.N=[];s.M=[];s.I=[];s.n=0
    def add(s,P,N,M,I): P=np.asarray(P,'f4').reshape(-1,3); s.P.append(P); s.N.append(np.asarray(N,'f4').reshape(-1,3)); s.M.append(np.full(len(P),M,'u1') if np.isscalar(M) else np.asarray(M,'u1')); s.I.append(np.asarray(I,'u4').reshape(-1,3)+s.n); s.n+=len(P)
    def mesh(s): return (np.concatenate(s.P),np.concatenate(s.N),np.concatenate(s.M),np.concatenate(s.I)) if s.n else None
def m_(n): return MI[n]
def box(a,c,h,mat,yaw=0,top=None,tilt=0):
    x,y,z=np.array(h)/2; F=[((1,0,0),[(x,-y,-z),(x,y,-z),(x,y,z),(x,-y,z)]),((-1,0,0),[(-x,y,-z),(-x,-y,-z),(-x,-y,z),(-x,y,z)]),((0,1,0),[(x,y,-z),(-x,y,-z),(-x,y,z),(x,y,z)]),((0,-1,0),[(-x,-y,-z),(x,-y,-z),(x,-y,z),(-x,-y,z)]),((0,0,1),[(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)])]
    cy,sy=math.cos(yaw),math.sin(yaw); R=np.array([[cy,-sy,0],[sy,cy,0],[0,0,1]]); 
    if tilt: R=R@np.array([[1,0,0],[0,math.cos(tilt),-math.sin(tilt)],[0,math.sin(tilt),math.cos(tilt)]])
    for k,(n,q) in enumerate(F): a.add((R@np.array(q).T).T+c,np.tile(R@np.array(n,float),(4,1)),m_(top if (k==4 and top) else mat),[[0,1,2],[0,2,3]])
def lathe(a,c,prof,mat,seg=8,sq=(1,1),yaw=0,smooth=True):
    """prof=[(r,z)…] từ dưới lên"""
    pr=np.array(prof,float); th=np.arange(seg)/seg*2*math.pi+yaw; n=len(pr); P=np.stack([np.outer(pr[:,0],np.cos(th))*sq[0],np.outer(pr[:,0],np.sin(th))*sq[1],np.repeat(pr[:,1:],seg,1)],-1)
    t=np.gradient(pr,axis=0); nr=np.stack([t[:,1],-t[:,0]],1); nr/=np.linalg.norm(nr,axis=1,keepdims=True)+1e-9; N=np.stack([np.outer(nr[:,0],np.cos(th)),np.outer(nr[:,0],np.sin(th)),np.repeat(nr[:,1:],seg,1)],-1)
    I=[]; 
    for i in range(n-1):
        for j in range(seg): b=(j+1)%seg; I+=[[i*seg+j,i*seg+b,(i+1)*seg+b],[i*seg+j,(i+1)*seg+b,(i+1)*seg+j]]
    a.add(P.reshape(-1,3)+c,N.reshape(-1,3),m_(mat),I)
def blob(a,c,r,mat,seg=10,rg=5,wob=.10,seed=0,cut=-.25):
    """khối tuyết mềm, đáy cắt phẳng"""
    r=np.array(r,float); ph=np.linspace(math.asin(cut),math.pi/2,rg); th=np.arange(seg)/seg*2*math.pi; ph,th=np.meshgrid(ph,th,indexing='ij'); d=np.stack([np.cos(ph)*np.cos(th),np.cos(ph)*np.sin(th),np.sin(ph)],-1); w=1+wob*(np.sin(th*2+seed*7.3)+np.sin(th*3+seed*3.1+ph*2))*np.cos(ph); P=d*r*w[...,None]; N=d/r; N/=np.linalg.norm(N,axis=-1,keepdims=True); I=[]
    for i in range(rg-1):
        for j in range(seg): b=(j+1)%seg; I+=[[i*seg+j,i*seg+b,(i+1)*seg+b],[i*seg+j,(i+1)*seg+b,(i+1)*seg+j]]
    a.add(P.reshape(-1,3)+c,N.reshape(-1,3),m_(mat),I)
def tube(a,p,q,r,mat,seg=6,cap=False):
    p,q=np.array(p,float),np.array(q,float); d=q-p; L=np.linalg.norm(d); d/=L; u=np.cross(d,[0,0,1.]) if abs(d[2])<.95 else np.cross(d,[1.,0,0]); u/=np.linalg.norm(u); w=np.cross(d,u); th=np.arange(seg)/seg*2*math.pi; n=np.outer(np.cos(th),u)+np.outer(np.sin(th),w); P=np.concatenate([p+n*r,q+n*r]); I=[]
    for j in range(seg): b=(j+1)%seg; I+=[[j,b,seg+b],[j,seg+b,seg+j]]
    a.add(P,np.concatenate([n,n]),m_(mat),I)
    if cap:
        for e,s in ((p,-1),(q,1)): a.add(e+n*r,np.tile(d*s,(seg,1)),m_(mat),[[0,k,k+1] for k in range(1,seg-1)])
def ribbon(a,P,nr,prof,mat,scale=None,z0=0,closed=False):
    """quét mặt cắt prof=[(lệch ngang, cao)…] dọc đường P (n,2) với pháp tuyến ngang nr; scale (n,) nhân độ cao"""
    pr=np.array(prof,float); n=len(P); k=len(pr); sc=np.ones(n) if scale is None else scale
    Q=np.zeros((n,k,3)); Q[:,:,:2]=P[:,None]+nr[:,None]*pr[None,:,:1]; Q[:,:,2]=z0+pr[None,:,1]*sc[:,None]
    tu=np.gradient(Q,axis=0); tv=np.gradient(Q,axis=1); N=np.cross(tu,tv); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9; N*=np.where(N[...,2:]<0,-1,1)
    I=[]; i,j=np.meshgrid(np.arange(n-1),np.arange(k-1),indexing='ij'); b=(i*k+j).ravel(); I=np.concatenate([np.stack([b,b+k,b+k+1],1),np.stack([b,b+k+1,b+1],1)]); a.add(Q.reshape(-1,3),N.reshape(-1,3),m_(mat),I)
def strip_hard(a,P,nr,w0,w1,z0,z1,mat,top=None):
    """dải khối vuông: trong w0 → ngoài w1, cao z0→z1 (3 mặt, cạnh sắc)"""
    n=len(P); i=np.arange(n-1)
    for (u,za,ub,zb,N3) in ((w0,z0,w0,z1,(-1,0)),(w0,z1,w1,z1,(0,1)),(w1,z1,w1,z0,(1,0))):
        Q=np.zeros((n,2,3)); Q[:,0,:2]=P+nr*u; Q[:,0,2]=za; Q[:,1,:2]=P+nr*ub; Q[:,1,2]=zb; N=np.zeros((n,2,3)); N[:,:,:2]=nr[:,None]*N3[0]; N[:,:,2]=N3[1]; b=i*2; a.add(Q.reshape(-1,3),N.reshape(-1,3),m_(top if (N3[1] and top) else mat),np.concatenate([np.stack([b,b+2,b+3],1),np.stack([b,b+3,b+1],1)]))
# ================= đường biên
def lines(mask,y0,y1,step,minlen=3.,sig=1.2,mrg=8):
    """đường biên của mặt nạ trong [y0,y1] → [(P,n)…], n hướng RA khỏi mặt nạ"""
    i0,i1=max(0,int((y0-mrg-Y0)*S)),min(G.shape[0],int((y1+mrg-Y0)*S)); m=cv2.GaussianBlur(mask(i0,i1).astype('f4'),(0,0),sig); gx=cv2.Sobel(m,cv2.CV_32F,1,0); gy=cv2.Sobel(m,cv2.CV_32F,0,1); out=[]
    for c in contour_generator(z=m).lines(.5):
        P=(c+.5)/S+[X0,i0/S+Y0]; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
        if d[-1]<minlen: continue
        n=max(2,int(d[-1]/step)+1); t=np.linspace(0,d[-1],n); P=np.stack([np.interp(t,d,P[:,0]),np.interp(t,d,P[:,1])],1); ii=np.clip(((P[:,1]-Y0)*S-i0).astype(int),0,m.shape[0]-1); jj=np.clip(((P[:,0]-X0)*S).astype(int),0,m.shape[1]-1); N=-np.stack([gx[ii,jj],gy[ii,jj]],1); ln=np.linalg.norm(N,axis=1); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9; Q=np.stack([T[:,1],-T[:,0]],1); s=np.sign((Q*N).sum(1)); s[s==0]=1; s=np.sign(np.median(s)) or 1; out.append((P,Q*s))
    return out
def runs(k,minn=3):
    """các đoạn liên tiếp True"""
    e=np.flatnonzero(np.diff(np.r_[0,k.astype(int),0])); return [(a,b) for a,b in zip(e[::2],e[1::2]) if b-a>=minn]
# ================= nhà nhìn thấy + lối cửa
X={}; 
def inst(id):
    if id not in X:
        X[id]=np.fromfile(f'{D}{id}.X.f32','f4').reshape(-1,3,4).copy()
        for q,p in fix.get(str(id),[]):
            if p is None: X[id][q][:,:3]=0
            else: X[id][q][:2,3]=p
    return X[id]
vis=json.load(open(SC+'/inst.json')); houses=[]
def isH(n): return n.startswith(('Chalet 0','Chalet 1','Chalet 2','Chalet 3','INSTANCES')) or (n.startswith('SRC') and any(k in n for k in ('emporium','hotel','guildhall','inn','department','Nordic')))
for id,q,px,h,fr,d,shot,t in vis:
    if d<130 and isH(A[id]['n']):
        M=inst(id)[q]; 
        if not M[:,:3].any(): continue
        P=np.fromfile(f'{D}{id}.P.f32','f4').reshape(-1,3); lo=P[P[:,2]<P[:,2].min()+2.2]; houses.append((id,q,M,lo.min(0),lo.max(0),d,h))
PATH=np.zeros(G.shape,'u1'); paths=[]      # lối đi đã dọn
for id,q,M,lo,hi,d,h in houses:
    f=M[:2,:2]@np.array([0,-1.]); sc=np.linalg.norm(f); f/=sc; c=M[:2,:2]@np.array([(lo[0]+hi[0])/2,lo[1]])+M[:2,3]; L=None
    for s in np.arange(.6,16,.25):
        g=at(G,*(c+f*s)); o=at(OCC,*(c+f*s))
        if o in(1,2,3) and s>1: break
        if g in(2,3): L=s; break
        if g in(4,5): break
    if L is None or L<.8: continue
    big='SRC' in A[id]['n']; w=1.5 if big else .72; paths.append((c-f*.3,c+f*(L+.1),w,d)); p=np.round((np.array([c-f*.4,c+f*(L+.2)])-[X0,Y0])*S).astype(int); cv2.line(PATH,tuple(p[0].tolist()),tuple(p[1].tolist()),1,int(w*2*S))
CH=128; stats={}; add={}; bulbs=[]; lampsNew=[]
def put_inst(name,x,y,yaw,s,z=.03): add.setdefault(name,[]).append([round(float(x),2),round(float(y),2),z,round(float(yaw),3),round(float(s),3)])
KX={k:json.load(open(f'/home/claude/r3ev/meshy/bake/{k}.json'))['ext'] if os.path.exists(f'/home/claude/r3ev/meshy/bake/{k}.json') else None for k in('snowman','woodpile','hedge','boat','spruce_a')}
FREE=((OCC==0)|(OCC==5)).astype('u1'); TAKEN=np.zeros(G.shape,'u1')
def free(x,y,r,snow=True,trees=False):
    i,j=int((y-Y0)*S),int((x-X0)*S); k=max(1,int(r*S)); 
    if i-k<0 or j-k<0 or i+k>=G.shape[0] or j+k>=G.shape[1]: return False
    s=(slice(i-k,i+k+1),slice(j-k,j+k+1)); 
    if (OCC[s]>0).any() or PATH[s].any() or TAKEN[s].any(): return False
    return bool(np.isin(G[s],(1,) if snow else (1,2)).all())
def take(x,y,r): i,j=int((y-Y0)*S),int((x-X0)*S); k=max(1,int(r*S)); TAKEN[max(0,i-k):i+k+1,max(0,j-k):j+k+1]=1
def camok(x,y,h,r=3.5):
    k=CT.query_ball_point([x,y],r); return not any(CAM[i,2]<h+1.2 for i in k)
# ================= đồ nhỏ
def snowman(a,x,y,yaw,s,sd):
    if KX['snowman']: return put_inst('kit:snowman',x,y,yaw+math.pi/2,1.75*s,.05)
    z=.12; blob(a,(x,y,z+.38*s),(.46*s,.46*s,.42*s),'Snow.Drift',12,7,.03,sd,-.9); blob(a,(x,y,z+1.0*s),(.33*s,.33*s,.31*s),'Snow.Drift',12,7,.03,sd+1,-.9); blob(a,(x,y,z+1.46*s),(.23*s,.23*s,.23*s),'Snow.Drift',12,7,.02,sd+2,-.9); c,q=math.cos(yaw),math.sin(yaw)
    lathe(a,(x,y,z+1.25*s),[(.20*s,0),(.27*s,.03*s),(.27*s,.09*s),(.20*s,.12*s)],'Textile.AwningRuby' if sd%2 else 'Textile.AwningPine',10); lathe(a,(x,y,z+1.64*s),[(.27*s,0),(.27*s,.03*s),(.16*s,.035*s),(.17*s,.28*s),(0,.285*s)],'Metal.WroughtIron',10)
    tube(a,(x+c*.2*s,y+q*.2*s,z+1.47*s),(x+c*.42*s,y+q*.42*s,z+1.44*s),.032*s,'MarketGoods.Honey',5)
    for e in(-1,1): blob(a,(x+c*.205*s-q*e*.08*s,y+q*.205*s+c*e*.08*s,z+1.54*s),(.026,.026,.026),'Metal.WroughtIron',5,4,0,0,-1); tube(a,(x-q*e*.28*s,y+c*e*.28*s,z+1.08*s),(x-q*e*.74*s,y+c*e*.74*s,z+1.36*s),.018,'Wood.Chestnut',4)
    for k in range(3): blob(a,(x+c*(.32-.02*k)*s,y+q*(.32-.02*k)*s,z+(1.12-.14*k)*s),(.03,.03,.03),'Metal.WroughtIron',5,4,0,0,-1)
def woodpile(a,x,y,yaw,sd):
    if KX['woodpile']: return put_inst('kit:woodpile',x,y,yaw+math.pi/2,1.8/KX['woodpile'][0],.05)
    c,s=math.cos(yaw),math.sin(yaw); r=.115
    for row,n in enumerate((7,6,5)):
        for k in range(n): u=(k-(n-1)/2)*.235; z=.18+row*.2; tube(a,(x+c*u-s*-.42,y+s*u+c*-.42,z),(x+c*u-s*.42,y+s*u+c*.42,z),r,'Wood.Chestnut',7,True)
    lathe(a,(x,y,.68),[(1,0),(.94,.09),(.7,.17),(0,.20)],'Snow.Drift',12,(.80*.95,.50),0) if yaw==0 else None
    if yaw:
        b=Acc(); lathe(b,(0,0,0),[(1,0),(.94,.09),(.7,.17),(0,.20)],'Snow.Drift',12,(.78,.52)); P,N,M,I=b.mesh(); R=np.array([[c,-s,0],[s,c,0],[0,0,1]]); a.add((R@P.T).T+[x,y,.68],(R@N.T).T,M,I)
def shrub(a,x,y,r,sd): blob(a,(x,y,.05),(r,r*.95,r*.92),'Foliage.Fir',9,5,.10,sd,-.05); blob(a,(x+.03,y,.05+r*.32),(r*.93,r*.88,r*.70),'Snow.Drift',9,4,.12,sd+.6,.18)
def barrel(a,x,y): lathe(a,(x,y,.06),[(.24,0),(.30,.22),(.31,.42),(.30,.6),(.24,.82)],'Wood.Chestnut',10); [lathe(a,(x,y,.06+z),[(r,0),(r+.012,.01),(r+.012,.05),(r,.06)],'Metal.WroughtIron',10) for z,r in((.16,.285),(.60,.30))]; lathe(a,(x,y,.86),[(.26,0),(.27,.05),(.2,.13),(0,.16)],'Snow.Drift',10)
def sled(a,x,y,yaw):
    c,s=math.cos(yaw),math.sin(yaw); T=lambda u,v,z:(x+c*u-s*v,y+s*u+c*v,z)
    for e in(-.2,.2): tube(a,T(-.5,e,.16),T(.45,e,.16),.022,'Metal.WroughtIron',5); tube(a,T(.45,e,.16),T(.62,e,.34),.022,'Metal.WroughtIron',5); [tube(a,T(u,e,.16),T(u,e,.33),.02,'Wood.Chestnut',4) for u in(-.35,.3)]
    for v_ in(-.17,-.06,.06,.17): box(a,T(-.03,v_,.35),(.95,.09,.03),'Textile.AwningRuby' if abs(v_)<.1 else 'Wood.Chestnut',yaw)
def lantern(a,x,y):
    box(a,(x,y,.10),(.24,.24,.12),'Masonry.Fieldstone'); tube(a,(x,y,.12),(x,y,.52),.03,'Metal.WroughtIron',5); box(a,(x,y,.64),(.17,.17,.24),'Glass.RetailWarm',.4); lathe(a,(x,y,.76),[(.16,0),(.14,.05),(.04,.13),(0,.14)],'Snow.Drift',6)
def picket(a,p,q):
    p,q=np.array(p),np.array(q); d=q-p; L=np.linalg.norm(d); d/=L; yw=math.atan2(d[1],d[0]); n=int(L/.24)
    for z in(.34,.72): box(a,(*(p+q)/2,z),(L,.05,.08),'Plaster.Cream',yw)
    for k in range(n+1): c=p+d*L*k/n; box(a,(*c,.52),(.10,.035,.94),'Plaster.Cream',yw,'Snow.Drift')
    m=np.stack([p,(p+q)/2,q]); nn=np.tile([-d[1],d[0]],(3,1)); ribbon(a,m,nn,[(-.07,0),(-.04,.06),(0,.08),(.04,.06),(.07,0)],'Snow.Drift',z0=.985)
def wall(a,p,q):
    p,q=np.array(p),np.array(q); d=q-p; L=np.linalg.norm(d); d/=L; yw=math.atan2(d[1],d[0]); box(a,(*(p+q)/2,.30),(L,.30,.60),'Masonry.Fieldstone',yw); m=p+d*np.linspace(0,L,5)[:,None]; nn=np.tile([-d[1],d[0]],(5,1)); ribbon(a,m,nn,[(-.20,-.03),(-.17,.10),(-.06,.17),(.07,.16),(.17,.09),(.20,-.03)],'Snow.Drift',.8+.4*rng.random(5),.60)
def hedge(a,p,q,sd):
    if KX['hedge']: d=np.array(q)-np.array(p); m=(np.array(p)+np.array(q))/2; return put_inst('kit:hedge',m[0],m[1],math.atan2(d[1],d[0]),np.linalg.norm(d)*1.02/KX['hedge'][0],.02)
    p,q=np.array(p),np.array(q); L=np.linalg.norm(q-p); n=max(2,int(L/.62)); 
    for k in range(n): c=p+(q-p)*(k+.5)/n; r=.38+.07*math.sin(sd+k*2.3); shrub(a,c[0],c[1],r,sd+k)
def boat(a,x,y,yaw,sd):
    if KX['boat']: return put_inst('kit:boat',x,y,yaw+(0 if KX['boat'][0]>KX['boat'][1] else math.pi/2),4.0/max(KX['boat'][:2]),-1.80)
    c,s=math.cos(yaw),math.sin(yaw); R=np.array([[c,-s,0],[s,c,0],[0,0,1]]); t=np.linspace(-1,1,11); w=.62*np.sqrt(np.clip(1-np.abs(t)**2.6,0,1)); sh=.42+.20*t*t; b=Acc(); rows=[]
    for wi,zi in((.35,0),(.8,.22),(1.,1.)): rows.append(np.stack([np.r_[t*1.9*(.82+.18*zi)],w*wi,sh*zi],1))
    for e in(-1,1):
        Q=np.stack(rows,1).copy(); Q[:,:,1]*=e; tu=np.gradient(Q,axis=0); tv=np.gradient(Q,axis=1); N=np.cross(tu,tv); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9; N*=np.sign((N[...,1:2]*e).sum()+1e-9); i,j=np.meshgrid(np.arange(10),np.arange(2),indexing='ij'); q=(i*3+j).ravel(); b.add(Q.reshape(-1,3),N.reshape(-1,3),m_(('Paint.Cranberry','Wood.PaintedTeal','Wood.Chestnut')[sd%3]),np.concatenate([np.stack([q,q+3,q+4],1),np.stack([q,q+4,q+1],1)]))
        g=np.stack([t*1.9,w*e],1); [tube(b,(*g[k],sh[k]),(*g[k+1],sh[k+1]),.035,'Wood.Chestnut',4) for k in range(10)]
    T=np.stack([t*1.8,0*t],1); P=[]; hh=.36+.13*(1-t*t)+.03*np.sin(t*7+sd)
    Q=np.stack([np.stack([t*1.85,w*u*.96,hh-.10*abs(u)+.10*t*t],1) for u in(-1,-.5,0,.5,1)],1); tu=np.gradient(Q,axis=0); tv=np.gradient(Q,axis=1); N=np.cross(tu,tv); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9; i,j=np.meshgrid(np.arange(10),np.arange(4),indexing='ij'); q=(i*5+j).ravel(); b.add(Q.reshape(-1,3),N.reshape(-1,3)*np.where(N.reshape(-1,3)[:,2:]<0,-1,1),m_('Snow.Drift'),np.concatenate([np.stack([q,q+5,q+6],1),np.stack([q,q+6,q+1],1)]))
    P,N,M,I=b.mesh(); a.add((R@P.T).T+[x,y,-1.58],(R@N.T).T,M,I)
# ================= sân nhà
K={}; kit=lambda y:K.setdefault(int((y-Y0)//CH),Acc()); cnt={}
def C_(k): cnt[k]=cnt.get(k,0)+1
for (p,q,w,d) in paths:      # lối đi đắp bờ hai bên
    if d>110: continue
    L=np.linalg.norm(q-p); n=max(3,int(L/.8)+1); t=np.linspace(0,1,n); P=p+(q-p)*t[:,None]; f=(q-p)/L; nr=np.tile([-f[1],f[0]],(n,1)); a=kit(p[1]); jit=.75+.5*vn(P[:,0]*1.3,P[:,1]*1.3,3); e=sm(np.minimum(t*L/.7,(1-t)*L/.7+.15)); ribbon(a,P,nr,[(-w,0),(w,0)],'Road.SnowCompacted',z0=.105)
    for s in(-1,1): ribbon(a,P,nr*s,[(w-.10,.05),(w+.04,.24),(w+.24,.36),(w+.52,.30),(w+.95,.08)],'Snow.Drift',jit*e+.05,.045)
houses.sort(key=lambda h:h[5]); lamps0=[]
for a in A.values():
    if 'antern' in a['n'] and a['ni']>50: lamps0+=[(m[0,3],m[1,3]) for m in inst(a['id'])]
LT=cKDTree(np.array(lamps0))
for hi_,(id,q,M,lo,hi,d,hpx) in enumerate(houses):
    if d>95: continue
    r=np.random.default_rng(id*977+q); f=M[:2,:2]@np.array([0,-1.]); sc=np.linalg.norm(f); f/=sc; u=np.array([-f[1],f[0]]); c=M[:2,:2]@np.array([(lo[0]+hi[0])/2,lo[1]])+M[:2,3]; hw=(hi[0]-lo[0])/2*sc; dep=(hi[1]-lo[1])*sc; a=kit(c[1]); big='SRC' in A[id]['n']; yw=math.atan2(f[1],f[0])
    for e in(-1,1):          # hai bụi cây phủ tuyết cạnh cửa, đèn lối đi
        p=c+u*e*(1.25+(.9 if big else 0))+f*.75
        if r.random()<.72 and free(*p,.35): shrub(a,*p,.36+.12*r.random(),r.random()*9); take(*p,.4); C_('bụi cây')
        p=c+u*e*(1.12+(.85 if big else 0))+f*2.6
        if d<70 and r.random()<.5 and free(*p,.12) and camok(*p,1): lantern(a,*p); take(*p,.2); C_('đèn lối')
    if d<75 and r.random()<.38:      # củi tựa hông nhà
        e=r.choice([-1,1]); p=c-f*(dep*(.35+.3*r.random()))+u*e*(hw+.75)
        if free(*p,.6): woodpile(a,*p,math.atan2(f[1],f[0])+.001,q); take(*p,.9); C_('đống củi')
    if d<80 and r.random()<.30:
        p=c+f*(2.2+2*r.random())+u*r.choice([-1,1])*(2.3+2*r.random())
        if free(*p,.7) and camok(*p,2): snowman(a,*p,yw,.85+.3*r.random(),q); take(*p,.8); C_('người tuyết')
    if d<60 and r.random()<.25:
        p=c+f*(1.3+r.random())+u*r.choice([-1,1])*(2.+r.random())
        if free(*p,.6): (sled(a,*p,r.random()*6) if r.random()<.6 else barrel(a,*p)); take(*p,.6); C_('xe trượt / thùng')
    # hàng rào trước nhà, sát vỉa hè, chừa lối cửa
    ty=r.random(); L=None
    for s in np.arange(1.2,11,.25):
        if at(G,*(c+f*s)) in(2,3): L=s; break
    if L and L>2.6 and ty<.72 and not big:
        W=hw+1.6+1.5*r.random(); o=c+f*(L-1.15); ts=ty/.72
        for e in(-1,1):
            z=1.15
            while z+2.1<=W+.4:
                p1,p2=o+u*e*z,o+u*e*(z+2.1); mid=(p1+p2)/2
                if all(free(*(p1+(p2-p1)*t),.22) for t in(.05,.35,.65,.95)) and camok(*mid,1.2): (picket if ts<.42 else wall if ts<.66 else (lambda a,x,y:hedge(a,x,y,q)))(a,p1,p2); take(*mid,1.0); C_('hàng rào' if ts<.42 else 'tường đá' if ts<.66 else 'dậu thông')
                z+=2.1
# ================= từng khúc 128 m: mặt tuyết, bờ tuyết, bó vỉa, lan can
for ci in range(int(WY/CH)+1):
    y0=Y0+ci*CH; y1=y0+CH; w=DN[max(0,int(y0-Y0)):int(y1-Y0)]
    if not (w<230).any(): continue
    a=kit((y0+y1)/2); g=Acc(); i0,i1=max(0,int((y0-12-Y0)*S)),min(G.shape[0],int((y1+12-Y0)*S)); GG=G[i0:i1]; OO=OCC[i0:i1]; PP=PATH[i0:i1]
    dE=cv2.distanceTransform((GG==1).astype('u1'),cv2.DIST_L2,5)/S; dH=cv2.distanceTransform(((OO!=2)&(OO!=1)&(OO!=3)).astype('u1'),cv2.DIST_L2,5)/S; dP=cv2.distanceTransform((PP==0).astype('u1'),cv2.DIST_L2,5)/S
    loc=lambda R,x,y:R[np.clip(((y-Y0)*S).astype(int)-i0,0,R.shape[0]-1),np.clip(((x-X0)*S).astype(int),0,R.shape[1]-1)]
    def H(x,y):
        e=loc(dE,x,y); h=.06+.20*vn(x/6.5,y/6.5,1)+.16*vn(x/2.7,y/2.7,2)*vn(x/15,y/15,5)+.30*vn(x/23,y/23,4)**2; dh=loc(dH,x,y); h=h+.34*np.exp(-dh/1.0)*(.5+vn(x/3,y/3,6)); h*=sm((e-.3)/2.4)*.88+.12; pd=loc(dP,x,y); h*=sm((pd-.35)/1.5)*.95+.03; v_=dn(x,y); h*=1-sm((v_-190)/50); return np.where(e<=0,-.06,h)
    for r_,lo_,hi_ in((1.,0,48),(2.,48,120),(4.,120,240)):
        # ô lưới 4 m làm đơn vị chọn mức → không chồng nhau
        bx=np.arange(X0,X0+WX,4.); by=np.arange(y0,y1,4.); BX,BY=np.meshgrid(bx,by); q=v['dn']; mn=np.minimum.reduce([dn(BX+dx,BY+dy) for dx in(0,2,3.9) for dy in(0,2,3.9)]); sel=(mn>=lo_)&(mn<hi_)
        if not sel.any(): continue
        n=int(4/r_); ox,oy=BX[sel],BY[sel]; k=np.arange(n)*r_; cx=(ox[:,None,None]+k[None,:,None]+np.zeros((1,1,n))).ravel(); cy=(oy[:,None,None]+k[None,None,:]+np.zeros((1,n,1))).ravel()
        q4=np.stack([loc(dE,cx+dx*r_,cy+dy*r_) for dx,dy in((0,0),(1,0),(1,1),(0,1))]); inside=np.stack([loc(OO,cx+dx*r_,cy+dy*r_)==2 for dx,dy in((0,0),(1,0),(1,1),(0,1))]).all(0); kp=(q4.max(0)>.55)&~inside&(np.stack([loc(GG,cx+dx*r_,cy+dy*r_)==4 for dx,dy in((0,0),(1,0),(1,1),(0,1))]).sum(0)==0); cx,cy=cx[kp],cy[kp]
        key=np.concatenate([np.stack([cx+dx*r_,cy+dy*r_],1) for dx,dy in((0,0),(1,0),(1,1),(0,1))]); U,inv=np.unique(np.round(key*4).astype('i8'),axis=0,return_inverse=True); inv=inv.ravel(); U=U/4.; m=len(cx); z=H(U[:,0],U[:,1]); e=.6; nx=H(U[:,0]-e,U[:,1])-H(U[:,0]+e,U[:,1]); ny=H(U[:,0],U[:,1]-e)-H(U[:,0],U[:,1]+e); N=np.stack([nx*1.7,ny*1.7,np.full(len(U),2*e)],1); N/=np.linalg.norm(N,axis=1,keepdims=True); i=np.arange(m); g.add(np.c_[U,z],N,m_('Snow.Drift'),np.concatenate([np.stack([inv[i],inv[i+m],inv[i+2*m]],1),np.stack([inv[i],inv[i+2*m],inv[i+3*m]],1)]))
    # bờ tuyết dọn mép vỉa hè
    for P,nr in lines(lambda i0,i1:G[i0:i1]==1,y0,y1,1.25):
        k=(P[:,1]>=y0-.7)&(P[:,1]<y1+.7)&(dn(P[:,0],P[:,1])<105)&(loc(dP,P[:,0],P[:,1])>.7)&(~np.isin(at(OCC,P[:,0],P[:,1]),(1,2,3)))
        for s,e in runs(k):
            Q=P[s:e]; n=len(Q); amp=(.35+1.0*vn(Q[:,0]/3.1,Q[:,1]/3.1,8)**1.3)*np.minimum(1,np.minimum(np.arange(n)+.35,n-.65-np.arange(n))/1.5); ribbon(a,Q,-nr[s:e],[(-.34,.0),(-.16,.17),(.10,.33),(.42,.36),(.85,.22),(1.35,.04)],'Snow.Drift',amp,.05)
    # bó vỉa đá giữa lòng đường và vỉa hè
    for P,nr in lines(lambda i0,i1:(G[i0:i1]==3),y0,y1,2.5):
        o=P+nr*.5; k=(P[:,1]>=y0-1.3)&(P[:,1]<y1+1.3)&(dn(P[:,0],P[:,1])<115)&(at(G,o[:,0],o[:,1])==2)&(at(G,P[:,0]-nr[:,0]*2,P[:,1]-nr[:,1]*2)==3)
        for s,e in runs(k,2): strip_hard(a,P[s:e],nr[s:e],-.05,.17,.02,.145,'Masonry.QuayStone','Paving.FrostedGranite')
    # vệt bánh xe chạy song song mép đường, đứt quãng tự nhiên
    dR=cv2.distanceTransform((GG==3).astype('u1'),cv2.DIST_L2,5)/S; j0,j1=int((y0-Y0)*S)-i0,int((y1-Y0)*S)-i0
    for off in(1.7,2.95,4.6,5.85):
        for c in contour_generator(z=cv2.GaussianBlur(dR,(0,0),3)).lines(off):
            P=(c+.5)/S+[X0,i0/S+Y0]; dd=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
            if dd[-1]<8: continue
            t=np.arange(0,dd[-1],1.6); P=np.stack([np.interp(t,dd,P[:,0]),np.interp(t,dd,P[:,1])],1); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9; N2=np.stack([T[:,1],-T[:,0]],1); P=P+N2*(vn(P[:,0]/9,P[:,1]/9,30)-.5)[:,None]*.7
            k=(P[:,1]>=y0-.8)&(P[:,1]<y1+.8)&(dn(P[:,0],P[:,1])<135)&(vn(P[:,0]/14,P[:,1]/14,31+int(off))>.46)&(loc(dR,P[:,0],P[:,1])>.9)&(at(OCC,P[:,0],P[:,1])==0)
            for s,e in runs(k,4):
                n=e-s; w=.13*np.minimum(1,np.minimum(np.arange(n)+.2,n-.8-np.arange(n))/4)+.02; Q=P[s:e]; M=N2[s:e]; R=np.stack([np.c_[Q-M*w[:,None],np.full(n,.083)],np.c_[Q+M*w[:,None],np.full(n,.083)]],1); b=np.arange(n-1)*2; a.add(R.reshape(-1,3),np.tile([0,0,1.],(2*n,1)),m_('Road.WheelTracks'),np.concatenate([np.stack([b,b+2,b+3],1),np.stack([b,b+3,b+1],1)])); C_('vệt bánh')
    # đống tuyết xe ủi dồn ở góc phố
    for P,nr in lines(lambda i0,i1:G[i0:i1]==1,y0,y1,1.,14.):
        T=np.gradient(P,axis=0); an=np.unwrap(np.arctan2(T[:,1],T[:,0])); m=4; cu=np.zeros(len(P)); cu[m:-m]=np.abs(an[2*m:]-an[:-2*m]); last=-99
        for i in np.argsort(-cu)[:40]:
            if cu[i]<.9: break
            x,y=P[i]-nr[i]*1.5; 
            if y0<=y<y1 and dn(x,y)<120 and free(x,y,1.0) and camok(x,y,1.2):
                r_=.8+.7*rng.random(); [blob(a,(x+rng.normal()*r_*.6,y+rng.normal()*r_*.6,.02),(r_*q_,r_*q_*.9,r_*q_*.62),'Snow.Drift',9,4,.14,rng.random()*9,0) for q_ in(1,.62,.45)]; take(x,y,2.2); C_('đống tuyết')
    # kè sông: gờ đá + tuyết + lan can sắt
    bank=lambda i0,i1:np.isin(G[i0:i1],(4,5))
    br=cv2.dilate(((GG==3)).astype('u1'),np.ones((3,3),'u1')); wa=cv2.distanceTransform((~np.isin(GG,(4,5))).astype('u1'),cv2.DIST_L2,5)/S
    for P,nr in lines(bank,y0,y1,.6,8.):
        o=P+nr*.9; k=(P[:,1]>=y0-.35)&(P[:,1]<y1+.35)&(dn(P[:,0],P[:,1])<150)&np.isin(at(G,o[:,0],o[:,1]),(1,2))&(at(G,P[:,0]+nr[:,0]*.35,P[:,1]+nr[:,1]*.35)!=3)&(~np.isin(at(OCC,o[:,0],o[:,1]),(1,2,3)))
        for s,e in runs(k,5):
            Q,n_=P[s:e],nr[s:e]; strip_hard(a,Q[::2],n_[::2],-.05,.45,.0,.20,'Masonry.Limestone'); am=.6+.6*vn(Q[::2][:,0]/2.3,Q[::2][:,1]/2.3,9); ribbon(a,Q[::2],n_[::2],[(-.05,-.01),(.0,.06),(.17,.10),(.36,.07),(.45,-.01)],'Snow.Drift',am,.20)
            R=Q+n_*.20; stp=4; ix=np.arange(0,len(R),stp); 
            for z in(.62,1.10): 
                for p,q_ in zip(ix[:-1],ix[1:]): tube(a,(*R[p],z+.18),(*R[q_],z+.18),.026 if z>1 else .018,'Metal.WroughtIron',4)
            if len(ix)>1: ribbon(a,R[ix],n_[ix],[(-.045,0),(-.025,.045),(.025,.045),(.045,0)],'Snow.Drift',.7+.6*vn(R[ix][:,0],R[ix][:,1],11),1.305)
            for m,p in enumerate(ix):
                if m%4==0: lathe(a,(*R[p],.2),[(.075,0),(.075,.08),(.042,.12),(.042,1.10),(.07,1.14),(.07,1.2)],'Metal.WroughtIron',6); blob(a,(*R[p],1.40),(.085,.085,.08),'Snow.Drift',6,4,0,0,-.2)
                else: tube(a,(*R[p],.2),(*R[p],1.28),.016,'Metal.WroughtIron',4)
            cnt['m lan can']=cnt.get('m lan can',0)+len(Q)*.6
            # đèn khí mọc theo nhịp, thuyền neo, dây đèn
            sL=None
            for p in range(12,len(Q)-6,8):
                x,y=Q[p]+n_[p]*1.15; dd,_=LT.query([x,y]); 
                if dd>13 and all(math.hypot(x-l[0],y-l[1])>20 for l in lampsNew) and at(OCC,x,y)==0 and at(G,x,y) in(1,2) and dn(x,y)<140 and camok(x,y,4.8,4): lampsNew.append((x,y)); put_inst('Gas lantern',x,y,0,1.32); take(x,y,.5); C_('đèn kè')
            for p in range(20,len(Q)-20,55):
                if rng.random()<.55 and dn(*Q[p])<120:
                    x,y=Q[p]-n_[p]*(3.1+.5*rng.random()); 
                    if at(G,x,y)==4 and at(G,x-n_[p][0]*1.2,y-n_[p][1]*1.2)==4: boat(a,x,y,math.atan2(n_[p][0],-n_[p][1])+rng.normal()*.07,int(rng.integers(9))); C_('thuyền neo')
    if g.n: stats[ci]=[sum(len(i) for i in g.I)]; np.savez(f'{OUT}/chunk_{ci}_land.npz',**dict(zip('PNMI',g.mesh())))
# ================= mặt hồ: vệt giày trượt + mảng tuyết mỏng gió dồn
ice=np.argwhere(G[::8,::8]==6)/S*8+[Y0,X0]; ice=ice[(ice[:,0]>2280)&(ice[:,0]<2580)]
if len(ice):
    for k in range(420):
        y,x=ice[rng.integers(len(ice))]; 
        if dn(x,y)>150: continue
        a=kit(y); R_=4+16*rng.random()**2; a0=rng.random()*6.28; L_=.5+1.6*rng.random(); n=9; th=a0+np.linspace(0,L_,n); Q=np.stack([x+R_*(np.cos(th)-math.cos(a0)),y+R_*(np.sin(th)-math.sin(a0))],1)
        if (at(G,Q[:,0],Q[:,1])!=6).any() or (at(OCC,Q[:,0],Q[:,1])>0).any(): continue
        M=np.stack([np.cos(th),np.sin(th)],1); w=(.035+.05*rng.random())*np.sin(np.linspace(.12,3.02,n)); R=np.stack([np.c_[Q-M*w[:,None],np.full(n,-.838)],np.c_[Q+M*w[:,None],np.full(n,-.838)]],1); b=np.arange(n-1)*2; a.add(R.reshape(-1,3),np.tile([0,0,1.],(2*n,1)),m_('Snow.Drift'),np.concatenate([np.stack([b,b+2,b+3],1),np.stack([b,b+3,b+1],1)])); C_('vệt trượt')
    for k in range(90):
        y,x=ice[rng.integers(len(ice))]; r_=1.6+5*rng.random()**2
        if dn(x,y)<170 and at(G,x+r_*1.6,y)==6 and at(G,x-r_*1.6,y)==6 and at(G,x,y+r_)==6 and at(G,x,y-r_)==6 and at(OCC,x,y)==0: blob(kit(y),(x,y,-.86),(r_*1.5,r_*.7,.10+.02*r_),'Snow.Drift',14,4,.22,rng.random()*9,0); C_('mảng tuyết hồ')
# ================= khoảng tuyết trống lớn: cụm thông, bụi, ghế
big=(((OCC==0)&(G==1)&(PATH==0)&(TAKEN==0))).astype('u1'); dt=cv2.distanceTransform(cv2.resize(big,None,fx=.5,fy=.5,interpolation=cv2.INTER_NEAREST),cv2.DIST_L2,5)/2
ys,xs=np.nonzero((dt>2.6)); w=dn(xs/2+X0,ys/2+Y0); k=w<120; xs,ys=xs[k]/2+X0,ys[k]/2+Y0; o=rng.permutation(len(xs)); T=[]; 
for i in o[:60000]:
    x,y=xs[i],ys[i]; dd=float(dn(x,y)); e=dt[int((y-Y0)*2),int((x-X0)*2)]; clus=vn(np.float64(x/19),np.float64(y/19),21)
    if clus<.50: continue
    if not free(x,y,1.5) : continue
    if any(abs(x-a_)<r_ and abs(y-b_)<r_ and math.hypot(x-a_,y-b_)<r_ for a_,b_,r_ in T[-4000:]): continue
    if not camok(x,y,9,8): continue
    s=.62+.75*rng.random()*min(1,e/5); T.append((x,y,3.8 if clus>.68 else 7.5)); put_inst('Spruce 0%d'%rng.integers(8),x,y,rng.random()*6.28,s); take(x,y,1.0); C_('thông')
    if rng.random()<.5 and dd<80:
        q=(x+1.7*math.cos(i),y+1.7*math.sin(i)); 
        if free(*q,.4): shrub(kit(y),*q,.34+.2*rng.random(),i%50); take(*q,.4); C_('bụi cây')
# ================= dây bóng đèn nối các cột đèn kè (đèn treo thật sự nối phố)
AL=np.array(lamps0+lampsNew); wet=cv2.distanceTransform((~np.isin(G,(4,5,6))).astype('u1')[::2,::2],cv2.DIST_L2,5)/2
nearw=np.array([wet[int(np.clip((y-Y0)*2,0,wet.shape[0]-1)),int(np.clip((x-X0)*2,0,wet.shape[1]-1))]<6.5 and dn(x,y)<170 for x,y in AL]); B=AL[nearw]; BT=cKDTree(B); done=set()
for i,p in enumerate(B):
    ds,js=BT.query(p,4)
    for d_,j in zip(ds[1:],js[1:]):
        if not(7<d_<27) or (min(i,j),max(i,j)) in done or sum(i in e for e in done)>=2 or sum(j in e for e in done)>=2: continue
        L=np.linspace(0,1,24)[:,None]; M=p+(B[j]-p)*L; 
        if np.isin(at(G,M[:,0],M[:,1]),(4,6)).any() or np.isin(at(OCC,M[:,0],M[:,1]),(1,2)).any(): continue
        done.add((min(i,j),max(i,j))); sag=.035*d_+.25; n=int(d_/.62); a=kit(p[1]); z=lambda t:4.05-4*sag*t*(1-t); pts=[(*(p+(B[j]-p)*t),z(t)) for t in np.linspace(0,1,9)]; [tube(a,pts[k],pts[k+1],.014,'Metal.WroughtIron',3) for k in range(8)]; bulbs+=[(*(p+(B[j]-p)*t),z(t)-.07,0) for t in (np.arange(n)+.5)/n]; C_('dây đèn')
tk=0
for ci,a in K.items():
    if a.n: np.savez(f'{OUT}/chunk_{ci}_kit.npz',**dict(zip('PNMI',a.mesh()))); t=sum(len(i) for i in a.I); tk+=t; stats.setdefault(ci,[0]).append(t)
np.array(bulbs,'f4').tofile(OUT+'/bulbs.f32'); json.dump(add,open(OUT+'/street_add.json','w'),separators=(',',':'))
# lan can liền mạch thay các mảnh hàng rào tuyết rời trên bờ kè
f2={k:list(v) for k,v in fix.items()}; wd=cv2.distanceTransform((~np.isin(G,(4,5))).astype('u1')[::2,::2],cv2.DIST_L2,5)/2; nr=0
for a in A.values():
    if 'snow fence' in a['n']:
        for q,M in enumerate(inst(a['id'])):
            x,y=M[0,3],M[1,3]
            if X0<x<X0+WX and Y0<y<Y0+WY and M[:,:3].any() and wd[int((y-Y0)*2),int((x-X0)*2)]<3.2 and dn(x,y)<150: f2.setdefault(str(a['id']),[]); f2[str(a['id'])]=[e for e in f2[str(a['id'])] if e[0]!=q]+[[q,None]]; nr+=1
json.dump(f2,open(OUT+'/fix2.json','w'),separators=(',',':')); print('thay',nr,'mảnh hàng rào rời')
print('nhà',len(houses),'lối',len(paths),{k:round(v) for k,v in cnt.items()},'bóng',len(bulbs)); print('tam giác: tuyết',sum(v[0] for v in stats.values()),'đồ',tk); print(stats)
