"""Ánh xạ lưới cũ → model Meshy + xuất gói thô. python3 kit_map.py <worldDump> <bake dir> <out raw dir>"""
import sys,json,os,glob,numpy as np,cv2
D,BK,OUT=sys.argv[1]+'/',sys.argv[2]+'/',sys.argv[3]; os.makedirs(OUT,exist_ok=True); TX=OUT+'/tex'; os.makedirs(TX,exist_ok=True)
me=json.load(open(D+'meta.json')); A=me['assets']; have={os.path.basename(f)[:-5]:json.load(open(f)) for f in glob.glob(BK+'*.json')}
CH=['chalet_a','chalet_b','chalet_c','chalet_d','chalet_e','chalet_f']; TW=['town_a','town_b','town_c','town_d','house_gable']
def cand(a):
    n=a['n']
    if a['k']=='far': return (['spruce_a','spruce_b'],None) if 'spruce' in n else (TW+['house_mansard','house_timber','grand_nordic','grand_brick'],(1.0,.8,1.1))
    if n.startswith('Chalet ') and n[7:9].isdigit(): return CH,(1.03,.86,1.2)
    if 'Turret' in n: return ['town_a','town_d'],(1.0,.86,1.2)
    if 'Townhouse' in n and 'Stepped' in n: return ['town_b','house_gable','town_d'],(1.04,.86,1.25)
    if 'arcade' in n and 'Townhouse' in n: return ['town_c','town_a'],(1.0,.86,1.2)
    T={'brick emporium':['grand_brick'],'mansard hotel':['house_mansard'],'guildhall':['house_gable','grand_nordic'],'timber inn':['house_timber'],'corner department':['grand_brick','house_mansard'],'Nordic townhouse':['grand_nordic']}
    for k,v in T.items():
        if k in n: return v,(1.02,.84,1.25)
    T={'Belfry':'belfry','town hall':'townhall','Opera':'opera','North terminal':'terminal','food hall':'foodhall','bandstand':'bandstand','Winter fountain':'fountain','Carousel':'carousel','Wintergarden':'wintergarden','Gas lantern':'lamp_single','double lantern':'lamp_double','bench':'bench','Bench':'bench','litter bin':'bin','fir trough':'planter','low fir hedge':'hedge','Gifts •':'gifts','Postal exchange':'townhall','Glassmakers':'foodhall','observatory':'observatory','Market • glazing':'market_hall','Square tree • snow':'fest_tree','Advent tree':'fest_tree','SRC • winter garden':'garden_shed','Final approach • obelisk':'obelisk','Crystal Exchange • entrance':'crystal','North Star Palace • entrance':'palace'}
    for k,v in T.items():
        if k in n: return [v],(1.04,.80,1.3)
    if n.startswith('Spruce'): return ['spruce_a','spruce_b'],None
    if n.startswith(('Chalet shell','Market booth','Festival chalet')): return ['stall_a','stall_b'],(1.0,.84,1.2)
    if 'pushcart' in n: return ['cart'],(1.0,.84,1.2)
MAP={}; ALL=[]; PLUS={}; FIX=('hedge','bench','planter','bin','gifts')
for a in A:
    if a['big'] or not (c:=cand(a)): continue
    ms=[m for m in c[0] if m in have]
    if not ms: continue
    P=np.fromfile(f"{D}{a['id']}.P.f32",'f4').reshape(-1,3); lo,hi=P.min(0),P.max(0); e=hi-lo; ce=(lo+hi)/2; L=[]
    if 'North Star Palace' in a['n']: e=np.array([e[0],e[1],49.6])
    if 'obelisk pair' in a['n']: ALL.append(a['id']); e=np.array([5.2,5.2,26.1])
    for m in ms:
        w,d,h=have[m]['ext']; rot=int(m=='wintergarden'); W0,D0=(d,w) if rot else (w,d)
        if c[1] is None: s=e[2]*(1.06 if m=='spruce_a' else .94); S=(s,s,s)
        else:
            k,a0,a1=c[1]; u=k*min(e[0]/W0,e[1]/D0)
            if m.startswith('lamp') or m=='obelisk': u=e[2]
            if m in FIX: u=e[0]/W0
            S=(np.clip(e[0]*k/W0,u,u*1.16),np.clip(e[1]*k/D0,u,u*1.16),u if m in FIX or m.startswith('lamp') or m=='obelisk' else u*np.clip(e[2]/(u*h),a0,a1))
        L.append([m,rot,*[round(float(v),4) for v in S],round(float(ce[0]),3),round(float(ce[1]),3),0 if lo[2]>-.3 or m in FIX else round(float(lo[2]),3)])
    if 'obelisk pair' in a['n']: L=[[*L[0][:5],x,L[0][6],L[0][7]] for x in(-18.,18.)]
    MAP[a['id']]=L; print(a['n'][:34].ljust(34),e.round(1),[(q[0],[round(q[2]*have[q[0]]['ext'][0],1),round(q[3]*have[q[0]]['ext'][1],1),round(q[4],1)]) for q in L][:3]) if '-v' in sys.argv else 0
