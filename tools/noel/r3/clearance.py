"""Khoảng hở thân xe + tuần lộc (hộp 6,4 × 2,9 m theo hướng bay) và máy quay với mái mới. python3 clearance.py <path.json> <top.npy> <gbuf log.json>"""
import sys,json,numpy as np
J=json.load(open(sys.argv[1])); P=np.array(J['rows']); top=np.load(sys.argv[2]); X0,Y0=-480,-200; W=[]
for i in range(0,len(P),4):
    x,y,z,yw=P[i][:4]; f=np.array([-np.sin(yw),np.cos(yw)]); 
    d=P[min(i+6,len(P)-1)][:2]-P[max(i-6,0)][:2]; n=np.linalg.norm(d); f=d/n if n>.05 else f; r=np.array([f[1],-f[0]]); m=-9
    for u in np.arange(-1.6,5.2,.8):
        for v in(-1.5,-.7,0,.7,1.5):
            q=np.array([x,y])+f*u+r*v; a,b=int(q[1]-Y0),int(q[0]-X0)
            if 0<=a<top.shape[0] and 0<=b<top.shape[1]: m=max(m,top[a,b])
    W.append((z-.6-m,i*J['dt'],x,y,z,m))
sh=J['sheet']['city']; nm=lambda t:[c['id'] for c in sh if c['t0']<=t][-1]
W.sort(); print('hở nhỏ nhất',[(round(w[0],2),round(w[1],1),nm(w[1]),round(w[2],1),round(w[3],1),'mái',round(w[5],1)) for w in W[:1]]); bad=[w for w in W if w[0]<3]; g={}
for w in bad: g.setdefault((nm(w[1]),round(w[3]/12)),w)
for k,w in g.items(): print('  <3 m',k[0],'t',round(w[1],1),'xy',round(w[2],1),round(w[3],1),'z xe',round(w[4],1),'mái',round(w[5],1),'hở',round(w[0],2))
L=json.load(open(sys.argv[3]))['rows']; n=0
for r in L:
    x,y,z=r['p']; a,b=int(y-Y0),int(x-X0)
    if 1<=a<top.shape[0]-1 and 1<=b<top.shape[1]-1 and top[a-1:a+2,b-1:b+2].max()>z-.4: n+=1; print('  máy quay chạm mái',r['shot'],round(r['t'],1),[round(v,1) for v in r['p']],'mái',round(float(top[a-1:a+2,b-1:b+2].max()),1))
print('khung máy quay sát mái',n,'/',len(L))
