"""Nướng lại light.webp sau khi dời vật + thêm đèn: python3 relight.py <worldDump> <street.json> <out.webp> [maps.npz]
Cùng công thức bake_maps.py (R vũng ấm, G bóng trăng, B che trời) nhưng đọc từ gói đang chạy."""
import sys,json,numpy as np,scipy.ndimage as nd
from PIL import Image
D,SJ,OUT=sys.argv[1]+'/',sys.argv[2],sys.argv[3]; me=json.load(open(D+'meta.json')); MM=me['materials']; J=json.load(open(SJ)); X0,Y0,W,H=-480,-200,960,4400; rng=np.random.default_rng(1)
top=np.zeros((H,W),'f4'); warm=np.zeros((H,W),'f4'); water=np.zeros((H,W),'u1')
ES=np.array([(m['es'] if ('Glass' in m['n'] or 'Light' in m['n']) else 0) for m in MM]); WT=np.array(['Water' in m['n'] or 'Ice' in m['n'] for m in MM])
def acc(tri,mat,Xs,dens):
    e1,e2=tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]; ar=.5*np.linalg.norm(np.cross(e1,e2),axis=1); n=np.clip(np.ceil(ar*dens),1,4000).astype(int); k=np.repeat(np.arange(len(tri)),n); u,v=rng.random(len(k)),rng.random(len(k)); f=u+v>1; u[f]=1-u[f]; v[f]=1-v[f]; p=tri[k,0]+e1[k]*u[:,None]+e2[k]*v[:,None]; a=(ar/n)[k]; m=mat[k]; es=ES[m]; wt=WT[m]
    for q in Xs:
        if not q[:,:3].any(): continue
        w=p@q[:,:3].T+q[:,3]; ix=np.floor(w[:,0]-X0).astype(int); iy=np.floor(w[:,1]-Y0).astype(int); ok=(ix>=0)&(iy>=0)&(ix<W)&(iy<H)
        if not ok.any(): continue
        ix,iy,zz=ix[ok],iy[ok],w[ok,2]; np.maximum.at(top,(iy,ix),zz); s=es[ok]>0
        if s.any(): np.add.at(warm,(iy[s],ix[s]),es[ok][s]*a[ok][s]*np.clip(1.2-zz[s]/30,.15,1))
        if wt.any(): water[iy[wt[ok]],ix[wt[ok]]]=1
for a in me['assets']:
    if a['k']=='far': continue
    P=np.fromfile(f"{D}{a['id']}.P.f32",'f4').reshape(-1,3); M=np.fromfile(f"{D}{a['id']}.M.u8",'u1'); I=np.fromfile(f"{D}{a['id']}.I.u32",'u4').reshape(-1,3); X=np.fromfile(f"{D}{a['id']}.X.f32",'f4').reshape(-1,3,4).copy()
    for q,p in J['fix'].get(str(a['id']),[]):
        if p is None: X[q][:,:3]=0
        else: X[q][:2,3]=p
    L=J['add'].get(a['n'],[]); 
    if L: X=np.concatenate([X,np.array([[[np.cos(w)*s,-np.sin(w)*s,0,x],[np.sin(w)*s,np.cos(w)*s,0,y],[0,0,s,z]] for x,y,z,w,s in L],'f4')])
    acc(P[I].astype('f8'),M[I[:,0]],X,3. if a['big'] else 6.)
if len(sys.argv)>4: np.savez_compressed(sys.argv[4],top=top,warm=warm,water=water,meta=np.array([X0,Y0,W,H]))
L=np.array([-0.679,-0.462,0.571]); L/=np.linalg.norm(L); t2=nd.maximum_filter(top,3); sh=np.zeros_like(top); hl=np.hypot(L[0],L[1]); tan=L[2]/hl; ux,uy=L[0]/hl,L[1]/hl
for d in range(1,60): np.maximum(sh,nd.shift(t2,(-uy*d,-ux*d),order=1,mode='constant')-d*tan,out=sh)
sh=nd.gaussian_filter(np.clip(sh,0,50),.7); ao=nd.gaussian_filter(np.minimum(top,40),7); w=nd.gaussian_filter(warm,2.2)+nd.gaussian_filter(warm,7)*2.2+nd.gaussian_filter(warm,22)*2.; w=np.sqrt(np.clip(w/9.,0,1)); im=np.stack([w*255,sh/50*255,ao/50*255],-1).round().astype('u1')[::-1]
old=np.array(Image.open(OUT).convert('RGB')).astype(int); print('lệch so với bản cũ (R,G,B)',np.abs(old-im).mean((0,1)).round(2),'TB cũ',old.mean((0,1)).round(1),'mới',im.mean((0,1)).round(1)); Image.fromarray(im).save(OUT,quality=92,method=6)
