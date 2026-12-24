"""Bảng cảnh gốc từ máy quay runtime. python3 g0_manifest.py cam.json path.json out.csv"""
import json,sys,csv,numpy as np
C=json.load(open(sys.argv[1]))['rows']
P=json.load(open(sys.argv[2]));pr=np.array(P['rows']);ip=lambda t:pr[min(len(pr)-2,int(t*60)),:3]*(1-(t*60)%1)+pr[min(len(pr)-1,int(t*60)+1),:3]*((t*60)%1)
base={'roof':0,'city':P['len']['roof'],'land':P['len']['roof']+P['len']['city']}
S={};
for r in C: S.setdefault((r[0],r[2]),[]).append(r)
def world(r):
    if r[0]=='city': p=ip(r[1]); return np.array([p[0]+r[4]-r[10],p[1]-(r[6]-r[12]),p[2]+r[5]-r[11]])
    return np.array([r[4],-r[6],r[5]])
def rigw(r):
    if r[0]=='city': return ip(r[1])
    return np.array([r[10],-r[12],r[11]])
rows=[];prev=None
sh={c['id']:c for k in P['sheet'] for c in P['sheet'][k]}
for (seg,id),L in S.items():
    if id not in sh: continue
    c=sh[id];W=np.array([world(r) for r in L]);G=np.array([rigw(r) for r in L]);D=np.array([[r[7],-r[9],r[8]] for r in L]);t=np.array([r[1] for r in L]);dt=np.diff(t);ok=dt>1e-3
    v=np.linalg.norm(np.diff(W,axis=0),axis=1)[ok]/dt[ok] if len(L)>2 else np.array([0]);gv=np.diff(G,axis=0)[ok]/dt[ok][:,None] if len(L)>2 else np.zeros((1,3))
    right=np.cross(D[len(D)//2],[0,0,1]);right/=np.linalg.norm(right)+1e-9;sx=float(gv.mean(0)@right);dist=np.linalg.norm(W-G,axis=1);ang=np.degrees(np.arccos(np.clip((D[1:]*D[:-1]).sum(1),-1,1)))[ok]/dt[ok] if len(L)>2 else np.array([0])
    f0=base[seg]+c['t0'];rows.append([id,c['name'],seg,round(f0,3),round(f0+c['dur'],3),int(round(f0*24)),int(round((f0+c['dur'])*24))-1,L[0][3],L[-1][3],round(dist[0],1),round(dist[-1],1),round(float(np.abs(gv).max() if len(gv) else 0),1),round(float(v.max()),1),round(float(ang.max()),1),'phải' if sx>1 else 'trái' if sx<-1 else 'sâu/đứng',*[round(float(x),1) for x in W[0]],*[round(float(x),1) for x in W[-1]],L[0][15],c['phase']])
H='shot,tên,map,t0,t1,frame0,frame1,fov0,fov1,cự ly đầu,cự ly cuối,v xe max,v máy max,độ/s máy max,hướng xe trên hình,cx0,cy0,cz0,cx1,cy1,cz1,near,pha'.split(',')
csv.writer(open(sys.argv[3],'w')).writerows([H]+rows)
for r in rows: print(*r[:15],sep='\t')
flip=[(a[0],b[0]) for a,b in zip(rows,rows[1:]) if {a[14],b[14]}=={'phải','trái'} and a[2]==b[2]]; print('ĐẢO HƯỚNG:',flip)
