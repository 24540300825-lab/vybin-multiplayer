# Xưởng mộc của ông già Noel: bào, cưa, ê tô, đồ chơi đang làm dở — gỗ ấm · đỏ dụng cụ · kem
import sys,os; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from roomkit import *; import artkit as K
B=os.environ.get('BASE','/home/claude/tripo/base'); OUT=sys.argv[1]; RD='#a8483c'; GN='#5c7356'; CR='#efe3cc'; WO='#9a6f48'; lo=dict(px=256)
def fix(g):
    g.drop('Tool_Wall',lambda m,a,b:b[0]-a[0]<1); g.drop('Material_Shelf',lambda m,a,b:b[0]-a[0]<1); g.drop('Reference_Shelf',lambda m,a,b:m.startswith('CH_book'))
    g.drop('Craft_Table',lambda m,a,b:(a[1]>.925 and m!='L2_Paper') or m=='L2_White' or (m=='Stylized  wood' and a[1]>.235 and b[1]<.31) or (m not in('Stylized  wood','L2_Felt_Green','L2_Paper')))
src=pre(f'{B}/map-workshop.glb',fix,'workshop'); R=Room(src,skip={'Easel','Pinboard'}); R.dropn('Pinboard')
R.tint('CH_mustard',RD); R.tint('CH_terracotta','#b08458'); R.tint('CH_sage',GN); R.tint('CH_mat','#7d8f74')
SP=R.spines('spW',['#7a3b31','#efe3cc','#5c7356','#9a6f48','#c39a55','#3f4f45','#b56a4c','#d8c6a2'],11); fr='#6a4630'
# --- bảng dụng cụ: cưa, búa, khoan tay, bản vẽ
yb=1.76; W=lambda n,x,y,**k:R.wall(n,(x,-4.4),'-z',y,off=.002,**k)
T=dict(px=256,val=1.75,sat=.85); W('handsaw_wood',1.45,2.12,py=90,sc=1.25,**T); W('wooden_hammer_01',1.98,2.08,sc=1.55,roll=6,**T); W('wooden_hammer_01',2.24,2.08,sc=1.3,roll=-5,**T); W('vintage_hand_drill',2.54,2.0,sc=1.25,**T); W('measuring_tape_01',1.22,1.58,py=90,sc=1.5,px=256); W('magnifying_glass_01',1.58,1.55,sc=1.2,px=256); W('hand_plane_no4',2.12,1.45,roll=90,sc=1.1,**T)
R.art('bv1',K.plans(),(3.18,-4.4),'-z',2.02,.80,.60,fr,mat=.02,px=288); R.art('bv2',K.plans(bg='#3a5f55',kind='x'),(4.0,-4.4),'-z',2.06,.62,.47,fr,mat=.02,px=256); R.art('bv3',K.botanic('fern'),(3.9,-4.4),'-z',1.45,.30,.40,fr,px=192)
W('hand_plane_no4',2.05,1.50,roll=90,sc=1.0,px=256) if 0 else None
# --- bàn nguội
R.put('carved_wooden_elephant',2.48,-4.70,1.2,yaw=-30,sc=2.6,tint=WO,**lo); R.put('wooden_lantern_01',2.58,-4.92,1.2,sc=.6,**lo) if 0 else None; R.put('bench_vice_01',1.46,-4.50,yaw=0,sc=1.0,y=.60,check=False,**lo); R.put('hand_plane_no4',1.96,-4.62,1.2,yaw=24,**lo); R.put('metal_toolbox',3.74,-4.74,1.4,yaw=-8,tint=RD,px=256); R.put('wooden_bucket_01',2.95,-4.72,sc=.9,tint=WO,**lo); R.put('wooden_crate_01',2.0,-4.80,.5,sc=.9,tint=WO,**lo)
# --- kệ vật liệu: thùng gỗ, đồ chơi xong, lọ sơn
Y=[.04,.59,1.14,1.69]; P=lambda n,x,l,**k:R.put(n,x,-4.83,Y[l]+.5,**k)
P('wooden_crate_01',5.50,0,sc=.95,tint=WO,**lo); P('wicker_basket_02',6.18,0,sc=1.35,**lo); P('metal_toolbox',6.75,0,tint=GN,**lo); P('wooden_crate_02',7.40,0,yaw=90,sc=.62,**lo)
P('toys',5.62,1,sc=.52,yaw=0,px=512); P('wooden_lantern_01',6.42,1,sc=.72,**lo); P('watering_can_metal_01',6.86,1,yaw=70,**lo); P('planter_pot_clay',7.30,1,**lo); P('jug_01',7.64,1,yaw=30,**lo)
R.books(SP,5.08,5.62,-4.84,Y[2]+.3,'+z',(.19,.28),.18,seed=3); P('garden_gnome',5.86,2,sc=.74,sat=.8,**lo); P('carved_wooden_elephant',6.20,2,sc=2.6,yaw=15,tint=WO,**lo); P('horse_statue_01',6.58,2,sc=1.35,tint=CR,**lo); P('shipm',7.05,2,sc=.70,px=512); P('pot_enamel_01',7.55,2,**lo)
P('wicker_basket_02',5.35,3,sc=1.1,yaw=10,**lo); P('ceramic_vase_02',5.80,3,sc=1.1,tint=RD,**lo); P('ceramic_vase_04',6.08,3,tint=CR,**lo); P('mantel_clock_01',6.55,3,sc=1.1,val=1.5,sat=.8,**lo); P('brass_pot_01',7.02,3,**lo); P('ceramic_vase_01',7.36,3,tint=GN,**lo); P('stationery_supplies',7.66,3,**lo)
# --- bàn chế tạo: tàu gỗ đang sơn, bản vẽ, hộp quà
R.rug('kW',K.kilim('#eadcc2',['#a8574a','#6f8566','#cfa65a'],600,900,border='#a8574a'),4.0,-1.55,2.2,3.3,yaw=90,y=0)
R.put('toys',4.48,-1.78,1.4,sc=.58,yaw=-14,px=512); R.put('stationery_supplies',3.12,-2.05,1.4,yaw=30,sc=1.1,**lo); R.put('measuring_tape_01',3.96,-1.42,1.4,yaw=60,sc=1.2,**lo); R.put('wooden_hammer_01',3.30,-1.42,1.4,lie='back',yaw=70,**lo); [R.put('jug_01' if i==9 else 'ceramic_vase_02',3.46+.13*i,-2.12,1.4,sc=.42,tint=t,**lo) for i,t in enumerate((RD,GN,'#d9b25a',CR))]
R.put('wooden_crate_02',3.55,-1.75,.7,yaw=90,sc=.72,**lo); R.put('gifts',4.45,-1.75,.7,sc=.62,px=512) if 0 else R.put('wicker_basket_02',4.4,-1.75,.7,sc=1.3,**lo)
# --- giá vẽ, kệ đồ chơi hoàn thiện, quà chờ giao
R.put('easel',6.30,-1.62,px=512); R.reseat('Easel',(6.30,1.60,-1.62),(.7,1.5,.5))
R.put('toyshelf',.50,-4.10,yaw=90,px=1024,sat=.74,val=1.12); R.put('gifts',7.55,-2.05,px=512,sat=.9,yaw=-20); R.put('backpack',7.9,-2.6,yaw=-70,sat=.8,px=512) if 0 else None
R.put('wooden_ladder',7.62,-3.85,yaw=-78,sc=1.12,px=512); R.put('tool_cart',1.72,-2.95,yaw=8,px=512,sc=.80); R.put('metal_toolbox',1.55,-2.95,1.2,yaw=20,tint=RD,**lo); R.put('wooden_lantern_01',.46,-1.10,1.2,yaw=70,sc=.8,**lo)
R.put('wooden_stool_02',1.55,-1.55,sc=1.5,yaw=30,tint=WO,**lo); R.put('wooden_bucket_01',2.42,-.72,sc=.75,yaw=50,tint=WO,**lo) if 0 else None
for i,(a,b,y) in enumerate(((-2.68,-1.92,.08),(-2.68,-2.20,.46),(-2.46,-1.92,.84),(-2.68,-2.36,1.62))): R.books(SP,a,b,.35,y+.2,'+x',(.19,.28),.18,seed=60+i,y=y)
R.art('w1',K.plans(bg='#7a3b31',kind='x'),(7.8,-1.35),'+x',1.65,.85,.64,fr,mat=.02,px=256); R.art('w2',K.hills('#efe3cc','#6d8a94',['#dfe6e2','#b9c9c4','#5c7356','#3f4f45'],seed=6),(.8,-.95),'-x',1.68,.85,.62,fr,mat=.07,px=256)
R.save(OUT,sat=.92)
