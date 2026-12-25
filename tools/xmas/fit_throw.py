"""Sau swap_prop: bỏ tấm lót trắng ôm tay sofa cũ (phần rời của Fabric_Cream có x < 4.95) và dựng lại khăn xanh (XMD4_Sofa_Throw) thành tấm vải liền vắt qua tay sofa mới. python3 fit_throw.py <map.glb> <sofa.npz> <tâm x,y,z>"""
import sys,json,struct,numpy as np,trimesh
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
G,NPZ,AT=sys.argv[1:4]; AT=np.array([float(v) for v in AT.split(',')]); b=open(G,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=bytearray(b[28+n:28+n+j['buffers'][0]['byteLength']]); D={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def rd(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; c=NC[a['type']]; t=np.dtype(D[a['componentType']]); return np.ndarray((a['count'],c),t,bytes(B),v.get('byteOffset',0)+a.get('byteOffset',0),(v.get('byteStride',c*t.itemsize),t.itemsize)).copy()
def wr(a,ct,ty,t,**k):
    while len(B)%4: B.append(0)
    j['bufferViews'].append({'buffer':0,'byteOffset':len(B),'byteLength':a.nbytes,'target':t}); B.extend(a.tobytes()); j['accessors'].append({'bufferView':len(j['bufferViews'])-1,'componentType':ct,'count':a.size if ty=='SCALAR' else len(a),'type':ty,**k}); return len(j['accessors'])-1
def pos(p): q=p.get('extras',{}).get('vyQ',{}).get('p'); a=rd(p['attributes']['POSITION']); return a/32767.*q[3]+q[:3] if q else a.astype('f8')
nm=lambda p:j['materials'][p['material']]['name']; par={c:x for x in j['nodes'] for c in x.get('children',[])}; no={x.get('name'):(i,x) for i,x in enumerate(j['nodes'])}
def off(i): o=np.zeros(3); x=j['nodes'][i]; o+=x.get('translation',[0,0,0]); return o+(off(j['nodes'].index(par[i])) if i in par else 0)
i,s=no['Sofa']; o=off(i)
for p in j['meshes'][s['mesh']]['primitives']:
    if nm(p)!='XM_Fabric_Cream': continue
    P=pos(p)+o; I=rd(p['indices']).reshape(-1,3).astype(int); _,w=np.unique(P.round(3),axis=0,return_inverse=True); w=w.reshape(-1); e=w[I]; k=w.max()+1; c=connected_components(coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,2]])),(k,k)),False)[1][e[:,0]]
    keep=np.array([P[I[c==q]].reshape(-1,3)[:,0].mean()>5.0 for q in range(c.max()+1)])[c]; print('lót: giữ',keep.sum(),'/',len(I),'tam giác'); p['indices']=wr(I[keep].astype('<u2').ravel(),5123,'SCALAR',34963)
z=np.load(NPZ); R=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(z['P']+AT,z['I'].astype(int),process=False)); i,t=no['XMD4_Sofa_Throw']; o=off(i); GAP=.010; Z0,Z1,YB,CX,CY=-4.43,-4.03,.285,4.655,.565
prs={nm(p):p for p in j['meshes'][t['mesh']]['primitives']}; c=prs['XMD4_ThrowCloth']; P0=pos(c)+o; U0=rd(c['attributes']['TEXCOORD_0'])/1.; qu=c.get('extras',{}).get('vyQ',{}).get('uv0')
if qu: U0=U0/32767.*np.array(qu[2:])+qu[:2]
h=P0[:,1]<.55; A_=np.c_[P0[h,2],P0[h,1],np.ones(h.sum())]; M=np.linalg.lstsq(A_,U0[h],rcond=None)[0]; print('uv theo mét z,y',M[:2].round(2).tolist())
NZ,NT=29,40; zs=np.linspace(Z0,Z1,NZ); th=np.radians(np.linspace(180,8,NT)); rows=[]
for z_ in zs:
    d=np.c_[np.cos(th),np.sin(th),np.zeros(NT)]; O_=np.array([CX,CY,z_])+d*.6; q=R.intersects_id(O_,-d,multiple_hits=False,return_locations=True); r=np.full(NT,np.nan); r[q[1]]=np.linalg.norm(q[2]-[CX,CY,z_],axis=1); ok=~np.isnan(r); r=np.interp(np.arange(NT),np.flatnonzero(ok),r[ok]); rows.append(r)
