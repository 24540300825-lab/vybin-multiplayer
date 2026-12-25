"""Nhà Giáng sinh: thay đồ khối thô bằng món đẹp (Tripo / Poly Haven CC0) đã nướng ở thư mục props; tất cả chung MỘT vật liệu (một tấm atlas).
python3 house_swap.py <map vào.glb> <map ra.glb> <thư mục props>"""
import sys,math,numpy as np,cv2,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from glbkit import Glb
G=Glb(sys.argv[1]); OUT,D=sys.argv[2:4]
# ---- atlas 2048 × 3072 (ô 1024 hoặc 512)
CELL={'armchair':(0,0,1024),'easel':(1024,0,1024),'ginger':(0,1024,1024),'gifts':(1024,1024,512),'plant':(1536,1024,512),'basket':(1024,1536,512),'table':(1536,1536,512),'stand':(0,2048,512),'teapot':(512,2048,512)}; AW,AH=2048,2560
at={t:np.zeros((AH,AW,3),'u1') for t in 'cnr'}; at['n'][:]=(255,128,128); at['r'][:]=(0,220,255); PR={}
for k,(x,y,s) in CELL.items():
    z=np.load(f'{D}/{k}.npz'); u=z['U']*s; PR[k]=(z['P'],z['N'],np.c_[(u[:,0]+x)/AW,(u[:,1]+y)/AH],z['I'])
    for t in 'cnr': at[t][y:y+s,x:x+s]=cv2.resize(cv2.imread(f'{D}/{k}_{t}.png'),(s,s),interpolation=cv2.INTER_AREA)
M=len(G.j['materials']); G.j['materials'].append({'name':'XMT_Props','pbrMetallicRoughness':{'baseColorTexture':{'index':G.tex(at['c'],88,'XMT_c')},'metallicRoughnessTexture':{'index':G.tex(cv2.resize(at['r'],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),80,'XMT_r')},'metallicFactor':0},'normalTexture':{'index':G.tex(at['n'],88,'XMT_n'),'scale':.7},'extras':{'noSty':True}})
def inst(L):      # [(món, x, y, z, yaw độ, tỉ lệ)] → một phần lưới
    a=[[],[],[],[]]; k0=0
    for k,x,y,z,yaw,s in L:
        P,N,U,I=PR[k]; c,q=math.cos(math.radians(yaw)),math.sin(math.radians(yaw)); R=np.array([[c,0,q],[0,1,0],[-q,0,c]]); a[0].append(P*s@R.T+[x,y,z]); a[1].append(N@R.T); a[2].append(U); a[3].append(I+k0); k0+=len(P)
    return [np.concatenate(v) for v in a]
def put(node,L): i=G.node(node); P,N,U,I=inst(L); G.j['meshes'][G.j['nodes'][i]['mesh']]['primitives'].append(G.prim(P-G.off(i),N,U,I,M))
def move(node,test,d):
    for p,P,I,c in list(G.parts(node)):
        m=np.zeros(len(P),bool)
        for q in range(c.max()+1):
            v=np.unique(I[c==q]); X=P[v]
            if test(G.mat(p),X.min(0),X.max(0)): m[v]=1
        if not m.any(): continue
        P[m]+=d; Q=(P-G.off(G.node(node))).astype('<f4'); p['attributes']['POSITION']=G.wr(Q,5126,'VEC3',34962,min=Q.min(0).tolist(),max=Q.max(0).tolist()); p.get('extras',{}).get('vyQ',{}).pop('p',None); print('dời',node,G.mat(p),m.sum())
inb=lambda lo,hi,a,b:all(lo[i]>=a[i]-.02 and hi[i]<=b[i]+.02 for i in range(3))
# ghế bành + bàn tròn cạnh ghế
G.drop('XM_In_Armchair',lambda m,lo,hi:m in('XM_Plaid_Green','XM_Beam_Dark','XM_Beam_Honey','XM_Plaid_Red') or m=='XM_Fabric_Cream' and hi[0]<9.4); put('XM_In_Armchair',[('armchair',8.80,0,-4.20,35.6,1),('table',9.56,0,-4.425,20,1)])
# giá vẽ + đôn để cọ
G.drop('XM_In_Easel',lambda m,lo,hi:m in('XM_Canvas_White','XM_Paint_Sky','XM_Paint_Fir','XM_Beam_Honey')); put('XM_In_Easel',[('easel',9.86,0,-6.02,-25,1),('stand',10.12,0,-5.29,0,1)])
# giỏ củi
G.drop('XM_In_HearthProps',lambda m,lo,hi:m in('XM_Basket_Cane','XM_Soot','XM_Beam_Dark') and lo[0]>7); put('XM_In_HearthProps',[('basket',7.40,0,-6.31,0,1)])
# làng bánh gừng
G.drop('XMD5_Winter_Village_Console',lambda m,lo,hi:lo[1]>.62 and m!='XMD5_ClothCream'); put('XMD5_Winter_Village_Console',[('ginger',3.29,.628,-7.05,0,1)])
# chậu cây trên kệ (cây cũ lơ lửng) + kệ trái dời khỏi tranh
G.drop('XM_In_Shelves',lambda m,lo,hi:m=='XM_Pot_Clay'); G.drop('XMD8_NeedleSprays_XM_In_Shelves',lambda *a:True); DZ=-.52; left=lambda m,lo,hi:hi[0]<.4 and lo[2]>-3.95 and hi[2]<-2.85 and lo[1]>1.75
for nd in('XM_In_Shelves','XMD4_Shelf_Accents'): move(nd,left,[0,0,DZ])
put('XM_In_Shelves',[('plant',.15,2.10,-3.20+DZ,15,.95),('plant',.15,2.10,-3.62+DZ,140,.80),('plant',9.24,2.15,-7.27,60,.85),('plant',11.25,2.05,-1.04,200,.95),('plant',11.25,2.05,-1.46,310,.80)])
for nd in('XMD8_NeedleSprays_XM_In_CardDresser',): G.drop(nd,lambda *a:True)
G.drop('XMD6_Small_Contact_Repairs',lambda m,lo,hi:m=='XMD6_Wood' and (lo[0]>11 or lo[0]>10 and lo[1]>.7))
# ấm trà
G.drop('XMD5_Cocoa_Bar',lambda m,lo,hi:m=='XMD5_Mug' or m=='XMD5_DarkWood' and lo[1]>.95 or m=='XMD4_Brass' and lo[1]>1.15); put('XMD5_Cocoa_Bar',[('teapot',11.13,.93,-2.88,25,1.1)])
# quà dưới cây và góc gói quà
G.drop('XMD4_Tree_Gifts',lambda *a:True); G.drop('XMD5_Gift_Wrapping_Corner',lambda m,lo,hi:hi[0]<.64)
i=G.node('XMD5_Gift_Wrapping_Corner'); put('XMD5_Gift_Wrapping_Corner',[('gifts',.40,0,-3.03,12,.86),('gifts',2.46,0,-6.80,20,1),('gifts',1.93,0,-6.62,-35,.74)])
G.save(OUT)
