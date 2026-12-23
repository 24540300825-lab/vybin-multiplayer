"""Bảng tuyến bay theo nút (bible 03D): python3 route_csv.py samples.json maps.npz out.csv"""
import json,sys,csv,numpy as np
j=json.load(open(sys.argv[1]));S=np.array([[*r[:8]] for r in j['samples']],float);id=[r[8] for r in j['samples']];z=np.load(sys.argv[2]);top=z['top'];X0,Y0,W,H=z['meta']
N={'CITY_ENTRY':('S04A','S04D'),'RIVER_REVEAL':('S05A','S05B'),'WIND':('S05C','S06D'),'RIVER':('S07A','S08C'),'GIFT':('S08E','S10C'),'PARK_DARK_DISTRICT':('S11A','S12E'),'AVENUE':('S13A','S13D'),'FESTIVAL':('S13E','S16A'),'RETURN':('S16B','S16C')}
o=[id.index(a) for a,_ in N.values()]+[len(S)]; w=csv.writer(open(sys.argv[3],'w')); w.writerow('nút,cảnh,t0,t1,x0,y0,z0,x1,y1,z1,v nhỏ nhất,v TB,v lớn nhất,bán kính cong nhỏ nhất (m),hở mái nhỏ nhất (m)'.split(','))
k=np.ones(11)/11; P=S[:,1:4]; Q=np.stack([np.convolve(np.pad(P[:,c],5,mode="reflect",reflect_type="odd"),k,"valid") for c in range(3)],1); d1=np.gradient(Q,.1,axis=0); d1=np.stack([np.convolve(np.pad(d1[:,c],5,mode="edge"),k,"valid") for c in range(3)],1); d2=np.gradient(d1,.1,axis=0); sp=np.linalg.norm(d1,axis=1); K=np.linalg.norm(np.cross(d1,d2),axis=1)/np.maximum(sp,1)**3
yy,xx=np.mgrid[-6:7,-6:7];disc=xx**2+yy**2<=35
def cl(p):
    ix,iy=int(p[0]-X0),int(p[1]-Y0)
    return 99 if iy<6 or iy>=H-7 else float(np.where(disc,p[2]-.6-top[iy-6:iy+7,ix-6:ix+7],99).min())
C=np.array([cl(p) for p in P])
for (n,(a,b)),i in zip(N.items(),range(len(N))):
    s=slice(o[i],o[i+1]); r=[n,f'{a}–{b}',S[s][0,0],S[s][-1,0],*P[s][0].round(1),*P[s][-1].round(1),S[s][:,4].min(),round(S[s][:,4].mean(),1),S[s][:,4].max(),round(1/max(K[s].max(),1e-4)),round(C[s].min(),1)]; w.writerow(r); print(*r,sep=' | ')
print('tốc độ thấp nhất cả chuyến',S[5:,4].min(),'· nhảy hướng lớn nhất °/s',round(np.abs(np.diff(np.unwrap(np.radians(S[:,5])))).max()/.1*57.3,1))
