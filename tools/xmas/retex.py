"""Làm lại lớp vật liệu tường / đá / gỗ của map Giáng sinh bằng vân thật Poly Haven (CC0): giữ ĐÚNG màu trung bình cũ, gỡ loang (lọc bỏ tần số thấp), thêm pháp tuyến + độ nhám. Không đụng lưới, vị trí, UV.
python3 retex.py <vào.glb> <ra.glb> <thư mục ảnh pht>"""
import sys,os,re,numpy as np,cv2; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from glbkit import Glb
A,B,D=sys.argv[1:4]; G=Glb(A); j=G.j
# tên vật liệu → (bộ vân, xoay 90, độ tương phản màu, lực pháp tuyến)
SET=[(r'Plaster','painted_plaster_wall',0,.030,.45),(r'Stone_Mortar','sandstone_cracks',0,.05,.45),(r'Stone_(Warm|Light)','sandstone_cracks',0,.075,.75),(r'(Beam_(Honey|Dark)|Floor_Board|Deck_Board|XMD\d_(Dark)?Wood|Frame_Pine|XMD5_DarkWood)','oak_veneer_01',1,.085,.40)]
SKIP=re.compile(r'Snow|Glow|Roof',re.I); srct=lambda t:j['textures'][t].get('extensions',{}).get('EXT_texture_webp',j['textures'][t])['source']
def im(t): v=j['bufferViews'][j['images'][srct(t)]['bufferView']]; o=v.get('byteOffset',0); return cv2.imdecode(np.frombuffer(bytes(G.B[o:o+v['byteLength']]),'u1'),1)
wrap=lambda a,s:cv2.GaussianBlur(np.pad(a,((s*3,)*2,(s*3,)*2),'wrap'),(0,0),s)[s*3:-s*3,s*3:-s*3]
C={}
def detail(k,rot):
    if (k,rot) not in C:
        c,n,r=[cv2.imread(f'{D}/{k}_{t}.jpg') for t in 'cnr']; L=cv2.cvtColor(c,cv2.COLOR_BGR2GRAY).astype('f4'); L=L-wrap(L,60); L=np.clip(L/L.std(),-3,3); R=r[:,:,0].astype('f4'); R-=wrap(R,60); n=n[:,:,::-1].astype('f4')/127.5-1; n[...,:2]-=n[...,:2].mean((0,1))
        if rot: L,R=np.rot90(L).copy(),np.rot90(R).copy(); n=np.rot90(n).copy(); n=np.stack([-n[...,1],n[...,0],n[...,2]],2)
        n=cv2.resize(n,(512,512),interpolation=cv2.INTER_AREA); n/=np.linalg.norm(n,axis=2,keepdims=True); C[k,rot]=(L,R,G.tex(((n*.5+.5)*255).round().astype('u1')[:,:,::-1],88,f'PH_{k}_n'))
    return C[k,rot]
TC={}; TR={}; cnt=0
for m in j['materials']:
    p=m.get('pbrMetallicRoughness',{}); b=p.get('baseColorTexture')
    if SKIP.search(m['name']) or not b or b.get('texCoord',0): continue
    s=next((s for s in SET if re.search(s[0],m['name'])),None)
    if not s: continue
    o=im(b['index']); 
    if o is None or min(o.shape[:2])<200 or o.shape[0]!=o.shape[1] or cv2.cvtColor(o,cv2.COLOR_BGR2GRAY).std()>34: print('  bỏ qua',m['name'],None if o is None else (o.shape,o.std().round())); continue
    L,R,tn=detail(s[1],s[2]); av=o.reshape(-1,3).mean(0); key=(s[1],s[3],*(av/3).round().astype(int))
    if key not in TC: q=av[None,None]*(1+L[...,None]*s[3]*np.array([1.12,1,.9])); TC[key]=G.tex(q.clip(0,255).astype('u1'),84,'PH_'+m['name'])
    b['index']=TC[key]; mt=p.get('metallicRoughnessTexture')
    if mt and not mt.get('texCoord',0):
        r=im(mt['index']); g,me=r[:,:,1].mean(),r[:,:,0].mean(); kr=(s[1],int(g/6),int(me/8))
        if kr not in TR: x=np.zeros((256,256,3),'f4'); x[...,2]=255; x[...,1]=g+cv2.resize(R,(256,256),interpolation=cv2.INTER_AREA)*.7; x[...,0]=me; TR[kr]=G.tex(x.clip(0,255).astype('u1'),80,'PH_r')
        mt['index']=TR[kr]
    if m.get('normalTexture') and not m['normalTexture'].get('texCoord',0): m['normalTexture'].update({'index':tn,'scale':s[4]})
    cnt+=1
print(A.split('/')[-1],'đổi',cnt,'vật liệu ·',len(TC),'màu',len(TR),'nhám'); G.save(B)
