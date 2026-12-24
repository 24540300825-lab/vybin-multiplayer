"""PNG Cycles → webp cho game: <id>.webp (ảnh), <id>_m.webp (R lấp lánh/đèn, G pha, B độ sáng vải), <id>_t.webp (ô chọn), glints.json (chỗ đặt tia)
python3 pack.py <thư mục ảnh dựng> <assets/photobooth/backdrops>"""
import sys,os,json,glob,cv2,numpy as np
S,O=sys.argv[1:3]; W=np.array([.0722,.7152,.2126]); G={}
for f in sorted(f for f in glob.glob(S+'/*_mm.png') if os.path.exists(f[:-6]+'d.png')):
    n=os.path.basename(f)[:-7]; im=cv2.imread(f'{S}/{n}.png'); h,w=im.shape[:2]; d,g=[cv2.imread(f'{S}/{n}_{k}.png',-1).astype('f4')/65535 for k in 'dg']; mm=cv2.imread(f).astype('f4')/255
    v=im.astype('f4')/255; lin=np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4); L=(lin@W).astype('f4'); A=np.maximum((d@W)+(g@W),.015).astype('f4'); x=L/A; x=cv2.GaussianBlur(x,(0,0),w/2240*1.2)
    lo,md,hi=np.percentile(x,[10,50,90]); gm=np.clip(np.log(4)/np.log(max(1.3,hi/max(lo,1e-4))),.5,2.); x=np.clip((x/md)**gm,.1,6); sh=x/(1+x); sp=np.maximum(mm[...,2],mm[...,0]); ph=mm[...,1]; m=(np.stack([sh,ph,sp],-1)*255+.5).astype('u1')
    m=cv2.resize(m,(w*2//3,h*2//3),interpolation=cv2.INTER_AREA) if w>1500 else m
    cv2.imwrite(f'{O}/{n}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,90]); cv2.imwrite(f'{O}/{n}_m.webp',m,[cv2.IMWRITE_WEBP_QUALITY,94])
    t=im[int(h*.14):int(h*.86),int(w*.14):int(w*.86)]; cv2.imwrite(f'{O}/{n}_t.webp',cv2.resize(t,(256,144),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,84])
    # tia: điểm sáng gắt nhất (chỗ sáng hơn hẳn quanh nó) + hạt kim tuyến, cách nhau tối thiểu
    q=cv2.resize(L.astype('f4'),(640,360),interpolation=cv2.INTER_AREA); c=q-cv2.GaussianBlur(q,(0,0),5); s2=cv2.resize(sp.astype('f4'),(640,360),interpolation=cv2.INTER_AREA); met=cv2.resize(((g@W)>.35).astype('f4'),(640,360),interpolation=cv2.INTER_AREA); r=np.random.default_rng(5); sc=c*(.25+met+s2*2)*r.uniform(.4,1,c.shape); P=[]; dst=26
    while len(P)<44:
        i=int(sc.argmax()); y,xx=divmod(i,640)
        if sc[y,xx]<=.015: break
        P.append([round((xx+.5)/640,4),round((y+.5)/360,4),round(float(r.uniform(.022,.058)),4),round(float(r.random()),3)]); cv2.circle(sc,(xx,y),dst,0,-1)
    G[n]=P; print(n,im.shape,'gm %.2f'%gm,len(P),os.path.getsize(f'{O}/{n}.webp')//1024,os.path.getsize(f'{O}/{n}_m.webp')//1024,'KB')
json.dump(G,open(O+'/glints.json','w'),separators=(',',':'))
