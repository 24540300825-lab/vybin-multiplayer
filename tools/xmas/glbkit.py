"""Đọc / sửa GLB của map: tách mảnh rời, bỏ mảnh theo vật liệu + vùng, thêm lưới mới."""
import json,struct,numpy as np,cv2
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
D={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
class Glb:
    def __init__(s,f): b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+n]); s.B=bytearray(b[28+n:28+n+s.j['buffers'][0]['byteLength']]); s.par={c:i for i,x in enumerate(s.j['nodes']) for c in x.get('children',[])}
    def rd(s,i): a=s.j['accessors'][i]; v=s.j['bufferViews'][a['bufferView']]; c=NC[a['type']]; t=np.dtype(D[a['componentType']]); return np.ndarray((a['count'],c),t,bytes(s.B),v.get('byteOffset',0)+a.get('byteOffset',0),(v.get('byteStride',c*t.itemsize),t.itemsize)).copy()
    def raw(s,d,t=None):
        while len(s.B)%4: s.B.append(0)
        s.j['bufferViews'].append({'buffer':0,'byteOffset':len(s.B),'byteLength':len(d),**({'target':t} if t else {})}); s.B.extend(d); return len(s.j['bufferViews'])-1
    def wr(s,a,ct,ty,t,**k): s.j['accessors'].append({'bufferView':s.raw(a.tobytes(),t),'componentType':ct,'count':a.size if ty=='SCALAR' else len(a),'type':ty,**k}); return len(s.j['accessors'])-1
    def node(s,n): return next(i for i,x in enumerate(s.j['nodes']) if x.get('name')==n)
    def off(s,i): return np.array(s.j['nodes'][i].get('translation',[0,0,0]),float)+(s.off(s.par[i]) if i in s.par else 0)
    def mat(s,p): return s.j['materials'][p['material']]['name']
    def pos(s,p): q=p.get('extras',{}).get('vyQ',{}).get('p'); a=s.rd(p['attributes']['POSITION']); return a/32767.*q[3]+q[:3] if q else a.astype('f8')
    def parts(s,name,mm=1.5):
        i=s.node(name); o=s.off(i)
        for p in s.j['meshes'][s.j['nodes'][i]['mesh']]['primitives']:
            P=s.pos(p)+o; I=s.rd(p['indices']).reshape(-1,3).astype(int); w=np.unique((P*1000/mm).round(),axis=0,return_inverse=True)[1].reshape(-1); e=w[I]; k=w.max()+1; c=connected_components(coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,2]])),(k,k)),False)[1][e[:,0]]; yield p,P,I,np.unique(c,return_inverse=True)[1]
    def drop(s,name,test):     # test(mat, lo, hi) → True = bỏ
        n=0; i=s.node(name); me=s.j['meshes'][s.j['nodes'][i]['mesh']]; kill=[]
        for p,P,I,c in s.parts(name):
            bad=[]
            for q in range(c.max()+1): X=P[I[c==q]].reshape(-1,3); bad.append(bool(test(s.mat(p),X.min(0),X.max(0))))
            bad=np.array(bad)[c]; n+=bad.sum()
            if bad.all(): kill.append(id(p))
            elif bad.any(): J=I[~bad]; p['indices']=s.wr(J.astype('<u2' if J.max()<65535 else '<u4').ravel(),5123 if J.max()<65535 else 5125,'SCALAR',34963)
        me['primitives']=[p for p in me['primitives'] if id(p) not in kill]; print('bỏ',name,n,'tam giác, còn',len(me['primitives']),'phần'); return n
    def tex(s,im,q,name): u=s.j.setdefault('extensionsUsed',[]); 'EXT_texture_webp' in u or u.append('EXT_texture_webp'); d=cv2.imencode('.webp',im,[cv2.IMWRITE_WEBP_QUALITY,q])[1].tobytes(); s.j['images'].append({'name':name,'mimeType':'image/webp','bufferView':s.raw(d)}); s.j['textures'].append({'sampler':s.j['textures'][0].get('sampler',0),'extensions':{'EXT_texture_webp':{'source':len(s.j['images'])-1}}}); return len(s.j['textures'])-1
    def ktx(s,d,name):      # {hậu tố: ảnh} → chỉ số texture KTX2 (KHR_texture_basisu)
        import subprocess,tempfile,os; t=tempfile.mkdtemp(); fs=[]; [(cv2.imwrite(f'{t}/x_{k}.png',a),fs.append(f'{t}/x_{k}.png')) for k,a in d.items()]; subprocess.run(['node',os.path.dirname(os.path.abspath(__file__))+'/ktx.mjs',*fs],check=True); o={}
        for e in('extensionsUsed','extensionsRequired'): u=s.j.setdefault(e,[]); 'KHR_texture_basisu' in u or u.append('KHR_texture_basisu')
        for k in d: b=open(f'{t}/x_{k}.ktx2','rb').read(); print('KTX2',name,k,d[k].shape[:2],len(b)>>10,'KB'); s.j['images'].append({'name':f'{name}_{k}','mimeType':'image/ktx2','bufferView':s.raw(b)}); s.j['textures'].append({'extensions':{'KHR_texture_basisu':{'source':len(s.j['images'])-1}},**({'sampler':0} if s.j.get('samplers') else {})}); o[k]=len(s.j['textures'])-1
        return o
    def prim(s,P,N,U,I,m): P=P.astype('<f4'); return {'attributes':{'POSITION':s.wr(P,5126,'VEC3',34962,min=P.min(0).tolist(),max=P.max(0).tolist()),'NORMAL':s.wr(N.astype('<f4'),5126,'VEC3',34962),'TEXCOORD_0':s.wr(U.astype('<f4'),5126,'VEC2',34962)},'indices':s.wr(I.astype('<u2' if len(P)<65535 else '<u4').ravel(),5123 if len(P)<65535 else 5125,'SCALAR',34963),'material':m}
    def add_node(s,name,prims,parent): s.j['meshes'].append({'name':name,'primitives':prims}); s.j['nodes'].append({'name':name,'mesh':len(s.j['meshes'])-1}); s.j['nodes'][parent].setdefault('children',[]).append(len(s.j['nodes'])-1); s.par[len(s.j['nodes'])-1]=parent
    def save(s,f):
        assert not s.j.get('skins')
        # dọn mesh rỗng: node không còn phần nào thì bỏ mesh
        for x in s.j['nodes']:
            if 'mesh' in x and not s.j['meshes'][x['mesh']]['primitives']: del x['mesh']
        used=sorted({x['mesh'] for x in s.j['nodes'] if 'mesh' in x}); mp={o:i for i,o in enumerate(used)}; s.j['meshes']=[s.j['meshes'][o] for o in used]
        for x in s.j['nodes']:
            if 'mesh' in x: x['mesh']=mp[x['mesh']]
        s.gc()
        while len(s.B)%4: s.B.append(0)
        s.j['buffers'][0]['byteLength']=len(s.B); J=json.dumps(s.j,separators=(',',':')).encode(); J+=b' '*(-len(J)%4); open(f,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(J)+len(s.B))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(s.B),b'BIN\0')+s.B); print(f.split('/')[-1],'KB',len(s.B)>>10)
    def gc(s):     # bỏ vật liệu / ảnh / dữ liệu không ai dùng
        j=s.j; ms=sorted({p['material'] for m in j['meshes'] for p in m['primitives'] if 'material' in p}); mp={o:i for i,o in enumerate(ms)}; j['materials']=[j['materials'][o] for o in ms]
        for m in j['meshes']:
            for p in m['primitives']:
                if 'material' in p: p['material']=mp[p['material']]
        def refs(o,f):
            if isinstance(o,dict):
                for k,v in o.items():
                    if k.endswith('Texture') and isinstance(v,dict) and 'index' in v: f(v)
                    refs(v,f)
            elif isinstance(o,list): [refs(v,f) for v in o]
        u=set(); refs(j['materials'],lambda v:u.add(v['index'])); u=sorted(u); mp={o:i for i,o in enumerate(u)}; refs(j['materials'],lambda v:v.__setitem__('index',mp[v['index']])); j['textures']=[j['textures'][o] for o in u]
        src=lambda t:next((t['extensions'][e] for e in('KHR_texture_basisu','EXT_texture_webp') if e in t.get('extensions',{})),t)
        im=sorted({src(t)['source'] for t in j['textures']}); mp={o:i for i,o in enumerate(im)}; [src(t).__setitem__('source',mp[src(t)['source']]) for t in j['textures']]; j['images']=[j['images'][o] for o in im]
        ac=sorted({a for m in j['meshes'] for p in m['primitives'] for a in [*p['attributes'].values(),p['indices'],*[v for t in p.get('targets',[]) for v in t.values()]]}|{sp[k] for a in j.get('animations',[]) for sp in a['samplers'] for k in('input','output')}|{v for x in j['nodes'] for v in x.get('extensions',{}).get('EXT_mesh_gpu_instancing',{}).get('attributes',{}).values()}); mp={o:i for i,o in enumerate(ac)}
        for m in j['meshes']:
            for p in m['primitives']: p['attributes']={k:mp[v] for k,v in p['attributes'].items()}; p['indices']=mp[p['indices']]; p.update({'targets':[{k:mp[v] for k,v in t.items()} for t in p['targets']]} if 'targets' in p else {})
        for a in j.get('animations',[]):
            for sp in a['samplers']: sp['input'],sp['output']=mp[sp['input']],mp[sp['output']]
        for x in j['nodes']:
            e=x.get('extensions',{}).get('EXT_mesh_gpu_instancing')
            if e: e['attributes']={k:mp[v] for k,v in e['attributes'].items()}
        j['accessors']=[j['accessors'][o] for o in ac]; bv=sorted({a['bufferView'] for a in j['accessors'] if 'bufferView' in a}|{i['bufferView'] for i in j['images'] if 'bufferView' in i}); mp={o:i for i,o in enumerate(bv)}; nb=bytearray(); nv=[]
        for o in bv:
            v=dict(j['bufferViews'][o]); d=s.B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
            while len(nb)%4: nb.append(0)
            v['byteOffset']=len(nb); nb.extend(d); nv.append(v)
        for a in j['accessors']: 
            if 'bufferView' in a: a['bufferView']=mp[a['bufferView']]
        for i in j['images']:
            if 'bufferView' in i: i['bufferView']=mp[i['bufferView']]
        j['bufferViews']=nv; s.B=nb
if __name__=='__main__':
    import sys; g=Glb(sys.argv[1])
    for n in sys.argv[2:]:
        print('##',n)
        for p,P,I,c in g.parts(n):
            for q in range(c.max()+1):
                X=P[I[c==q]].reshape(-1,3)
                if np.ptp(X,0).max()>.06: print(' ',g.mat(p),(c==q).sum(),X.min(0).round(2).tolist(),X.max(0).round(2).tolist())
