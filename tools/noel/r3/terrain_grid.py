"""R3-02: địa hình gốc có hai lớp lưới chồng lên nhau (nguồn các mảnh núi vỡ). Gộp thành một mặt cao độ đều 64 m, làm mượt, thêm gân núi. python3 terrain_grid.py <worldDump> <out .bin>"""
import sys,numpy as np,cv2
D=sys.argv[1]+'/'; P=np.fromfile(D+'terrain.P.f32','f4').reshape(-1,3); I=np.fromfile(D+'terrain.I.u32','u4').reshape(-1,3); G=64.; X0,Y0=-6784.,-4096.; NX,NY=203,257; S=4; W,H=NX*S,NY*S; z=np.zeros((H,W),'f4'); gs=G/S
for t in P[I]:
    a,b,c=t; x0,x1=int((t[:,0].min()-X0)/gs)-1,int((t[:,0].max()-X0)/gs)+2; y0,y1=int((t[:,1].min()-Y0)/gs)-1,int((t[:,1].max()-Y0)/gs)+2; x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,W),min(y1,H)
    if x1<=x0 or y1<=y0: continue
    gx,gy=np.meshgrid(np.arange(x0,x1)*gs+X0,np.arange(y0,y1)*gs+Y0); d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
    if abs(d)<1e-3: continue
    w1=((gx-a[0])*(c[1]-a[1])-(c[0]-a[0])*(gy-a[1]))/d; w2=((b[0]-a[0])*(gy-a[1])-(gx-a[0])*(b[1]-a[1]))/d; w0=1-w1-w2; k=(w0>=-.01)&(w1>=-.01)&(w2>=-.01); v=w0*a[2]+w1*b[2]+w2*c[2]; s=z[y0:y1,x0:x1]; s[k]=np.maximum(s[k],v[k])
flat=z<.5; b1=cv2.GaussianBlur(z,(0,0),4.2); m=np.clip((b1-6)/90,0,1); m=m*m*(3-2*m); z2=z*(1-m)+b1*m; rg=np.random.default_rng(3)
def vn(f,seed):
    r=np.random.default_rng(seed).random((int(H*f/W)+4 if H>W else int(f)+4,int(f)+4)).astype('f4'); return cv2.resize(r,(W,H),interpolation=cv2.INTER_CUBIC)
def ridge(f,seed): return 1-np.abs(vn(f,seed)*2-1)
n=ridge(16,1)*.5+ridge(34,2)*.3+ridge(72,3)*.2; amp=np.clip((b1-60)/500,0,1); z2=z2*(1+(n-.62)*.55*np.clip((b1-60)/250,0,1))+amp*(n-.6)*150; z2=np.where(flat&(b1<3),0,np.maximum(z2,0)); z2=cv2.GaussianBlur(z2,(0,0),1.3)*np.clip(b1/6,0,1); g=z2[::S,::S][:NY,:NX]
# thung lũng thành phố phải phẳng tuyệt đối
xs=np.arange(NX)*G+X0; ys=np.arange(NY)*G+Y0; c=(np.abs(xs)[None]<1250)&((ys>-300)&(ys<4300))[:,None]; print('cao trong thành phố trước khi ép',g[c].max()); g=np.where(c,0,g)
open(sys.argv[2],'wb').write(np.array([X0,Y0,G,NX,NY,0,0,0],'<f4').tobytes()+np.round(g*10).clip(0,32767).astype('<i2').tobytes()); print('đỉnh cao nhất',g.max(),'gốc',z.max())
