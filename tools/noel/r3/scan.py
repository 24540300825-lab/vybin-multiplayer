"""Quét MỌI khung gốc 24 fps: khung đen bệt, cháy trắng, nhảy sáng, nhấp nháy từng khung (ứng viên z-fight). python3 scan.py frames_dir shots.csv out.csv"""
import cv2,sys,glob,csv,numpy as np
from multiprocessing import Pool
F=sorted(glob.glob(sys.argv[1]+'/*.jpg')); sh=[r for r in csv.DictReader(open(sys.argv[2]))]; cut={int(r['frame0']) for r in sh}
def sid(i):
    for r in sh:
        if int(r['frame0'])<=i<=int(r['frame1']): return r['shot']
    return '?'
def g(i): return cv2.cvtColor(cv2.resize(cv2.imread(F[i]),(640,360),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
def work(a):
    o=[]; x=[g(max(0,a[0]-1)),g(a[0])]
    for i in range(*a):
        c=g(min(len(F)-1,i+1)); p,q=x; r=q.astype('i2'); d1=r-p; d2=r-c; f=np.where((np.abs(d1)>14)&(np.abs(d2)>14)&(np.sign(d1)==np.sign(d2)),1.,0.); b=cv2.boxFilter(f.astype('f4'),-1,(32,18))[9::18,16::32]; k=np.unravel_index(b.argmax(),b.shape)
        o.append((i,round(float(q.mean()),1),round(float((q<8).mean()*100),1),round(float((q>=250).mean()*100),2),round(float(np.abs(d1).mean()),2),round(float(f.mean()*100),2),round(float(b.max()),2),int(k[1]*32+16)*2,int(k[0]*18+9)*2)); x=[q,c]
    return o
if __name__=='__main__':
    n=len(F); s=160
    with Pool(2) as P: R=sum(P.map(work,[(a,min(n,a+s)) for a in range(0,n,s)]),[])
    w=csv.writer(open(sys.argv[3],'w')); w.writerow('frame,shot,sáng TB,%đen bệt,%cháy trắng,khác khung trước,%nhấp nháy,đỉnh vùng nhấp nháy,x,y'.split(',')); [w.writerow([r[0],sid(r[0]),*r[1:]]) for r in R]
    A=np.array([r[1:] for r in R]); T=np.array([sid(r[0]) for r in R]); edge=np.array([any(abs(r[0]-c)<2 for c in cut) for r in R])
    print('shot  sáng  %đen  %cháy  nháy95  đỉnh vùng (khung,x,y)')
    for z in dict.fromkeys(T):
        m=(T==z)&~edge
        if m.sum()<2: continue
        i=np.where(m)[0]; j=i[A[i,5].argmax()]; print(z,A[m,0].mean().round(1),A[m,1].mean().round(1),A[m,2].mean().round(2),np.percentile(A[m,4],95).round(2),A[j,5],(j,int(A[j,6]),int(A[j,7])))
    J=[(int(i),T[i]) for i in np.where((A[:,3]>12)&~edge)[0]]; print('nhảy hình trong cảnh:',J[:40])
