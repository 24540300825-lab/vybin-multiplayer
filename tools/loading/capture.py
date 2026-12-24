# Chụp ortho các node thật MỘT lần → cap/*.npz ; paint.py tô lại theo từng bản màu, không phải mở GLB nữa
import os,sys; from drv import *; import cv2,numpy as np; from scenes import *
os.makedirs('cap',exist_ok=True); only=sys.argv[1:]
with sync_playwright() as p:
    b,pg=page(p); pg.wait_for_function('window.ready')
    for rm,d in R.items():
        for k,s in d.items():
            f=f'cap/{rm}_{k}.npz'
            if only and f'{rm}/{k}' not in only or (not only and os.path.exists(f)): continue
            s={'pitch':.1,**s}; ss=s.pop('ss',2 if s['ppm']<350 else 1.3); o={x:s.pop(x,v) for x,v in dict(role=None,shadow=1,close=0,timber=0,fat=0).items()}; q=1.0 if o['role'] in('fg','sky') else Q
            ppm=s['ppm']; s['ppm']=ppm*ss*q; r=pg.evaluate('s=>shot(s)',{**s,'max':8000}); P3=[np.frombuffer(base64.b64decode(x.split(',')[1]),np.uint8) for x in r['out']]
            m=dict(**o,q=q,ppm=ppm,out=ppm*q/r['ppm'],rp=r['ppm'],d=r['d'],x0=r['x'],y0=r['y'],yaw=s.get('yaw',0),pitch=s['pitch'],nodes=[[a['asset'],a['nodes']] for a in s['parts']]); np.savez(f,a=P3[0],n=P3[1],d=P3[2],m=json.dumps(m)); print(rm,k,flush=True)
