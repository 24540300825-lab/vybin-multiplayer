# 24 khung / chu kỳ, góc nghiêng nhẹ về người xem; đo tốc độ chân chạm đất thật từ clip
from drv import *; import cv2,numpy as np
N=24; PPM=235*1.5; box=[-.82,.82,-.14,1.64]; out={}
with sync_playwright() as p:
    b,pg=page(p); pg.wait_for_function('window.ready')
    pg.evaluate("()=>{window.only=(who,re)=>{const r=re&&new RegExp(re);window.__c[who].root.traverse(o=>{if(!o.isMesh)return;if(o.__v===undefined)o.__v=o.visible;o.visible=o.__v&&(!r||r.test(o.name));});}}")
    FUR=dict(bin='^(mesh038_1|mesh003_1|Torus001_1)$',vy='^(mesh018_1|mesh057_1|mesh025_1)$')
    for w in ['bin','vy']:
        r=pg.evaluate('w=>charInit(w)',w); bo=pg.evaluate("w=>charBones(w,96,'^(foot_ik[lr]|toes_01_ref.x|foot[lr]|toes_01[lr])$')",w)
        P=np.array(bo['o']); print(w,bo['names']); dt=r['dur']/96; res=[]
        for j,n in enumerate(bo['names']):
            y=P[:,j,1]; vz=np.gradient(P[:,j,2],dt); c=y<y.min()+.025; print(' ',n,'ymin %.3f'%y.min(),'v tiếp đất %.2f'%-np.median(vz[c]),'n',c.sum())
        out[w]=dict(dur=r['dur'])
        for i in range(N):
            save(pg.evaluate('([w,t,o])=>charShot(w,t,o)',[w,r['dur']*i/N,dict(yaw=-1.25,pitch=0,ppm=PPM*2,box=box)]),f'raw/run_{w}_{i:02d}.png')
        pg.evaluate('([w,r])=>only(w,r)',[w,FUR[w]])
        for i in range(N): save(pg.evaluate('([w,t,o])=>charShot(w,t,o)',[w,r['dur']*i/N,dict(yaw=-1.25,pitch=0,ppm=PPM*2,box=box)]),f'raw/fur_{w}_{i:02d}.png')
        A=[cv2.imread(f'raw/run_{w}_{i:02d}.png',-1) for i in range(N)]
        bot=[np.where((a[...,3]>128).any(1))[0].max() for a in A]; print('  đáy từng khung (px so với 0):',[round(box[3]*PPM*2-b0) for b0 in bot])
json.dump(out,open('char.json','w'))
