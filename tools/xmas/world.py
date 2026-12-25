import sys,numpy as np,cv2,trimesh; sys.path.insert(0,'/home/claude/r3/tools/xmas'); from glbkit import Glb
def quat(q): x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def trs(x):
    M=np.eye(4)
    if 'matrix' in x: return np.array(x['matrix'],float).reshape(4,4).T
    M[:3,:3]=quat(x.get('rotation',[0,0,0,1]))*np.array(x.get('scale',[1,1,1])); M[:3,3]=x.get('translation',[0,0,0]); return M
class World:      # toàn bộ tam giác của map ở toạ độ thật + tên node
    def __init__(s,f,skip=()):
        s.G=G=Glb(f); wm={}
        def w(i): 
            if i not in wm: wm[i]=(w(G.par[i])@trs(G.j['nodes'][i])) if i in G.par else trs(G.j['nodes'][i])
            return wm[i]
        s.w=w; P,I,n,m=[],[],[],[]; k=0; s.names=[]
        for i,x in enumerate(G.j['nodes']):
            if 'mesh' not in x or x['name'] in skip: continue
            for p in G.j['meshes'][x['mesh']]['primitives']:
                q=G.pos(p); q=q@w(i)[:3,:3].T+w(i)[:3,3]; f_=G.rd(p['indices']).reshape(-1,3).astype(int); P.append(q); I.append(f_+k); k+=len(q); n+=[len(s.names)]*len(f_); m+=[p.get('material',0)]*len(f_)
            s.names.append(x['name'])
        s.P=np.concatenate(P); s.I=np.concatenate(I); s.n=np.array(n); s.m=np.array(m); s.wm=wm; s.R=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(s.P,s.I,process=False))
        e=np.cross(s.P[s.I[:,1]]-s.P[s.I[:,0]],s.P[s.I[:,2]]-s.P[s.I[:,0]]); s.fn=e/(np.linalg.norm(e,axis=1,keepdims=True)+1e-12)
    def ray(s,o,d):
        t,r,l=s.R.intersects_id(np.atleast_2d(o).astype(float),np.atleast_2d(d).astype(float),multiple_hits=False,return_locations=True); return t,r,l
def plan(f,out,ycut,x0,x1,z0,z1,S=100,ymin=-.1):
    w=World(f); G=w.G; gx=np.arange(x0,x1,1/S); gz=np.arange(z0,z1,1/S); X,Z=np.meshgrid(gx,gz); O=np.c_[X.ravel(),np.full(X.size,ycut),Z.ravel()]; t,r,l=w.ray(O,np.tile([0,-1.,0],(len(O),1))); rg=np.random.default_rng(2); C=rg.integers(90,235,(len(w.names),3)); im=np.zeros((X.size,3),'u1'); im[r]=(C[w.n[t]]*(.35+.65*np.clip((l[:,1]-ymin)/(ycut-ymin),0,1))[:,None]).astype('u1'); H=np.zeros(X.size); H[r]=l[:,1]; im=im.reshape(*X.shape,3).copy(); N=np.full(X.size,-1); N[r]=w.n[t]; N=N.reshape(X.shape); H=H.reshape(X.shape); im=cv2.resize(im,None,fx=1.6,fy=1.6,interpolation=0); S*=1.6
    for v in range(int(np.ceil(x0)),int(x1)+1): p=int((v-x0)*S); cv2.line(im,(p,0),(p,im.shape[0]),(255,255,255) if v%5==0 else (170,170,170),1); cv2.putText(im,str(v),(p+2,10),0,.4,(0,255,255),1)
    for v in range(int(np.ceil(z0)),int(z1)+1): p=int((v-z0)*S); cv2.line(im,(0,p),(im.shape[1],p),(255,255,255) if v%5==0 else (170,170,170),1); cv2.putText(im,str(v),(2,p+12),0,.4,(0,255,255),1)
    for i in np.unique(N):
        if i<0 or (N==i).sum()<120: continue
        yy,xx=np.nonzero(N==i); q=np.argmin((yy-yy.mean())**2+(xx-xx.mean())**2); h=np.percentile(H[N==i],90); cv2.putText(im,f'{w.names[i][:22]} {h:.2f}',(int(xx[q]*1.6)-30,int(yy[q]*1.6)),0,.36,(0,0,0),3,16); cv2.putText(im,f'{w.names[i][:22]} {h:.2f}',(int(xx[q]*1.6)-30,int(yy[q]*1.6)),0,.36,(255,255,255),1,16)
    cv2.imwrite(out,im)
if __name__=='__main__':
    m,out,*a=sys.argv[1:]; plan(f'/home/claude/r3/assets/map-{m}.glb',out,*map(float,a))
