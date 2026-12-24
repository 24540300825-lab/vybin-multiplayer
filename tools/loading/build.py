# Đóng gói: atlas WebP/phòng + atlas nhân vật + khung → assets/ui/loading/*.v1.* và manifest
import cv2,json,sys,numpy as np,os,subprocess; from paper import paper,hx,ss,grain; TN=sys.argv[1] if len(sys.argv)>1 else ''; SP='sp_'+TN if TN else 'sp'; VV=(TN+'.' if TN else '')+'v1'; import themes; from layout import *; from PIL import Image
OUT='../../assets/ui/loading/'; Q=88
def webp(im,f,q=Q): Image.fromarray(cv2.cvtColor(im,cv2.COLOR_BGRA2RGBA)).save(OUT+f,'WEBP',quality=q,alpha_quality=90,method=6); return os.path.getsize(OUT+f)
def pack(items,W=3072,g=3):
    # xếp kệ; món rộng nhất định bề ngang
    it=sorted(items,key=lambda a:-a[1].shape[0]); W=max(W,max(i[1].shape[1] for i in it)+2*g); shelves=[];H=g;pos={}
    for n,im in it:
        h,w=im.shape[:2]
        for s in shelves:
            if s[1]+w+g<=W and h<=s[2]: pos[n]=(s[1],s[0]);s[1]+=w+g;break
        else: shelves.append([H,g+w+g,h]);pos[n]=(g,H);H+=h+g
    A=np.zeros((H,W,4),np.uint8)
    for n,im in items: x,y=pos[n];A[y:y+im.shape[0],x:x+im.shape[1]]=im
    return A,pos
def trim(im,m):
    a=im[...,3]>3; ys,xs=np.where(a.any(1))[0],np.where(a.any(0))[0]; y0,y1,x0,x1=ys[0],ys[-1]+1,xs[0],xs[-1]+1
    return im[y0:y1,x0:x1],x0,y0
def chars():
    m={}; items=[]; ref=json.load(open('char.json')); PPM=235*1.5; k=PPM/235; box=[-.82,.82,-.14,1.64]
    for w in ('bin','vy'):
        fr=[]
        for i in range(24):
            a=cv2.imread(f'raw/run_{w}_{i:02d}.png',-1); al=a[...,3].astype(np.float32)/255; q=cv2.medianBlur(a[...,:3],7); hsv=cv2.cvtColor(q.astype(np.float32)/255,cv2.COLOR_BGR2HSV); H,S,V=cv2.split(hsv)
            fa=cv2.imread(f'raw/fur_{w}_{i:02d}.png',-1); fur=((fa[...,3]>200)&(np.abs(fa[...,:3].astype(int)-a[...,:3]).max(2)<10)).astype(np.float32); fur=cv2.morphologyEx(fur,cv2.MORPH_OPEN,np.ones((5,5))); fur=ss(.35,.65,cv2.GaussianBlur(fur,(0,0),2.0))
            red=(((H>335)|(H<16))&(S>.14)&(V>.5)&(al>.9)).astype(np.float32); red=cv2.morphologyEx(red,cv2.MORPH_OPEN,np.ones((7,7))); red=ss(.35,.65,cv2.GaussianBlur(red,(0,0),2.4))
            ink=hx('#130D09'); im=np.repeat(ink[None,None],a.shape[0],0).repeat(a.shape[1],1); im=im+(hx('#3A2A1C')-im)*fur[...,None]
            sm=cv2.GaussianBlur(al,(0,0),1.); sm=ss(.32,.68,sm); o=np.dstack([im*sm[...,None],sm*255]); o=cv2.resize(o,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA); aa=np.maximum(o[...,3:]/255,1e-4); fr.append(np.dstack([np.clip(o[...,:3]/aa,0,255),o[...,3]]).astype(np.uint8))
        u=np.max([f[...,3] for f in fr],0)>3; ys,xs=np.where(u.any(1))[0],np.where(u.any(0))[0]; x0,x1,y0,y1=xs[0],xs[-1]+1,ys[0],ys[-1]+1; W_,H_=x1-x0,y1-y0
        m[w]=dict(n=24,w=int(W_),h=int(H_),k=k,ox=round(-box[0]*PPM-x0,1),oy=round(box[3]*PPM-y0,1),dur=ref[w]['dur']); items+=[(f'{w}{i}',f[y0:y1,x0:x1]) for i,f in enumerate(fr)]
    A,pos=pack(items,2700); 
    for w in m: m[w]['at']=[list(map(int,pos[f'{w}{i}'])) for i in range(24)]
    print('chars',A.shape,webp(A,'runners.v1.webp',86)); return m
