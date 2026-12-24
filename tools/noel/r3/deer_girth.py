# R3-04c: đai bụng tuần lộc ôm sát thân và đi theo đúng trọng số của thân (trước đây gắn cứng 100 % vào spine_02 nên tụt khi phi).
# python3 -I deer_girth.py <santa-deer.glb> <ra.glb> — chỉ sửa đồ đai; KHÔNG đụng lưới / xương / trọng số của tuần lộc
import json,struct,sys,numpy as np,trimesh
b=open(sys.argv[1],'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=bytearray(b[28+n:])
CT={'VEC3':3,'VEC2':2,'SCALAR':1,'VEC4':4,'MAT4':16};DT={5126:np.float32,5123:np.uint16,5121:np.uint8,5125:np.uint32}
def acc(i):
    a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);c=CT[a['type']];return o,np.frombuffer(bytes(B),DT[a['componentType']],a['count']*c,o).reshape(-1,c).copy()
def put(i,x): o,q=acc(i);y=x.astype(q.dtype).tobytes();assert len(y)==q.nbytes;B[o:o+len(y)]=y
J=[g['nodes'][j]['name'] for j in g['skins'][0]['joints']]; M={m['name']:m['primitives'][0] for m in g['meshes']}
at=M['mesh.024']['attributes'];P=acc(at['POSITION'])[1].astype(float);W=acc(at['WEIGHTS_0'])[1].astype(float);K=acc(at['JOINTS_0'])[1];F=acc(M['mesh.024']['indices'])[1].reshape(-1,3);W/=W.sum(1,keepdims=True)
full=np.zeros((len(P),len(J)));np.add.at(full,(np.repeat(np.arange(len(P)),4),K.ravel()),W.ravel()); T=trimesh.Trimesh(P,F,process=False)
def surf(c,d):  # tia từ tâm thân ra ngoài → mặt da ngoài cùng trong khoảng đai
    l,ri,ti=T.ray.intersects_location([c],[d],multiple_hits=True); r=np.linalg.norm(l-c,axis=1) if len(l) else np.array([]); k=[i for i in range(len(r)) if .04<r[i]<.19]
    if not k: return None
    i=min(k,key=lambda i:r[i]); return r[i],ti[i],l[i]
def wt(ti,p): bc=trimesh.triangles.points_to_barycentric(T.triangles[[ti]],[p])[0].clip(0,1);return (bc/bc.sum())@full[F[ti]]
G=M['SANTA | Leather girth L.001']['attributes'];gp=acc(G['POSITION'])[1].astype(float);DZ=.085;gp[:,2]+=DZ   # dời từ háng sau ra giữa bụng
z0=(gp[:,2].min()+gp[:,2].max())/2;s=(abs(P[:,2]-z0)<.03)&(P[:,1]>.27);C=np.array([0,(P[s][:,1].min()+P[s][:,1].max())/2,z0]);print('tâm thân',C)
NA=72;ang=np.arange(NA)/NA*2*np.pi;R=np.zeros(NA);WW=np.zeros((NA,len(J)))
for i,a in enumerate(ang):
    q=[surf(C+[0,0,dz],np.array([np.cos(a),np.sin(a),0])) for dz in(-.034,-.018,0,.018,.034)];q=[x for x in q if x];assert q,i;R[i]=max(x[0] for x in q);WW[i]=np.mean([wt(x[1],x[2]) for x in q],0)
def sm(X,k):
    for _ in range(k): X=(np.roll(X,1,0)+2*X+np.roll(X,-1,0))/4
    return X
R=np.max([np.roll(R,k) for k in(-3,-2,-1,0,1,2,3)],0);R=sm(R,6);WW=sm(WW,6);LIFT=.017   # nằm trên lớp lông
def lerp(X,a): u=(a/(2*np.pi)*NA)%NA;i=int(u);f=u-i;return X[i%NA]*(1-f)+X[(i+1)%NA]*f
def four(w): i=np.argsort(-w)[:4];x=w[i]/w[i].sum();return i,x
def wput(A,w4,k4):
    a=g['accessors'][A['WEIGHTS_0']];mx={5126:1,5123:65535,5121:255}[a['componentType']];put(A['WEIGHTS_0'],w4 if mx==1 else np.round(w4*mx));put(A['JOINTS_0'],k4)
d=gp-C;ga=np.arctan2(d[:,1],d[:,0]);gr=np.hypot(d[:,0],d[:,1]);inner=np.zeros(len(gp))
for i in range(len(gp)): near=np.abs(np.angle(np.exp(1j*(ga-ga[i]))))<.16;inner[i]=gr[near].min()
np_=gp.copy();w4=[];k4=[]
for i in range(len(gp)):
    r=lerp(R,ga[i])+LIFT+min(gr[i]-inner[i],.012);np_[i,:2]=C[:2]+r*np.array([np.cos(ga[i]),np.sin(ga[i])]);k,w=four(lerp(WW,ga[i]));w4.append(w);k4.append(k)
put(G['POSITION'],np_);wput(G,np.array(w4),np.array(k4));a=g['accessors'][G['POSITION']];a['min']=np_.min(0).tolist();a['max']=np_.max(0).tolist();print('đai cũ',gp.min(0).round(3),gp.max(0).round(3),'mới',np_.min(0).round(3),np_.max(0).round(3))
hw=[M[k]['attributes'] for k in('SANTA | Flank hardware L.001','SANTA | Keeper mount L.001')];kp=acc(hw[1]['POSITION'])[1].astype(float);kp[:,2]+=DZ;e=kp[np.argmax(kp[:,0])]-C;ha=np.arctan2(e[1],e[0]);u=np.array([np.cos(ha),np.sin(ha)]);sh=(lerp(R,ha)+LIFT+.009)-np.hypot(e[0],e[1]);k,w=four(lerp(WW,ha))
for A in hw:
    p=acc(A['POSITION'])[1].astype(float);p[:,:2]+=u*sh;p[:,2]+=DZ;put(A['POSITION'],p);wput(A,np.tile(w,(len(p),1)),np.tile(k,(len(p),1)));a=g['accessors'][A['POSITION']];a['min']=p.min(0).tolist();a['max']=p.max(0).tolist()
A=M['SANTA | Collar hardware L.001']['attributes'];m=len(acc(A['POSITION'])[1]);wput(A,np.tile([1,0,0,0],(m,1)).astype(float),np.tile([J.index('spine_03.x'),0,0,0],(m,1)));print('trọng số đai',{J[i]:round(WW[:,i].mean(),2) for i in np.argsort(-WW.mean(0))[:8]});print('khoen dời',round(sh,4),'xương đai',[J[i] for i in k],w.round(2))
js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4);open(sys.argv[2],'wb').write(b'glTF'+struct.pack('<III',2,28+len(js)+len(B),len(js))+b'JSON'+js+struct.pack('<I',len(B))+b'BIN\0'+bytes(B))