r=np.array(rows); r=np.array([[np.median(r[max(0,a-1):a+2,max(0,b_-1):b_+2]) for b_ in range(NT)] for a in range(NZ)]); 
for _ in range(3): r=np.maximum(r,(np.roll(r,1,1)+np.roll(r,-1,1))/2*np.r_[0,np.ones(NT-2),0]); 
X=CX+np.cos(th)*(r+GAP); Y=CY+np.sin(th)*(r+GAP); NH=12; xo=X[:,0]; yh=np.linspace(YB,CY,NH,endpoint=False); 
side=np.array([[R.intersects_id([[4.,y_,z_]],[[1.,0,0]],multiple_hits=False,return_locations=True)[2][0][0] for y_ in yh] for z_ in zs]); fold=np.sin((zs-Z0)*46)[:,None]*.006*np.linspace(1,0,NH)
hx=np.minimum(xo[:,None],side-GAP)-.006*np.linspace(1,0,NH)+np.minimum(fold,.004); Xg=np.c_[hx,X]; Yg=np.c_[np.tile(yh,(NZ,1)),Y]; Zg=np.repeat(zs[:,None],NH+NT,1); W_=NH+NT
G_=np.stack([Xg,Yg,Zg],2); L_=np.c_[np.zeros(NZ),np.cumsum(np.linalg.norm(np.diff(G_,axis=1),axis=2),1)].mean(0)+YB; UVg=np.stack([Zg,np.tile(L_,(NZ,1)),np.ones_like(Zg)],2)@M
V=G_.reshape(-1,3); id_=np.arange(NZ*W_).reshape(NZ,W_); a_,b_,c_,d_=[x.ravel() for x in(id_[:-1,:-1],id_[:-1,1:],id_[1:,1:],id_[1:,:-1])]; F=np.r_[np.c_[a_,d_,b_],np.c_[b_,d_,c_]]; dz,dt_=np.gradient(G_,axis=0),np.gradient(G_,axis=1); N=np.cross(dz,dt_).reshape(-1,3); N/=np.linalg.norm(N,axis=1,keepdims=True); mid=N.reshape(NZ,W_,3)[NZ//2,NH+NT//2]
if mid[1]<0: N=-N; F=F[:,::-1]
k=len(V); 
def put(p,V,N,U,F): Q=(V-o).astype('<f4'); p['attributes']={'POSITION':wr(Q,5126,'VEC3',34962,min=Q.min(0).tolist(),max=Q.max(0).tolist()),'NORMAL':wr(N.astype('<f4'),5126,'VEC3',34962),'TEXCOORD_0':wr(U.astype('<f4'),5126,'VEC2',34962)}; p['indices']=wr(F.astype('<u2').ravel(),5123,'SCALAR',34963); p.pop('extras',None)
fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); 
if (fn*N[F[:,0]]).sum()<0: F=F[:,::-1]
put(c,np.r_[V,V-N*.004],np.r_[N,-N],np.r_[UVg.reshape(-1,2)]*1. if 0 else np.r_[UVg.reshape(-1,2),UVg.reshape(-1,2)],np.r_[F,F[:,::-1]+k]); print('khăn',2*len(F),'tam giác, đỉnh tay',Y.max().round(3))
p=prs['XMD4_Porcelain']; P=pos(p)+o; I=rd(p['indices']).reshape(-1,3).astype(int); Uq=rd(p['attributes']['TEXCOORD_0'])*0.; nq=rd(p['attributes']['NORMAL'])/127.; w=np.unique(P.round(4),axis=0,return_inverse=True)[1].reshape(-1); e=w[I]; m_=w.max()+1; cc=connected_components(coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,2]])),(m_,m_)),False)[1][w]; ids=np.unique(cc); czs=np.array([P[cc==i_][:,2].mean() for i_ in ids]); od=np.argsort(czs); tz=np.linspace(Z0+.012,Z1-.012,len(ids))
for r_,i_ in enumerate(od): m=cc==ids[i_]; P[m]+=np.array([np.interp(tz[r_],zs,Xg[:,0])-.002,YB+.006,tz[r_]])-[P[m][:,0].mean(),P[m][:,1].max(),P[m][:,2].mean()]
put(p,P,nq,Uq,I); print('tua',len(ids))
while len(B)%4: B.append(0)
j['buffers'][0]['byteLength']=len(B); J=json.dumps(j,separators=(',',':')).encode(); J+=b' '*(-len(J)%4); open(G,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(J)+len(B))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(B),b'BIN\0')+B)