def frame():
    items=[(k,cv2.imread(f'{SP}/frame_{k}.png',-1)) for k in ('tl','bl')]
    A,p=pack(items,800); m={k:[*map(int,p[k]),im.shape[1],im.shape[0]] for k,im in items}; print('frame',A.shape,webp(A,f'frame.{VV}.webp',88)); return m
def contact(im,q,soft):
    # bóng chạm đất: từ đúng những điểm chân của vật → không còn cảm giác lơ lửng
    e=int(20*q); im=cv2.copyMakeBorder(im,0,e,e,e,cv2.BORDER_CONSTANT).astype(np.float32); al=im[...,3]/255; so=al>.62; H_,W_=so.shape
    bot=np.where(so.any(0),H_-1-np.argmax(so[::-1],0),-1); b=bot.max(); on=bot>b-46*q; yy=np.arange(H_)[:,None]; s=np.where(on[None],np.exp(-((yy-bot[None]+1*q)/(5.2*q))**2),0).astype(np.float32)
    s=cv2.GaussianBlur(s,(0,0),sigmaX=6.5*q,sigmaY=1.2*q)*soft*(1-al); o=al+s; c=(im[...,:3]*al[...,None]+hx('#2c1b0d')*s[...,None])/np.maximum(o,1e-4)[...,None]
    return np.dstack([c,o*255]).clip(0,255).astype(np.uint8),e
def paperbg():
    r=np.random.default_rng(5); h,w=540,960; g=grain(h,w,21); im=np.zeros((h,w,3),np.float32)+128; im+=g[...,None]*5.2
    for _ in range(90): x,y=r.integers(0,w),r.integers(0,h); a=r.uniform(0,3.14); l=r.uniform(8,34); cv2.line(im,(int(x),int(y)),(int(x+l*np.cos(a)),int(y+l*np.sin(a))),(134,)*3 if r.random()>.5 else (121,)*3,1,cv2.LINE_AA)
    a=np.abs(im[...,0]-128); o=np.zeros((h,w,4),np.uint8); d=im[...,0]<128; o[d]=(*map(int,hx('#6b4a28')),0); o[~d]=(255,255,255,0); o[...,3]=np.clip(a*2.2,0,60); print('grain',webp(o,'grain.v1.webp',60))
man=dict(v=1,theme={k:v for k,v in themes.T[TN].items() if k not in ('frame','blur','foliage')} if TN else None,Q=1.25,order=ORDER,chars=chars(),frame=frame(),rooms={}); src={}
for r in ORDER:
    d=L[r]; names=sorted({i[0] for l in d['planes'] for i in l['it']}|{i[0] for i in d['front']}|{d['obj'][0]}); items=[];meta={}
    if r=='garden': names.append('stone')
    for n in names+(['stone'] if d['post']=='stone' and r!='garden' else []):
        if n in meta: continue
        rr='xmasin' if n=='stone' else r; im=cv2.imread(f'{SP}/{rr}_{n}.png',-1); j=json.load(open(f'{SP}/{rr}_{n}.json')); q=j['q']; k=j['ppm']*q; t,x0,y0=trim(im,j)
        ax=j['pad']-j['x0']*k-x0; ay=j['h']-j['pad']+j['y0']*k-y0; e=0      # điểm (x=0, sàn y=0) của thế giới trong ảnh
        if j['role'] in ('near','mid') and n not in ('hang',): t,e=contact(t,q,.55 if j['role']=='near' else .34)
        items.append((n,t)); meta[n]=dict(k=round(k,3),ax=round(ax+e,2),ay=round(ay,2)); src.setdefault(r,{})[n]=dict(nodes=j['nodes'],yaw=j['yaw'],pitch=j['pitch'],p=j['ppm'],role=j['role'])
    A,pos=pack(items,2700)
    for n,im in items: meta[n]['r']=[*map(int,pos[n]),im.shape[1],im.shape[0]]
    sz=webp(A,f'{r}.{VV}.webp'); print(r,A.shape,sz//1024,'KB'); from scenes import P
    man['rooms'][r]=dict(name=d['name'],map=d['map'],file=f'{r}.{VV}.webp',kind=d['kind'],w=d['w'],H=d['H'],floor=d.get('floor'),snow=d.get('snow',0),post=d['post'],obj=d['obj'],sp=meta,front=d['front'],planes=[dict(p=P[r][l['k']],**l) for l in d['planes']])
json.dump(man,open(OUT+f'scenes.{VV}.json','w'),default=float,separators=(',',':'),ensure_ascii=False); json.dump(src,open(OUT+'../../../tools/loading/source-inventory.json','w'),indent=1,ensure_ascii=False)
