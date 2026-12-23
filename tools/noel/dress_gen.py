"""Đặt đạo cụ theo cảnh (Round 2 tr. 16): python3 dress_gen.py cams.json rig.json maps.npz ../../src/features/noel/dress.js
Mỗi món có chân chạm đất thật (z = 0,1), kiểm chỗ trống theo bản đồ mái, kiểm khoảng hở với tuyến bay và mọi máy quay. Không đạt → tự dời / bỏ và in lý do."""
import sys, json, math, numpy as np
CAM=json.load(open(sys.argv[1])); RIG=json.load(open(sys.argv[2])); z=np.load(sys.argv[3]); top=z['top']; wat=z['water']; X0,Y0,W,H=[int(v) for v in z['meta']]
C={}; 
for r,g in zip(CAM,RIG): C.setdefault(r[0],[]).append((np.array(r[2:5]),np.array(r[5:8]),np.array(g[:3]),g[3]))
P=np.array([g[:3] for g in RIG]); PC=np.array([r[2:5] for r in CAM])
def hh(x,y,r=1):
    i,j=int(y-Y0),int(x-X0); return float(top[max(0,i-r):i+r+1,max(0,j-r):j+r+1].max()) if 3<i<H-4 and 3<j<W-4 else 0
def water(x,y): i,j=int(y-Y0),int(x-X0); return bool(wat[i,j]) if 0<=i<H and 0<=j<W else False
OUT={}; LAMPS=[]; taken=[]
def put(a,x,y,yaw,sx,sy=None,sz=None,half=(1,1,4),tag='',zz=.1,lamps=(),onice=False,force=False,sag=None):
    sy=sy or sx; sz=sz or sx; r=max(half[0]*sx,half[1]*sy); hgt=half[2]*sz
    if not force:
        if hh(x,y,max(1,int(r*.6)))>1.6: print('  bỏ',tag,a,'vướng nhà',round(hh(x,y,max(1,int(r*.6))),1)); return False
        if water(x,y) and not onice: print('  bỏ',tag,a,'rơi xuống nước'); return False
    d=np.hypot(P[:,0]-x,P[:,1]-y); k=d<r+3.2
    if sag is None and k.any() and (P[k,2]-.6-hgt<2.2).any(): print('  bỏ',tag,a,'sát tuyến bay'); return False
    e=np.hypot(PC[:,0]-x,PC[:,1]-y); k=e<r+.55
    if sag is None and k.any() and (PC[k,2]-hgt<.5).any(): print('  bỏ',tag,a,'chạm máy quay'); return False
    OUT.setdefault(a,[]).append([round(v,3) for v in (x,y,zz,yaw,sx,sy,sz)]); c,s=math.cos(yaw),math.sin(yaw)
    for lx,ly,lz,w in lamps: LAMPS.append([round(x+c*lx*sx-s*ly*sy,2),round(y+s*lx*sx+c*ly*sy,2),round(lz*sz,2),w])
    print('  đặt',tag,a[:34],round(x,1),round(y,1),'cao',round(hgt,1)); return True
DL='SRC • double lantern with wreath'; GL='Gas lantern'; SW='SRC • evergreen avenue swag'
DLH=(.9,.3,4.4); DLL=((-.65,0,3.5,.55),(.65,0,3.5,.55)); GLH=(.4,.4,3.4); GLL=((0,0,3.0,.7),)
def cam(id,u): L=C[id]; return L[min(len(L)-1,int(u*len(L)))]
def ray(id,u,d,rx,**k):
    p,l,_,_=cam(id,u); f=l-p; e=f[2]/np.hypot(f[0],f[1]); f=f[:2]/np.hypot(f[0],f[1]); r=np.array([f[1],-f[0]]); return p[:2]+f*d+r*rx, math.atan2(-f[0],f[1]), p[2], e
def fg(id,u,a,half,d,rx,elev,lamps=(),yaw=0.,smin=.5,smax=2.4,tries=(0,.8,-.8,1.6,-1.6,2.6,-2.6),**k):
    """đỉnh món đồ nằm ở góc elev (độ) so với đường ngang máy"""
    for dd in (0,1.2,-1.2,2.5):
        for t in tries:
            (x,y),yw,zc,_=ray(id,u,d+dd,rx+t); hgt=zc+math.hypot(d+dd,rx+t)*math.tan(math.radians(elev)); s=hgt/half[2]
            if not smin<=s<=smax: continue
            if hh(x,y,max(1,int(max(half[:2])*s*.6)))>1.6 or (water(x,y) and not k.get('onice')): continue
            if put(a,x,y,yw+yaw,s,half=half,tag=id,lamps=lamps,**k): return True
    print('  !! không đặt được',id,a); return False
# ---- cổng dây thông bắc qua kênh: dẫn đường, tạo nhịp vụt qua; điểm võng thấp nhất cao hơn mũ người lái ≥ 2,6 m
def arch(yq,sx=1.75,sz=2.30,lift=0,cx=None):
    k=int(np.abs(P[:,1]-yq).argmin()); x,y,h=P[k]; yaw=-RIG[k][3]; c,s=math.cos(yaw),math.sin(yaw); best=None
    for off in np.arange(-5,5.1,.5):
        for w in (sx,sx+.12,sx-.12,sx+.25):
            q=[(x+c*(off+e*7.4*w),y+s*(off+e*7.4*w)) for e in(-1,1)]; bad=sum(hh(*v,1)>1.6 or water(*v) for v in q)
            sc=bad*100+abs(off)+abs(w-sx)*4
            if best is None or sc<best[0]: best=(sc,off,w)
    if best[0]>=100: print('  bỏ cổng',yq,'cột vướng'); return
    _,off,w=best; low=5.9*sz; need=h+2.45
    if low<need+.35: sz=(need+.9)/5.9; low=5.9*sz
    put(SW,x+c*off,y+s*off,yaw,w,1.3,sz,half=(7.8,.4,8.2),tag='cổng',force=True,sag=low,lamps=((-5,0,7.2,.35),(0,0,6.4,.55),(5,0,7.2,.35)))
for y in (1118,1168,1222,1262,1300,1352,1400,1448,1492,1540): arch(y)
exec(open(sys.argv[5]).read()) if len(sys.argv)>5 else None
json_=json.dumps(OUT,ensure_ascii=False,separators=(',',':')).replace('],[','],\n[') 
open(sys.argv[4],'w').write('// ĐẠO CỤ THEO CẢNH (Round 2) — sinh bởi tools/noel/dress_gen.py + dress_spec.py: thêm bản sao lưới có sẵn của thành phố, chân chạm đất, đã kiểm khoảng hở với tuyến bay + máy quay.\n// [x, y, z, yaw, sx, sy, sz] (B, mét). LAMPS = [x, y, z, độ sáng] vũng đèn thật đi cùng cột đèn.\nexport const DRESS = '+json_+';\nexport const LAMPS = '+json.dumps(LAMPS)+';\n')
print('tổng',sum(map(len,OUT.values())),'món ·',len(LAMPS),'đèn')
