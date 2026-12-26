"""Thêm model mới vào bộ kit ĐANG CHẠY mà không đụng model cũ: python3 kit_add.py <bake dir> <raw dir> tên…  (rồi node kit_add.mjs, node kit_ktx.mjs <raw> … --keep)"""
import sys,json,os,numpy as np,cv2
BK,OUT,*L=sys.argv[1:]; BK+='/'; TX=OUT+'/tex'; os.makedirs(TX,exist_ok=True); W=lambda n,im:cv2.imwrite(f'{TX}/{n}.png',im,[cv2.IMWRITE_PNG_COMPRESSION,1]); J={}
WIN={'car':-1,'shelter':2,'kiosk':2,'cafe':2,'balloon':2,'ponyride':2}; EM=('tram','kiosk','shelter','cafe','tubtree','clock','crates','phonebooth','brazier','dock','balloon','ponyride','barge','icehut','baubles')
for m in L:
    inf=json.load(open(f'{BK}{m}.json'))
    for l in(0,1):
        z=np.load(f'{BK}{m}_{l}.npz'); [np.ascontiguousarray(z[k].astype(t)).tofile(f'{OUT}/{m}_{l}.{k}') for k,t in(('P','f4'),('N','f4'),('U','f4'),('I','u4'))]
        c=cv2.imread(f'{BK}{m}_{l}_c.png',-1); a=c[:,:,3:]/255.; rgb=c[:,:,2::-1].astype('f4'); v=rgb.max(-1,keepdims=True)/255; g=rgb.mean(-1,keepdims=True); body=g+(rgb-g)*.90; am=np.array([255,176,66])*np.clip(.72+.40*v,0,1); W(f'{m}_{l}',(body*(1-a)+am*a).clip(0,255).astype('u1')[:,:,::-1])
        if l==0: n=cv2.imread(f'{BK}{m}_0_n.png'); W(m+'_n',cv2.resize(n,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) if n.shape[0]>=1024 else n)
    c=cv2.imread(f'{BK}{m}_imp_c.png',-1).astype('f4'); c[:,:,:3]*=c[:,:,3:]/255; W(m+'_i',c.astype('u1')); n=cv2.imread(f'{BK}{m}_imp_n.png'); W(m+'_j',cv2.resize(n,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
    J[m]={'ext':inf['ext'],'win':WIN.get(m,0),'em':int(m in EM),'snow':int(m=='floe'),'imp':[inf['imp']['hx'],inf['imp']['hy']]}
json.dump(J,open(OUT+'/add.json','w')); print(list(J))
