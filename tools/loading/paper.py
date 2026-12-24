# Art pass SILHOUETTE ĐƠN SẮC: chỉ lấy HÌNH từ GLB (đường viền, nếp gãy, ranh giới bộ phận). Không giữ màu / vật liệu / texture gốc.
# Mỗi lớp sâu = 1 sắc nâu duy nhất + nét cắt sáng mảnh; càng xa càng nhạt và ít tương phản, hoà vào giấy vàng nâu.
import cv2,numpy as np
import themes as TH
hx=lambda s:np.array([int(s[i:i+2],16) for i in (5,3,1)],np.float32)   # BGR
ROLE={ # khối, mảng sáng rất nhẹ, nét cắt, lỗ sáng (cửa sổ/đèn/màn hình), độ mạnh nét, bóng giấy
 'sky': ('#CFB07C','#D3B582','#DCC193','#DFC596',.55,0),
 'far': ('#B8965F','#BF9E69','#D6B985','#E0C48F',.75,.10),
 'back':('#A5824F','#AD8B59','#C9A973','#D6B680',.75,.14),
 'decor':('#987549','#A6845A','#B9966A','#F0D8A4',.35,.10),
 'board':('#8E6B42','#DDBE88','#D2AE76','#E0C48F',.8,.12),
 'mid': ('#80603D','#8B6A46','#BD9864','#D8B57C',.80,.26),
 'near':('#4B3826','#564230','#91704A','#BD9560',.80,.34),
 'fg':  ('#281B12','#302117','#584029','#7E5D39',.70,0),
 'wipe':('#231810','#2B1D14','#644A31','#A37C4C',.9,0),
 'frame':('#4A3322','#5C4029','#A98350','#C99F60',.80,.30)}
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def grain(h,w,seed=7):
    r=np.random.default_rng(seed); a=r.standard_normal((h,w),np.float32); f=cv2.GaussianBlur(a,(0,0),.8); g=cv2.GaussianBlur(cv2.resize(r.standard_normal((h//6+2,w//6+2),np.float32),(w,h),interpolation=cv2.INTER_CUBIC),(0,0),3)
    b=cv2.blur(r.standard_normal((h,w),np.float32),(17,1)); return f/f.std()*.5+g/g.std()*.35+b/b.std()*.35
def sft(im,x,y,b=1e3): return cv2.warpAffine(im,np.float32([[1,0,x],[0,1,y]]),(im.shape[1],im.shape[0]),borderValue=b)
def paper(A,N,D,role,ppm,drange,out=1.,shadow=True,close=0,timber=0,fat=0,theme=None,leaf=0,plane=None,soft=0,**_):
    lo,hi,ln,em,ls,sh=ROLE[role]; lo,hi,ln,em=map(hx,(lo,hi,ln,em)); u=1/out            # u = px nguồn cho 1 px xuất
    al=A[...,3].astype(np.float32)/255; m=A[...,3]>100
    rgb=A[...,:3].copy(); dl=cv2.dilate(rgb,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))); rgb[~m]=dl[~m]
    k=int(3*u)//2*2+3; q=cv2.bilateralFilter(cv2.medianBlur(rgb,min(k,5)),9,45,6)
    L=cv2.GaussianBlur(cv2.cvtColor(q,cv2.COLOR_BGR2LAB)[...,0].astype(np.float32)/255,(0,0),1.1*u)
    # mảng sáng: chỉ để đọc cấu trúc (chữ số, sọc kẹo, viền lông…), chênh sắc rất nhỏ
    col=lo+(hi-lo)*ss(.50,.62,L)[...,None]
    if timber:   # khung gỗ / lan can / khung cửa sổ của vỏ phòng: đậm hơn mảng tường một bậc để đọc ra kết cấu
        hs=cv2.cvtColor(q.astype(np.float32)/255,cv2.COLOR_BGR2HSV); tm=(((hs[...,0]>8)&(hs[...,0]<48)&(hs[...,1]>.3)|(hs[...,2]<.42)&(timber>1))&(L<.68)).astype(np.float32); tm=ss(.35,.65,cv2.GaussianBlur(tm,(0,0),1.*u)); col=col+(lo*.87-col)*tm[...,None]
    e=((D[...,0]>110)&m&(L>.45)).astype(np.float32); e=ss(.35,.65,cv2.GaussianBlur(e,(0,0),1.1*u)); col=col+(em-col)*e[...,None]
    d=(D[...,2].astype(np.float32)+D[...,1]/255.)/255*(drange[1]-drange[0])+drange[0]; d[~m]=1e3
    w=1.25*u; lit=np.maximum(ss(.035,.09,sft(d,w,w)-d),.55*ss(.035,.09,sft(d,-w,-w*.4)-d))*(d<900)
    n=cv2.GaussianBlur(N[...,:3].astype(np.float32)/127.5-1,(0,0),.8*u); cr=np.zeros_like(L); lu=np.zeros_like(L); inn=cv2.erode(m.astype(np.uint8),np.ones((3,3)),iterations=max(1,int(2*u)))
    for x,y in ((w,0),(0,w)): cr=np.maximum(cr,np.abs(n-sft(n,x,y,0)).max(2)); lu=np.maximum(lu,np.abs(L-sft(L,x,y,0)))
    li=np.maximum(lit,np.maximum(ss(.28,.6,cr)*.6,ss(.045,.11,lu)*.75)*inn)
    den=cv2.GaussianBlur(li,(0,0),9*u); li=li*np.clip(1.15-den*2.1,.16,1)             # chỗ quá nhiều nét (lá thông, gạch) → nét nhạt đi, giữ khối
    li=cv2.GaussianBlur(li,(0,0),.45*u); col=col+(ln-col)*(np.clip(li,0,1)*ls)[...,None]
    if close:
        mm=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5))); nb,lb,st,_c=cv2.connectedComponentsWithStats(1-mm,connectivity=4); keep=np.isin(lb,[i for i in range(1,nb) if st[i,0]<=0 and 0 or st[i,2]>.5*mm.shape[1] or st[i,3]>.3*mm.shape[0]]); mm=((mm>0)|((lb>0)&~keep)).astype(np.uint8); hole=(mm>0)&~m; col[hole]=lo; al=np.maximum(al,mm.astype(np.float32))
    if theme:
        t=TH.T[theme]; mono=col; hv=cv2.cvtColor(q.astype(np.float32)/255,cv2.COLOR_BGR2HSV); Hh,Sh,Vh=cv2.split(hv); sm=lambda x:ss(.3,.7,cv2.GaussianBlur(x.astype(np.float32),(0,0),.9*u))[...,None]
        red=((Hh>330)|(Hh<14))&(Sh>.45)&(Vh>.15); warmc=(Hh>=20)&(Hh<=62)&(Sh>.45)&(Vh>.35)
        if role=='frame':
            f=t['frame']; L_=TH.lum(mono); col=TH.ramp(L_,f['ramp']); b=sm(red); col=col*(1-b)+TH.ramp(L_,f['bow'])*b
        else:
            dp=TH.DEPTH[role]; col=TH.tint(mono,dp,t)
            if t['foliage'] and leaf:
                fm=(~red&~warmc) if leaf==2 else ((Hh>70)&(Hh<200)&(Sh>.16)); f=sm(fm)*(.55+.40*min(1,dp*1.6)); col=col*(1-f)+TH.ramp(TH.lum(mono),t['foliage'])*f
            if t['foliage'] and leaf: b=sm(red)*(.30+.35*dp); col=col*(1-b)+(col*.55+hx('#A5302B')*.45)*b
            g=e[...,None]*(soft or 1)*(.62 if role in('sky','far') else .9 if role not in ('fg','wipe') else .75); col=col*(1-g)+(hx(t['light']))*g
        if role=='frame': col=col*(1-e[...,None])+hx(t['light'])*e[...,None]
    col=np.clip(col*(1+(0 if role in('wipe','fg') else .012)*grain(*al.shape)[...,None]),0,255)
    if fat:      # dây điện, móc treo mảnh hơn 1 px: làm dày lên để thấy rõ đèn treo vào đâu
        ke=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*int(fat*u)+1,)*2); a2=cv2.dilate(al,ke); c2=cv2.erode(np.where(m[...,None],col,255).astype(np.float32),ke); nw=~m; col[nw]=c2[nw]; al=np.maximum(al,a2)
    al=ss(.3,.7,cv2.GaussianBlur(al,(0,0),.5*u))
    im=np.dstack([col*al[...,None],al*255]).astype(np.float32); im=cv2.resize(im,(max(1,round(im.shape[1]*out)),max(1,round(im.shape[0]*out))),interpolation=cv2.INTER_AREA); pad=0
    if theme:
        bl=TH.T[theme]['blur'].get(plane if plane in('sky','back') else 'wall' if plane=='wall' else 'far' if role=='far' else None,0)
        if bl: im=cv2.GaussianBlur(cv2.copyMakeBorder(im,8,8,8,8,cv2.BORDER_REPLICATE if plane=='wall' else cv2.BORDER_CONSTANT),(0,0),bl)[8:-8,8:-8]
    if shadow and sh:
        pad=16; im=cv2.copyMakeBorder(im,pad,pad,pad,pad,cv2.BORDER_CONSTANT); a=im[...,3]/255; sa=cv2.GaussianBlur(sft(a,5,7,0),(0,0),5)*sh*(1-a); im[...,:3]+=hx('#3a2412')*sa[...,None]; im[...,3]+=sa*255
    a=np.maximum(im[...,3:4]/255,1e-4); return np.dstack([np.clip(im[...,:3]/a,0,255),np.clip(im[...,3],0,255)]).astype(np.uint8),pad
