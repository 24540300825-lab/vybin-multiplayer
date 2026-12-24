"""Xếp ảnh nướng (bake_skyline.js) → assets/xmas/skyline.webp + skyline_e.webp + skyline.json. Ảnh lấy từ chính lưới nhà trong Noel_Expanse_World."""
import numpy as np,cv2,json,sys
D,OUT='/tmp/bk/',sys.argv[1]; J=json.load(open(D+'full.json')); S=[]
for j in J:
    w,h=j['cell'][0]*2,j['cell'][1]*2
    for y in j['yaws']:
        a=np.fromfile(f"{D}{j['id']}_{y}_0.raw",'u1').reshape(h,w,4)[::-1]; e=np.fromfile(f"{D}{j['id']}_{y}_1.raw",'u1').reshape(h,w,4)[::-1]
        A=a[...,3]>0; ys,xs=np.where(A); x0,x1,y0,y1=xs.min()&~1,(xs.max()+2)&~1,ys.min()&~1,(ys.max()+2)&~1
        al=A.astype('f4')[...,None]; c=a[...,:3]*al; em=e[...,:3]*al
        f=lambda q:q[y0:y1,x0:x1].reshape((y1-y0)//2,2,(x1-x0)//2,2,-1).mean((1,3)); a2=f(al); c2=f(c)/np.maximum(a2,1e-3); e2=f(em)/np.maximum(a2,1e-3)
        S.append(dict(id=j['id'],y=y,c=c2,e=e2,a=a2[...,0],m=[(x1-x0)/2/j['ppm'],(y1-y0)/2/j['ppm']],ox=((x0+x1)/2-w/2)/2/j['ppm'],base=(h-y1)/2/j['ppm']))
S.sort(key=lambda s:-s['c'].shape[0]); W=2048; P=6; x=y=P; row=0; pos=[]
for s in S:
    h,w=s['a'].shape
    if x+w+P>W: x=P; y+=row+P*2; row=0
    pos.append((x,y)); x+=w+P*2; row=max(row,h)
H=y+row+P; H=1024 if H<=1024 else 1536 if H<=1536 else 2048; print('sprite',len(S),'cao',y+row,'→',H)
C=np.zeros((H,W,3),'f4');E=np.zeros((H,W,3),'f4');Al=np.zeros((H,W),'f4');M=[]
for s,(x,y) in zip(S,pos):
    h,w=s['a'].shape; pad=lambda q:cv2.copyMakeBorder(q.astype('f4'),P-1,P-1,P-1,P-1,cv2.BORDER_REPLICATE)
    m=(s['a']>.5).astype('u1'); c=s['c'].copy()   # loang màu ra ngoài viền để mip không viền đen
    c8=np.clip(c,0,255).astype('u1'); inv=(s['a']<.5).astype('u1'); c=cv2.inpaint(c8,inv,4,cv2.INPAINT_TELEA) if inv.any() else c8
    C[y-P+1:y+h+P-1,x-P+1:x+w+P-1]=pad(c); E[y:y+h,x:x+w]=s['e']; Al[y:y+h,x:x+w]=s['a']
    M.append(dict(id=s['id'],y=s['y'],u=[round(x/W,5),round(1-(y+h)/H,5),round(w/W,5),round(h/H,5)],m=[round(v,2) for v in s['m']],ox=round(s['ox'],2)))
cv2.imwrite(OUT+'/skyline.webp',np.dstack([C[...,::-1],Al*255]).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,92]); cv2.imwrite(OUT+'/skyline_e.webp',E[...,::-1].astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,88]); json.dump(dict(w=W,h=H,s=M),open(OUT+'/skyline.json','w'),separators=(',',':'))
cv2.imwrite('/tmp/bk/atlas.jpg',(np.where(Al[...,None]>.5,np.clip(C*.35+E*1.,0,255),40)[...,::-1]).astype('u1'))
