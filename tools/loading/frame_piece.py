# Góc khung Noel: nhánh thông THẬT của cổng vườn (WG_02: kim, lá, quả, đèn) duỗi thẳng rồi uốn lại theo gờ khung → liền mạch, bám khung, thon dần ở hai đầu. Nơ = nơ thật (WG_10) buộc đúng góc.
from drv import *; import cv2,numpy as np; from paper import paper,sft,hx,grain; from shots import K
import sys; TH=sys.argv[1] if len(sys.argv)>1 else None; OUTD='sp_'+TH if TH else 'sp'
Q=1.25; PPM=176
def shot(pg,nodes,ppm):
    r=pg.evaluate('s=>shot(s)',dict(parts=[dict(asset=K,nodes=nodes)],ppm=ppm*Q*2,pitch=0,max=8000)); A,N,D=[cv2.imdecode(np.frombuffer(base64.b64decode(x.split(',')[1]),np.uint8),-1) for x in r['out']]
    im,_=paper(A,N,D,'frame',r['ppm'],r['d'],out=.5,shadow=False,theme=TH); im=im.astype(np.float32); im[...,:3]*=im[...,3:]/255; return im,r
with sync_playwright() as p:
    b,pg=page(p); pg.wait_for_function('window.ready'); G='WG_02_Winter_Gateway__L0_'
    arch,r=shot(pg,[G+str(i) for i in (4,5,6,7,8)],PPM); leaf,rl=shot(pg,[G+'5'],PPM); bow,_=shot(pg,['WG_10_Illuminated_Reindeer__L0_9'],PPM*1.45)
k=PPM*Q; X=lambda x:(x-r['x'])*k; Y=lambda y:arch.shape[0]-(y-r['y'])*k
# trục cổng: 2 chân thẳng + nửa vòng tròn, đo từ khối lá
al=leaf[...,3]>128; hh=al.shape[0]; row=al[int(hh*.80):int(hh*.95)]; xs=np.where(row.any(0))[0]; w=al.shape[1]; L=xs[xs<w/2].mean()/k+rl['x']; Rr=xs[xs>w/2].mean()/k+rl['x']; R=(Rr-L)/2; cx=(L+Rr)/2; ty=np.where(al[:,int(w*.47):int(w*.53)].any(1))[0]; ty=ty[ty<hh*.3].mean(); top=rl['y']+(hh-ty)/k; cy=top-R; y0=rl['y']+.12; leg=cy-y0; TOT=2*leg+np.pi*R; print('trục cổng',L,Rr,'R',R,'cy',cy,'dài',TOT)
def src(s):
    s=np.asarray(s); a=np.clip((s-leg)/R,0,np.pi); x=np.where(s<leg,cx-R,np.where(s>leg+np.pi*R,cx+R,cx-R*np.cos(a))); y=np.where(s<leg,y0+s,np.where(s>leg+np.pi*R,cy-(s-leg-np.pi*R),cy+R*np.sin(a)))
    nx=np.where(s<leg,-1,np.where(s>leg+np.pi*R,1,-np.cos(a))); ny=np.where((s<leg)|(s>leg+np.pi*R),0,np.sin(a)); return x,y,nx,ny
