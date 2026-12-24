"""Dept 01A: gộp G-buffer dọc máy quay → kiểm kê vùng nhìn thấy.
python3 env_scan.py <gbufDir> <worldDump> <outDir>
Ra: vis.npz (mặt đất nhìn thấy 1 m/ô: tổng điểm ảnh, số khung, khoảng cách gần nhất, vật liệu), inst.json (mỗi thực thể: điểm ảnh lớn nhất, chiều cao chiếu, số khung, khoảng cách), zf.json (ứng viên tranh chấp độ sâu), frames.csv (tỉ lệ tuyết trống mỗi khung)"""
import sys,json,gzip,numpy as np
from scipy.spatial import cKDTree
G,WD,OUT=sys.argv[1:4]; L=json.load(open(G+'/log.json')); W,H=L['W'],L['H']; names={v:k for k,v in L['names'].items()}; me=json.load(open(WD+'/meta.json')); mats=[m['n'] for m in me['materials']]; aid={a['n']:a for a in me['assets']}
SC=(1080/H)**2                       # điểm ảnh quy về 1080p
X0,Y0,NX,NY=-480,-200,960,4400
px=np.zeros((NY,NX),'f4'); fr=np.zeros((NY,NX),'u2'); dn=np.full((NY,NX),9e9,'f4'); mt=np.zeros((NY,NX),'u1'); near=np.zeros((NY,NX),'f4')
KT={}; BB={}
for a in me['assets']:
    if a['big']: continue
    X=np.fromfile(f"{WD}/{a['id']}.X.f32",'f4').reshape(-1,3,4); P=np.fromfile(f"{WD}/{a['id']}.P.f32",'f4').reshape(-1,3); c=(P.min(0)+P.max(0))/2
    C=np.einsum('nij,j->ni',X[:,:,:3],c)+X[:,:,3]; KT[a['id']]=cKDTree(C); BB[a['id']]=(P.min(0),P.max(0),X)
inst={}; zf={}; rows=[]
for r in L['rows']:
    u=np.frombuffer(gzip.open(f"{G}/{r['f']}.gz").read(),'u2').reshape(H,W,5); w=u[...,3]; ok=w>0
    x=u[...,0]/20-600; y=u[...,1]/12-700; z=u[...,2]/50-50; a=w>>6; m=w&63; nz=(u[...,4]&0x7fff)/200*2-1; q=u[...,4]>>15
    cam=np.array(r['p']); d=np.sqrt((x-cam[0])**2+(y-cam[1])**2+(z-cam[2])**2)
    g=ok&(z<.35)&(z>-2)&(np.abs(nz)>.8); i=((y-Y0)).astype(int); j=((x-X0)).astype(int); g&=(i>=0)&(i<NY)&(j>=0)&(j<NX)
    np.add.at(px,(i[g],j[g]),SC); k=np.unique(i[g]*NX+j[g]); fr.ravel()[k]+=1; np.minimum.at(dn,(i[g],j[g]),d[g]); mt[i[g],j[g]]=m[g]+1
    nm=np.array([bool(t.startswith(('Snow','Road.Snow'))) for t in mats]+[False]*20); snow=g&nm[m]
    rows.append((r['t'],r['shot'],float(ok.mean()),float(g.mean()),float((snow&(d<150)).mean()),float((snow&(d<60)).mean())))
    for A in np.unique(a[ok]):
        n=names.get(int(A)); e=aid.get(n)
        if e is None or e['big']: continue
        s=ok&(a==A); pts=np.stack([x[s],y[s],z[s]],1); dd=d[s]; vv=np.nonzero(s)[0]; _,ii=KT[e['id']].query(pts)
        o=np.argsort(ii,kind='stable'); ii=ii[o]; dd=dd[o]; vv=vv[o]; U,st,ct=np.unique(ii,return_index=True,return_counts=True)
        mind=np.minimum.reduceat(dd,st); hi=np.maximum.reduceat(vv,st)-np.minimum.reduceat(vv,st)+1
        for q0,c0,d0,h0 in zip(U,ct,mind,hi):
            K=(e['id'],int(q0)); v=inst.get(K)
            if v is None: inst[K]=[float(c0*SC),float(h0*1080/H),1,float(d0),r['shot'],r['t']]
            else:
                v[2]+=1; v[3]=min(v[3],float(d0)); v[1]=max(v[1],float(h0*1080/H))
                if c0*SC>v[0]: v[0]=float(c0*SC); v[4]=r['shot']; v[5]=r['t']
    s=q>0
    if s.any():
        for A,M,xx,yy,zz,dd in zip(a[s],m[s],x[s],y[s],z[s],d[s]):
            K=(names.get(int(A)),mats[M] if M<len(mats) else '?'); v=zf.setdefault(K,[0,9e9,{}]); v[0]+=1; v[1]=min(v[1],float(dd)); v[2][r['shot']]=v[2].get(r['shot'],0)+1
np.savez_compressed(OUT+'/vis.npz',px=px,fr=fr,dn=dn,mt=mt,meta=[X0,Y0,NX,NY]); json.dump([[*k,*v] for k,v in inst.items()],open(OUT+'/inst.json','w'))
json.dump(sorted([[*k,v[0],v[1],v[2]] for k,v in zf.items()],key=lambda t:-t[2]),open(OUT+'/zf.json','w'),ensure_ascii=False)
open(OUT+'/frames.csv','w').write('t,shot,geo,ground,snow150,snow60\n'+'\n'.join(','.join(str(round(c,4)) if isinstance(c,float) else c for c in r) for r in rows)); print(len(inst),'thực thể nhìn thấy',len(rows),'khung')
