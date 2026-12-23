"""Dept 01C: kiểm + sửa chân đế mọi vật máy quay nhìn thấy.
python3 placement.py <worldDump> <scanDir> <gbuf/log.json> <out fix.json>
Luật: nhà không trên nước / lòng đường / đè nhà khác; đồ nhỏ không nằm trong nhà, trong nước, giữa đường; cây không mọc xuyên nhà. Sửa = dời tới chỗ hợp lệ gần nhất, không có chỗ thì bỏ. Cụm gian chợ đi cùng nhau."""
import sys,json,math,numpy as np,cv2
D,SC,LOG,OUT=sys.argv[1:5]; D+='/'; me=json.load(open(D+'meta.json')); A=me['assets']; byid={a['id']:a for a in A}; mats=[m['n'] for m in me['materials']]
S=4; X0,Y0,WX,WY=-480,-200,960,4400; Wd,Hd=WX*S,WY*S
def mesh(i): return np.fromfile(f'{D}{i}.P.f32','f4').reshape(-1,3),np.fromfile(f'{D}{i}.M.u8','u1'),np.fromfile(f'{D}{i}.I.u32','u4').reshape(-1,3)
f=lambda p:np.round((np.asarray(p)-[X0,Y0])*S*16).astype('i4')
# ---- nền: 1 tuyết 2 lát đá 3 đường 4 nước 5 bờ kè 6 băng hồ
G=np.zeros((Hd,Wd),'u1'); code=lambda n:4 if n.startswith('Water') else 6 if n.startswith('Ice') else 3 if n.startswith('Road') else 5 if 'QuayStone' in n else 1 if 'Snow' in n else 2
for g in (70,97,72,71):
    P,M,I=mesh(g); X=np.fromfile(f'{D}{g}.X.f32','f4').reshape(-1,3,4)
    for x in X:
        Q=(x[:,:3]@P.T).T+x[:,3]; T=Q[I]
        for t,m in zip(T,M[I[:,0]]):
            if t[:,0].max()<X0 or t[:,0].min()>X0+WX or t[:,1].max()<Y0 or t[:,1].min()>Y0+WY: continue
            cv2.fillPoly(G,[f(t[:,:2])],3 if g==71 else code(mats[m]),cv2.LINE_8,4)
for a in A:       # sân trượt là một vật riêng, không nằm trong lưới nền
    if 'rink' in a['n'].lower() and not a['big']:
        P,M,I=mesh(a['id']); hu=cv2.convexHull(P[:,:2].astype('f4'))[:,0]
        for x in np.fromfile(f"{D}{a['id']}.X.f32",'f4').reshape(-1,3,4): cv2.fillPoly(G,[f((x[:2,:2]@hu.T).T+x[:2,3])],6,cv2.LINE_8,4)
np.save(SC+'/ground.npy',G)
def kind(a):
    n=a['n']
    if a['big'] or a['k']=='far' or 'baubles' in n or 'Fir bough' in n: return None
    if 'Spruce' in n: return 'tree'
    if n.startswith(('Chalet 0','Chalet 1','Chalet 2','Chalet 3','INSTANCES')): return 'house'
    if n.startswith('SRC') and any(k in n for k in ('emporium','hotel','guildhall','inn','department','Nordic')): return 'grand'
    if n.startswith('Chalet shell'): return 'stall'
    if n.startswith(('Stocked display','Lettering','Crates')): return 'mate'
    if n.startswith(('Market booth','Festival chalet')) or 'pushcart' in n or 'cafe table' in n: return 'stallet'
    if 'avenue swag' in n: return 'swag'
    if 'lantern' in n.lower() and a['ni']>50: return 'lamp'
    if 'winter garden' in n: return 'yard'
    if a['ni']>=50: return 'prop'
    return 'mark'
HULL={}; ZT={}
for a in A:
    k=a['k2']=kind(a)
    if k is None: continue
    P,M,I=mesh(a['id']); lo=P[P[:,2]<P[:,2].min()+2.6]; HULL[a['id']]=cv2.convexHull(lo[:,:2].astype('f4'))[:,0]; ZT[a['id']]=float(P[:,2].max())