def bend(path,W,Hh,s0,ends,thick):
    # path: điểm dày (px chuẩn); ends: chiều dài thon ở 2 đầu
    P=np.array(path,np.float32); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; n=int(d[-1]); t=np.linspace(0,d[-1],n); P=np.c_[np.interp(t,d,P[:,0]),np.interp(t,d,P[:,1])]; T=np.gradient(P,axis=0); T/=np.hypot(*T.T)[:,None]
    e=np.minimum(np.clip(t/ends[0],0,1),np.clip((t[-1]-t)/ends[1],0,1)); c=thick*(.20+.80*np.sin(e*np.pi/2)**.9); ss=s0+np.r_[0,np.cumsum(1/c[1:])]*(t[1]-t[0])/PPM; print('dùng',ss[0],ss[-1])
    h,w=int(Hh*Q),int(W*Q); yy,xx=np.mgrid[0:h,0:w].astype(np.float32); xx=xx/Q; yy=yy/Q; best=np.full((h,w),1e9,np.float32); idx=np.zeros((h,w),np.int32)
    for i in range(0,n,1):
        x,y=P[i]; x0,x1,y0_,y1=[int(v*Q) for v in (max(0,x-60),min(W,x+60),max(0,y-60),min(Hh,y+60))]; q=(xx[y0_:y1,x0:x1]-x)**2+(yy[y0_:y1,x0:x1]-y)**2; m=q<best[y0_:y1,x0:x1]; best[y0_:y1,x0:x1][m]=q[m]; idx[y0_:y1,x0:x1][m]=i
    dx,dy=xx-P[idx,0],yy-P[idx,1]; al_=dx*T[idx,0]+dy*T[idx,1]; nn=dx*T[idx,1]-dy*T[idx,0]   # pháp tuyến hướng ra ngoài khung
    s=ss[idx]+al_/(c[idx]*PPM); m=nn/(c[idx]*PPM); x,y,nx,ny=src(s); mx=X(x+nx*m).astype(np.float32); my=Y(y+ny*m).astype(np.float32); mx[(best>1e8)|(np.abs(m)>.27)|(np.abs(al_)>2.5)]=-99
    return cv2.remap(arch,mx,my,cv2.INTER_LINEAR,borderValue=0)
def over(a,b,x,y):
    h,w=b.shape[:2]; y0,x0=max(0,y),max(0,x); b=b[y0-y:min(h,a.shape[0]-y),x0-x:min(w,a.shape[1]-x)]; r=a[y0:y0+b.shape[0],x0:x0+b.shape[1]]; r[:]=r*(1-b[...,3:]/255)+b
def shadow(im): a=im[...,3]/255; s=cv2.GaussianBlur(sft(a,5,8,0),(0,0),5)*.42*(1-a); im=im.copy(); im[...,:3]+=hx('#3a2412')*s[...,None]; im[...,3]+=s*255; return im
def out(im,f):
    a=np.maximum(im[...,3:]/255,1e-4); o=np.dstack([np.clip(im[...,:3]/a,0,255),np.clip(im[...,3],0,255)]).astype(np.uint8); cv2.imwrite(f'{OUTD}/frame_{f}.png',o); print(f,o.shape)
bez=lambda a,b,c,n=80:[tuple((1-t)**2*np.array(a)+2*t*(1-t)*np.array(b)+t*t*np.array(c)) for t in np.linspace(0,1,n)]
E0=33   # trục nhánh nằm trên gờ khung (mép cửa sổ = 40)
tl=[(x,E0) for x in np.linspace(470,150,60)]+bez((150,E0),(44,44),(E0,150))[1:]+[(E0,y) for y in np.linspace(152,440,60)]
t=shadow(np.zeros((1,1,4),np.float32)); im=bend(tl,500,470,.95,(210,190),1.0)
im=shadow(im); a=-45; h,w=bow.shape[:2]; S=int(np.hypot(h,w))+4; M=cv2.getRotationMatrix2D((w/2,h*.34),45,1); M[:,2]+=[S/2-w/2,S/2-h*.34]; bw=shadow(cv2.warpAffine(bow,M,(S,S),flags=cv2.INTER_LINEAR)); c=int(69*Q); over(im,bw,c-S//2,c-S//2); out(im,'tl')
hb=200; B=hb-(104-0)-0; yb=hb-104+7   # góc dưới trái: gốc ảnh = mép dưới màn hình, bệ cửa sổ cách đáy 104
hb=330; yb=hb-104+6
bl=[(E0,y) for y in np.linspace(20,yb-112,60)]+bez((E0,yb-112),(44,yb-11),(150,yb))[1:]+[(x,yb) for x in np.linspace(152,330,60)]
im=shadow(bend(bl,360,hb,2.1,(150,150),.80)); out(im,'bl')