DROP=[a['id'] for a in A if a['n'].startswith(('Stocked display','Lettering','Crates')) and ('stall_a' in have or 'stall_b' in have)]
has=lambda k:k in have
if has('palace'): DROP+=[a['id'] for a in A if a['id'] in(99,100,102,103,104,105,106)]
if has('crystal'): DROP+=[86,87,89]
CELLS=[a['id'] for a in A if has('fest_tree') and ('Square tree • coloured' in a['n'] or 'Fir bough' in a['n'])]      # chỉ bỏ phần cây quảng trường, phần cây Royal giữ nguyên
if has('garland_mast'): PLUS={a['id']:[['garland_mast',0,5.4,5.4,8.6,x,0,0] for x in(-7.45,7.45)] for a in A if 'avenue swag' in a['n']}
WIN=set(CH+TW+['house_mansard','house_timber','grand_brick','grand_nordic','townhall','opera','belfry','foodhall','terminal','market_hall','observatory','crystal','palace'])
ROY=None
if has('bough'): e=have['bough']['ext']; k=5.0/e[0]; ROY={'m':'bough','s':[round(k,4),round(k*.95,4),round(k*2.0,4)],'x':2.2,'z':round(-.62*k*2.0,3)}
J={'royal':ROY,'map':MAP,'all':ALL,'plus':PLUS,'drop':DROP,'dropCells':CELLS,'models':{}}; kb=0
def wr(n,im,q): 
    global kb; cv2.imwrite(f'{TX}/{n}.png',im,[cv2.IMWRITE_PNG_COMPRESSION,1]); kb+=im.shape[0]*im.shape[1]*4/3*(1 if min(im.shape[:2])>0 else 0)/1  # BC7 1 byte/điểm + mip
for m,inf in have.items():
    for l in(0,1):
        z=np.load(f'{BK}{m}_{l}.npz'); [np.ascontiguousarray(z[k].astype(t)).tofile(f'{OUT}/{m}_{l}.{k}') for k,t in(('P','f4'),('N','f4'),('U','f4'),('I','u4'))]
        c=cv2.imread(f'{BK}{m}_{l}_c.png',-1); a=c[:,:,3:]/255.; rgb=c[:,:,2::-1].astype('f4'); v=rgb.max(-1,keepdims=True)/255; g=rgb.mean(-1,keepdims=True); body=g+(rgb-g)*.90; am=np.array([255,176,66])*np.clip(.72+.40*v,0,1); wr(f'{m}_{l}',(body*(1-a)+am*a).clip(0,255).astype('u1')[:,:,::-1],76 if l==0 else 78)
        if l==0: n=cv2.imread(f'{BK}{m}_0_n.png'); n=cv2.resize(n,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) if n.shape[0]>=1024 else n; wr(m+'_n',n,78)
    c=cv2.imread(f'{BK}{m}_imp_c.png',-1).astype('f4'); c[:,:,:3]*=c[:,:,3:]/255; wr(m+'_i',c.astype('u1'),80); n=cv2.imread(f'{BK}{m}_imp_n.png'); wr(m+'_j',cv2.resize(n,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),76)
    J['models'][m]={'ext':inf['ext'],'win':2 if m.startswith('stall') else int(m in WIN),'em':int(m in WIN or m.startswith(('stall','lamp','garland_mast','obelisk','fest_tree'))),'snow':0 if m in('wreath','bow','drop','garland_b','gifts','cart','snowman','boat','lamp_single','lamp_double','bench','bin','garland_mast','fest_tree','bough') else 1,'imp':[inf['imp']['hx'],inf['imp']['hy']]}
json.dump(J,open(OUT+'/map.json','w')); print('model',len(have),'· ánh xạ',len(MAP),'lưới cũ · bỏ',len(DROP),'· bộ nhớ ảnh trên card ~',round(kb/1048576),'MB')