vis={}; 
for id,q,px,h,fr,d,shot,t in json.load(open(SC+'/inst.json')): vis[(id,q)]=(px,h,shot,d)
X={a['id']:np.fromfile(f"{D}{a['id']}.X.f32",'f4').reshape(-1,3,4).copy() for a in A if a['k2']}; O={k:v.copy() for k,v in X.items()}
hullW=lambda id,M:(M[:2,:2]@HULL[id].T).T+M[:2,3]
def ras(poly):
    p=f(poly); a=np.maximum(p.min(0)//16-1,0); b=np.minimum(p.max(0)//16+2,[Wd,Hd]); 
    if (b<=a).any(): return None
    m=np.zeros((b[1]-a[1],b[0]-a[0]),'u1'); cv2.fillPoly(m,[p-a*16],1,cv2.LINE_8,4); return (slice(a[1],b[1]),slice(a[0],b[0])),m.astype(bool)
occ=np.zeros((Hd,Wd),'u1')           # 1 mốc 2 nhà 3 gian chợ 4 đồ 5 cây
L=json.load(open(LOG))['rows']; CAM=np.array([r['p'] for r in L])
BIGK=('house','grand')
def bad(id,M,k):
    """trả về lý do | None"""
    if k=='swag':
        c=M[:2,:2]@np.array([[-7.4,7.4],[0,0]])+M[:2,3:4]
        for q in c.T:
            i,j=int((q[1]-Y0)*S),int((q[0]-X0)*S)
            if not(2<i<Hd-2 and 2<j<Wd-2): return None
            if G[i,j] in(4,): return 'cột trên nước'
            if occ[i,j]==2: return 'cột trong nhà'
        return None
    h=hullW(id,M)
    if k=='tree': c=h.mean(0); h=c+(h-c)*.45
    r=ras(h)
    if r is None: return None
    s,m=r; n=max(1,m.sum()); g=G[s][m]; o=occ[s][m]; w=(g==4).sum()/n; rd=(g==3).sum()/n; q=(g==5).sum()/n
    if w>.02 and k!='mark': return 'trên nước'
    if k!='mark' and (g==6).sum()/n>.03: return 'trên mặt băng'
    if k in BIGK:
        if q>.03: return 'lấn bờ kè'
        if rd>.04: return 'lấn lòng đường'
        if ((o>0)&(o<4)).sum()/n>.012: return 'đè công trình khác'
    elif k in('stall','stallet','yard'):
        if rd>.25 and k!='stallet': return 'giữa đường'
        if ((o==2)|((o==1)&(k!='stallet'))|(o==3)).sum()/n>.03: return 'đè công trình khác'
    elif k in('lamp','prop'):
        if rd>.35: return 'giữa đường'
        if ((o==2)|(o==3)).sum()/n>.12: return 'nằm trong nhà'
    elif k=='tree':
        if rd>.2: return 'giữa đường'
        if ((o>0)&(o<4)).sum()/n>.06: return 'xuyên nhà'
    return None
def put(id,M,k):
    if k=='swag': return
    h=hullW(id,M)
    if k=='tree': c=h.mean(0); h=c+(h-c)*.45
    r=ras(h)
    if r is None: return
    v={'mark':1,'house':2,'grand':2,'stall':3,'stallet':3,'yard':4,'lamp':4,'prop':4,'tree':5}[k]; s,m=r; t=occ[s]; t[m&(t==0)]=v
# ---- cụm gian chợ
mates={}; ml=[(a['id'],i) for a in A if a['k2']=='mate' for i in range(len(X[a['id']]))]; mp=np.array([O[i][q][:2,3] for i,q in ml]); used=set()
from scipy.spatial import cKDTree
sh=[(a['id'],i) for a in A if a['k2']=='stall' for i in range(len(X[a['id']]))]; st=cKDTree(np.array([O[i][q][:2,3] for i,q in sh]))
for (i,q),d,j in zip(ml,*st.query(mp)): 
    if d<3.5: mates.setdefault(sh[j],[]).append((i,q))
clr=lambda c,r,top:not any((np.hypot(CAM[:,0]-c[0],CAM[:,1]-c[1])<r+1.5)&(CAM[:,2]<top+1.5))
order=['mark','grand','house','stall','stallet','swag','lamp','prop','yard','tree']; R={'grand':34,'house':16,'stall':22,'stallet':14,'swag':10,'lamp':6,'prop':10,'yard':14,'tree':7}
rep=[]; fix={}; near=lambda id,q:(id,q) in vis
for k in order:
    todo=[]
    for a in A:
        if a['k2']!=k: continue
        for q,M in enumerate(X[a['id']]):
            if not(X0-20<M[0,3]<X0+WX+20 and Y0-20<M[1,3]<Y0+WY+20): continue
            seen=near(a['id'],q); 
            if k=='mark': put(a['id'],M,k); continue
            if not seen: put(a['id'],M,k); continue          # ngoài tầm máy quay: giữ nguyên
            todo.append((-vis[(a['id'],q)][1],a['id'],q))
    todo.sort(); late=[]
    for v,id,q in todo:
        w=bad(id,X[id][q],k)
        if w is None: put(id,X[id][q],k)
        else: late.append((v,id,q,w))
    for v,id,q,w in late:
        M0=X[id][q]; r=np.abs(hullW(id,M0)-M0[:2,3]).max(); best=None; step=1. if k in BIGK+('stall',) else .5
        for rad in np.arange(step,R[k]+.1,step):
            c=[]
            for th in np.arange(0,2*math.pi,max(.12,step/rad)):
                M=M0.copy(); M[0,3]+=rad*math.cos(th); M[1,3]+=rad*math.sin(th)
                if bad(id,M,k) is None and (k in('swag','tree','lamp','prop') or clr(M[:2,3],r,ZT[id])): c.append(M)
            if c: best=c[0]; break
        sc=vis[(id,q)]
        if best is None: X[id][q][:,:3]=0; act='bỏ'
        else:
            X[id][q]=best; put(id,best,k); act='dời %.1f m'%rad
        for i2,q2 in mates.get((id,q),[]):
            if best is None: X[i2][q2][:,:3]=0
            else: X[i2][q2][:2,3]+=best[:2,3]-M0[:2,3]
        rep.append([k,byid[id]['n'],q,round(float(M0[0,3]),1),round(float(M0[1,3]),1),w,act,round(sc[1]),sc[2]])
for id in X:
    ch=np.nonzero(np.abs(X[id]-O[id]).max((1,2))>1e-4)[0]
    if len(ch): fix[id]=[[int(q),None if not X[id][q][:,:3].any() else [round(float(X[id][q][0,3]),3),round(float(X[id][q][1,3]),3)]] for q in ch]
json.dump(fix,open(OUT,'w'),separators=(',',':')); np.save(SC+'/occ.npy',occ)
import csv,collections; csv.writer(open(SC+'/placement.csv','w')).writerows([['loại','lưới','số','x','y','lỗi','sửa','cao_px','cảnh rõ nhất']]+rep)
print(len(rep),'lỗi chân đế trong vùng nhìn thấy'); print(collections.Counter((r[0],r[5],r[6][:3]) for r in rep).most_common())
