"""Thay phần lưới của một node trong map GLB bằng món nướng từ tripo_prop.py, giữ nguyên node, vị trí và các phần khác.
python3 swap_prop.py <map vào.glb> <map ra.glb> <node> <prop.npz> <tên vật liệu bỏ, …> <tâm x,y đáy,z trong toạ độ map> <tên vật liệu mới> [kim loại 0/1]"""
import sys,json,struct,numpy as np,cv2
GI,GO,NODE,NPZ,DROP,AT,MN=sys.argv[1:8]; ME=float(sys.argv[8]) if len(sys.argv)>8 else 0; DROP=DROP.split(','); AT=np.array([float(v) for v in AT.split(',')],'f4')
b=open(GI,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=bytearray(b[28+n:28+n+j['buffers'][0]['byteLength']])
def bv(d,t=None):
    while len(B)%4: B.append(0)
    v={'buffer':0,'byteOffset':len(B),'byteLength':len(d)}; v.update({'target':t} if t else {}); B.extend(d); j['bufferViews'].append(v); return len(j['bufferViews'])-1
def ac(a,ct,ty,t,**k): j['accessors'].append({'bufferView':bv(a.tobytes(),t),'componentType':ct,'count':len(a) if ty!='SCALAR' else a.size,'type':ty,**k}); return len(j['accessors'])-1
def tex(p,q,s=None):
    m=cv2.imread(p); m=cv2.resize(m,(s,s),interpolation=cv2.INTER_AREA) if s else m; d=cv2.imencode('.webp',m,[cv2.IMWRITE_WEBP_QUALITY,q])[1].tobytes(); j['images'].append({'name':p.split('/')[-1][:-4],'mimeType':'image/webp','bufferView':bv(d)}); j['textures'].append({'sampler':j['textures'][0].get('sampler',0),'extensions':{'EXT_texture_webp':{'source':len(j['images'])-1}}}); return len(j['textures'])-1
nd=next(x for x in j['nodes'] if x.get('name')==NODE); T=np.array(nd.get('translation',[0,0,0]),'f4'); assert 'rotation' not in nd and 'scale' not in nd; me=j['meshes'][nd['mesh']]; z=np.load(NPZ); P=(z['P']+AT-T).astype('<f4'); r=NPZ[:-4]
k0=len(me['primitives']); me['primitives']=[p for p in me['primitives'] if j['materials'][p['material']]['name'] not in DROP]; print('bỏ',k0-len(me['primitives']),'phần, giữ',[j['materials'][p['material']]['name'] for p in me['primitives']])
Nq=np.c_[np.round(z['N']*127),np.zeros(len(P))].astype('i1'); vN={'bufferView':bv(Nq.tobytes(),34962),'componentType':5120,'normalized':True,'count':len(P),'type':'VEC3'}; j['bufferViews'][-1]['byteStride']=4; j['accessors'].append(vN); iN=len(j['accessors'])-1
j['materials'].append({'name':MN,'pbrMetallicRoughness':{'baseColorTexture':{'index':tex(r+'_c.png',88)},'metallicRoughnessTexture':{'index':tex(r+'_r.png',80,512)},'metallicFactor':ME},'normalTexture':{'index':tex(r+'_n.png',90),'scale':.6},'extras':{'noSty':True}})
me['primitives'].append({'attributes':{'POSITION':ac(P,5126,'VEC3',34962,min=P.min(0).tolist(),max=P.max(0).tolist()),'NORMAL':iN,'TEXCOORD_0':ac(z['U'].astype('<f4'),5126,'VEC2',34962)},'indices':ac(z['I'].astype('<u2').ravel(),5123,'SCALAR',34963),'material':len(j['materials'])-1})
while len(B)%4: B.append(0)
j['buffers'][0]['byteLength']=len(B); J=json.dumps(j,separators=(',',':')).encode(); J+=b' '*(-len(J)%4); open(GO,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(J)+len(B))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(B),b'BIN\0')+B); print('KB',len(b)>>10,'→',(28+len(J)+len(B))>>10)
