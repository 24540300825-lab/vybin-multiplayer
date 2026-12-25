"""Màu trung tính cho đồ AI tạo: gỡ sáng / tối vẽ sẵn trong texture (đèn trong game lo phần đó). Chia theo nhóm chất liệu (sắc độ), rồi kéo độ sáng từng nhóm về mức chung của nhóm (phần tối bị kéo mạnh hơn).
flat(col N×3 RGB 0-255, keep) : keep = phần biến thiên sáng tối giữ lại (0 = phẳng hẳn, 1 = nguyên)"""
import numpy as np,cv2
def flat(col,keep=.35,k=5):
    c=np.clip(col,0,255).astype('f4'); lab=cv2.cvtColor((c/255)[None],cv2.COLOR_RGB2Lab)[0]; r=np.random.default_rng(1).permutation(len(c))[:40000]; hsv=cv2.cvtColor((c/255)[None],cv2.COLOR_RGB2HSV)[0]
    snow=(hsv[:,1]<.22)&(hsv[:,2]>.45); h=np.radians(hsv[:,0]); f=np.c_[np.cos(h)*70,np.sin(h)*70].astype('f4'); f[hsv[:,1]<.22]=0; f=np.c_[f,snow*140.].astype('f4')
    _,_,ce=cv2.kmeans(f[r],k,None,(3,30,.1),3,cv2.KMEANS_PP_CENTERS)
    lab_=np.arange(k); w=np.bincount(np.argmin(((f[r][:,None]-ce[None])**2).sum(2),1),minlength=k)
    for a in np.argsort(w):          # sắc độ gần nhau là cùng một chất liệu → nhập vào nhóm lớn
        d=np.linalg.norm(ce-ce[a],axis=1); d[(w<=w[a])]=1e9; b=int(d.argmin())
        if d[b]<34: lab_[a]=b
    for _ in range(k): lab_=lab_[lab_]
    g=lab_[np.argmin(((f[:,None]-ce[None])**2).sum(2),1)]; out=c.copy()
    for i in range(k):
        m=g==i
        if m.sum()<20: continue
        md=np.percentile(lab[m,0],72); d=lab[m,0]-md; L=md+np.where(d<0,d*keep*.6,d*keep); ab=lab[m,1:]; amd=np.median(ab[d>-4],0); q=np.c_[L,amd+(ab-amd)*(.4+.6*keep)].astype('f4'); out[m]=cv2.cvtColor(q[None],cv2.COLOR_Lab2RGB)[0]*255
    return out.clip(0,255)
