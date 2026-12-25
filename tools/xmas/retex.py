"""Nâng texture cho món ĐÃ DUYỆT: lưới + UV + màu tổng thể giữ nguyên, chỉ thêm chi tiết mịn nướng lại từ bản gốc 2K–4K.
python3 retex.py <món.npz> <gốc.glb> <ra (không đuôi)> <px> [vai=<mm sợi>: phủ vân dệt lên phần vải] [trơn: bỏ kẻ ô nhoè, vải một màu] [tham số tripo_prop…]
màu mới = màu cũ phóng to + phần tần số cao của bản nướng mới (tính trong từng mảnh UV nên không viền tối)"""
import sys,os,subprocess,numpy as np,cv2
Z,S,O,PX,*X=sys.argv[1:]; PX=int(PX); VAI=next((float(a[4:]) for a in X if a[:4]=='vai='),0); TRON='trơn' in X; TUYET='tuyết' in X; X=[a for a in X if a[:4]!='vai=' and a not in('trơn','tuyết')]
t=O+'__t.npz'; r=subprocess.run(['python3',os.path.dirname(os.path.abspath(__file__))+'/tripo_prop.py',S,t,'0,0,0','9',str(PX),'mesh='+Z,'keep=1',*X],capture_output=True,text=True)
if r.returncode: print('LỖI',O,r.stderr[-300:]); sys.exit(1)
z=np.load(Z); U=z['U'][:,:2].astype(float); I=z['I'].astype(int); P=z['P'].astype(float); M=np.zeros((PX,PX),'u1'); [cv2.fillConvexPoly(M,np.round((U[q]*PX-.5)*16).astype('i4'),1,cv2.LINE_8,4) for q in I]; M=M.astype('f4')
b=Z[:-4]; rd=lambda p:cv2.imread(p).astype('f4'); up=lambda a:cv2.resize(a,(PX,PX),interpolation=cv2.INTER_CUBIC); old=rd(b+'_c.png'); k=old.shape[0]; sg=max(.8,PX/k*.75)
def low(a,s=sg): w=cv2.GaussianBlur(M,(0,0),s); return cv2.GaussianBlur(a*M[...,None],(0,0),s)/np.maximum(w,1e-3)[...,None]
def spread(a):      # loang giá trị trong mảnh ra ngoài mép 10 điểm ảnh
    m=M.copy(); a=a*M[...,None]
    for _ in range(10): w=cv2.blur(m,(3,3)); nw=(m==0)&(w>0); s=cv2.blur(a*m[...,None],(3,3)); a[nw]=s[nw]/w[nw][:,None]; m[nw]=1
    return a
new=rd(t[:-4]+'_c.png'); lp=low(new); hi=(new-lp).clip(-60,60)*M[...,None]; u=up(old); g=(u.mean(2,keepdims=True)+12)/(lp.mean(2,keepdims=True)+12); hi=hi*np.clip(g,.5,1.6); hi=hi*np.clip((232-u.min(2,keepdims=True))/40,0,1) if TUYET else hi
n=rd(t[:-4]+'_n.png'); nr=rd(t[:-4]+'_r.png'); R=up(rd(b+'_r.png'))+spread((nr-low(nr))*[0,1,0]); ex=''
if VAI:
    e=lambda A:np.linalg.norm(np.cross(A[I[:,1]]-A[I[:,0]],A[I[:,2]]-A[I[:,0]]) if A.shape[1]==3 else np.c_[(A[I[:,1]]-A[I[:,0]])[:,0]*(A[I[:,2]]-A[I[:,0]])[:,1]-(A[I[:,1]]-A[I[:,0]])[:,1]*(A[I[:,2]]-A[I[:,0]])[:,0]],axis=1).sum()
    mpx=(e(P)/e(U))**.5/PX*1000; w=max(VAI/mpx,3.2); y,x=np.mgrid[:PX,:PX].astype('f4'); a_,b_=x/w*np.pi,y/w*np.pi; ck=np.sign(np.sin(a_)*np.sin(b_)); h=np.where(ck>0,np.abs(np.sin(a_))**.6,np.abs(np.sin(b_))**.6); rg=np.random.default_rng(2); nz=cv2.GaussianBlur(rg.normal(0,1,(PX,PX)).astype('f4'),(0,0),1.2); nz/=nz.std(); bl=cv2.GaussianBlur(rg.normal(0,1,(PX,PX)).astype('f4'),(0,0),18); bl/=bl.std(); h=h*.8+nz*.10
    ub=u.clip(1,255); wood=(ub[...,2]>ub[...,0]*1.9)&(ub[...,2]>ub[...,1]*1.3) if TRON else np.zeros((PX,PX),bool); f=cv2.GaussianBlur(((M>0)&~wood).astype('f4'),(0,0),1.5)[...,None]
    if TRON: q=(M>0)&~wood; mean=u[q].mean(0); L=low(u,PX/28).mean(2,keepdims=True); L=L/L[q].mean(); u=u*(1-f)+mean*(1+(L-1)*.35)*f; hi=hi*(1-f*.9)
    u=u*(1+f*((h-h.mean())[...,None]*.16+bl[...,None]*.018)); gx,gy=cv2.Sobel(h,-1,1,0,ksize=3),cv2.Sobel(h,-1,0,1,ksize=3); n[...,2:3]-=f*gx[...,None]*13; n[...,1:2]+=f*gy[...,None]*13; ex=f' · sợi {VAI} mm = {w:.1f} px, {mpx:.2f} mm/px'
c=u+spread(hi)*1.1
[cv2.imwrite(f'{O}_{q}.png',a.clip(0,255).astype('u1')) for q,a in zip('cnr',(c,n,R))]; [os.remove(t[:-4]+e) for e in('.npz','_c.png','_n.png','_r.png')]; print(os.path.basename(O),[l for l in r.stdout.split('\n') if 'KHỚP' in l],'chi tiết %.1f'%np.abs(hi).mean()+ex)
