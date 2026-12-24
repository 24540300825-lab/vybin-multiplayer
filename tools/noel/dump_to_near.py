# npz → bin gọn cho node: mỗi asset pos f32, nor f32, mat u8
import json,numpy as np
D='/home/claude/noel/dump/';j=json.load(open(D+'world.json'));C=j['col'];A=j['assets']
MN=[m for m in j['materials'] if not m.startswith('EXPANSE')];MI={n:i for i,n in enumerate(MN)}
use=[];SK=('YARD','91 ','92 ','93 ','PREFAB','MASTER','D •')
par=j['par']
out=open(D+'near.bin','wb');off=0;meta=[]
for r in j['inst']:
    a=A[r['a']];kind=lambda c:'far' if c[:2] in('A ','B ') else 'terr' if c.startswith('C •') else 'near'
    keep=[k for k,c in enumerate(r['col']) if not C[c].startswith(SK)]
    if not keep: continue
    M=np.load(D+f"i{r['a']}.npy")[keep]
    roy=np.array([par[r['par'][k]].startswith('Royal festival tree') or 'Royal' in par[r['par'][k]] and 'tree' in par[r['par'][k]] and 'secondary' not in par[r['par'][k]] for k in keep])
    if (M[:,0,3]>2000).any() and kind(C[r['col'][keep[0]]])=='near': print('XA',a['obj'],M[:3,0,3]);
    z=np.load(D+f"m{r['a']}.npz");n=len(z['pos'])
    m=np.array([MI.get(s,255) for s in a['mats']],np.uint8)[z['mat']]
    d=dict(id=r['a'],obj=a['obj'],aid=a['asset_id'],kind=kind(C[r['col'][keep[0]]]),nv=n,off=off,n=len(keep),roy=int(roy.sum()),uv='uv' in z.files)
    b=z['pos'].astype('<f4').tobytes()+z['nor'].astype('<f4').tobytes()+m.tobytes().ljust((len(m)+3)//4*4,b'\0');
    if d['uv']: d['uvoff']=off+len(b);b+=z['uv'].astype('<f4').tobytes()
    d['ioff']=off+len(b);b+=M[:,:3,:4].astype('<f4').tobytes()
    d['royoff']=off+len(b);b+=roy.astype(np.uint8).tobytes().ljust((len(roy)+3)//4*4,b'\0')
    out.write(b);off+=len(b);meta.append(d)
json.dump({'materials':[dict(n=n,**(j['materials'][n] or {})) for n in MN],'assets':meta},open(D+'near.json','w'))
import collections;print(collections.Counter(d['kind'] for d in meta),off,[ (d['obj'],d['n'],d['roy']) for d in meta if d['roy']])
