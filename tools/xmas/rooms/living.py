# Sáng Chủ nhật: bánh vừa nướng, trà đang pha, sách đọc dở — vàng mù tạt dịu · xanh xô thơm · gỗ sồi · đất nung
import sys,os; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from roomkit import *; import artkit as K
B=os.environ.get('BASE','/home/claude/tripo/base'); OUT=sys.argv[1]; T='/home/claude/tripo/'; MU='#c39a45'; SG='#8fa384'; TC='#b98060'; OAK='#a87c52'; CR='#efe4cf'
R=Room(f'{B}/map-living.glb'); N=[x.get('name','') for x in R.G.j['nodes']]
D=[n for n in N if (n.startswith(('Sofa_','Jar','Mezz_Armchair','CT_Bowl','CT_Orange','Bed_Bookshelf_Book','Bed_LowShelf_Book','SideBox','Fruit','Mezz_SideTable','Living_Rug','Mezz_Rug','Bedroom_Rug','Duvet','Throw')) or n in('Book','Book.001','Book.002','CT_Mug','Bedside_Clock','Kettle','Kettle_Handle')) and not n.startswith('Sofa_Seat')]
D=[n for n in D if any(x.get('name')==n and 'mesh' in x for x in R.G.j['nodes'])]
R=Room(f'{B}/map-living.glb',skip=set(D)|{'Sofa_Seat','Sofa_Seat.001'}); R.dropn(*D)
# --- palette: bớt gắt vàng / cam, tường kem ấm
R.tint('CH_sofa',MU); R.tint('CH_curtain','#d3b06a'); R.tint('CH_orange','#b08458'); R.tint('CH_terracotta','#b88468')
SP=R.spines('spL',['#8c3f2e','#c39a45','#5f7a68','#e4d6b8','#39505a','#a9724a','#8fa384','#6a4a3a'],3); lo=dict(px=256)
# --- góc tiếp khách
R.put('sofa3',7.0,-2.45,yaw=-90,y=0,tint=MU,px=512,rough=235,check=False)
for n,z in(('Sofa_Seat.001',-2.98),('Sofa_Seat',-1.92)): R.reseat(n,(6.86,.47,z),(.3,.08,.5))
R.pillow(SG,7.03,-3.17,1.2,y=.52,tilt=-16,yaw=-78); R.pillow(TC,7.03,-1.72,1.2,y=.52,w=.42,h=.42,tilt=-16,yaw=-104,pat='ô')
R.rug('kL',K.kilim('#eee2ca',['#b98a72','#cdb072','#8b9f8c'],600,830),5.65,-2.45,2.6,3.6,y=0)
R.put('tea_set_01',5.5,-2.66,1.2,yaw=90,sc=.8,px=512); R.stack(SP,5.5,-2.02,1.2,3,yaw=84,seed=4); R.put('blanketbasket',8.02,-1.62,sat=.55,val=.95,px=512); R.put('Rockingchair_01',8.2,-2.72,yaw=18,px=512,tint=OAK)
R.pillow(SG,8.17,-2.80,.9,w=.36,h=.36,t=.10,tilt=-20,yaw=18,pat='sọc')
R.put('mantel_clock_01',2.68,-1.36,1,yaw=90,val=1.7,sat=.8,**lo); R.put('ceramic_vase_04',2.62,-2.98,1,val=.93,tint='#e6dccb',**lo); R.put('standing_picture_frame_02',2.66,-2.72,1,yaw=70,**lo)
R.put('side_table_tall_01',1.36,-4.42,tint=OAK,px=256); R.put('antique_ceramic_vase_01',1.36,-4.42,1.5,sc=.8,**lo)
# --- bếp
R.put('brass_pot_01',2.44,-7.70,1.84,sc=.8,**lo); R.put('jug_01',2.82,-7.71,1.84,yaw=20,**lo); R.put('pot_enamel_01',3.12,-7.71,1.84,yaw=8,**lo)
R.put('ceramic_vase_02',2.36,-7.72,2.4,sc=.8,tint='#d9cdb8',**lo); R.put('wicker_basket_02',2.72,-7.70,2.4,sc=.72,**lo); R.put('ceramic_vase_01',3.0,-7.72,2.4,sc=.78,tint=SG,**lo); R.put('brass_vase_03',3.18,-7.72,2.4,**lo)
R.put('vintage_electric_kettle',2.80,-7.52,1.3,yaw=-35,sat=.9,val=1.1,**lo); R.put('wicker_basket_02',7.72,-7.55,2.7,sc=1.1,yaw=30,**lo); R.put('wooden_candlestick',6.22,-7.70,1.3,sc=.9,**lo)
R.put('breadboard',4.88,-5.98,1.4,yaw=-15,px=512,sat=.72,val=.84); R.put('croissant',5.36,-6.06,1.4,yaw=30,**lo); R.put('croissant',5.38,-5.93,1.4,yaw=-14,**lo)
R.put('wooden_bowl_01',3.60,-6.03,1.4,**lo); [R.put('food_apple_01',3.60+a,-6.03+b,1.4,yaw=c,sc=.85,**lo,check=False) for a,b,c in((-.05,.03,0),(.05,.035,90),(.0,-.055,200))]; R.put('carrot_cake',4.28,-6.05,1.4,sc=1.05,**lo)
# --- tường: tranh lá, đồi nắng
fr='#9a6b40'; R.art('dương xỉ',K.botanic('fern'),(2.6,-6.55),'-x',1.62,.44,.60,fr); R.art('bạch đàn',K.botanic('euca',seed=5),(2.6,-5.88),'-x',1.62,.44,.60,fr)
R.put('vintage_wooden_drawer_01',9.44,-5.42,yaw=-90,sc=.70,px=512,tint='#b08a5c'); R.put('vintage_oil_lamp',9.55,-5.78,1.4,val=1.05,**lo); R.stack(SP,9.46,-5.10,1.4,4,yaw=80,seed=8); R.put('brass_vase_01',9.55,-5.42,1.4,sc=.6,**lo)
R.art('đồi nắng',K.hills('#dd9a48','#f1dfc4',['#d2bd92','#a5b594','#7f9782','#bd7350']),(9.3,-5.42),'+x',1.62,.95,.68,fr,mat=.06)
# --- gác: góc đọc
R.rug('kM',K.rings(['#eadfc8','#9aab93','#cdb072']),2.9,-5.1,2.5,1.75,y=3.10,round_=True)
for x,a in((1.86,82),(3.95,-82)): R.put('armchair',x,-5.1,3.6,yaw=a,y=3.10,tint=MU,px=512,rough=235)
R.put('table56',2.9,-5.12,3.6,tint=OAK,px=256,y=3.12); R.put('teapot',2.86,-5.26,4,sc=.85,**lo); R.stack(SP,2.96,-4.96,4,2,yaw=20,seed=5)
R.pillow(SG,1.72,-5.1,4,w=.38,h=.38,t=.12,tilt=-14,yaw=82,y=3.55)
for i,(a,b,y) in enumerate(((2.86,3.66,3.18),(2.86,3.28,3.54),(2.86,3.72,3.91),(3.10,3.72,4.27),(2.86,3.36,4.64))): R.books(SP,a,b,-7.69,y+.2,'+z',(.19,.29),.17,seed=20+i,y=y)
R.put('carved_wooden_elephant',3.50,-7.68,3.8,sc=1.7,yaw=20,**lo); R.put('ceramic_vase_04',2.95,-7.70,4.55,sc=.75,tint=TC,**lo); R.put('Camera_01',3.56,-7.68,4.9,**lo)
for i,(a,b,y) in enumerate(((5.42,6.28,3.18),(5.42,5.86,3.42),(5.80,6.28,3.67),(5.42,6.1,3.91),(5.42,5.8,4.16))): R.books(SP,a,b,-7.69,y+.1,'+z',(.145,.195),.17,seed=40+i,y=y)
R.put('jug_01',6.08,-7.68,3.6,sc=.8,**lo); R.put('brass_vase_03',5.55,-7.68,3.85,sc=.9,**lo); R.put('seadogs_compass',6.12,-7.66,4.35,sc=1.3,**lo); R.put('horse_statue_01',5.62,-7.69,4.8,sc=1.2,**lo); R.stack(SP,6.02,-7.69,4.8,3,seed=9)
# --- giường
R.quilt('#a3b39c',7.03,8.67,-7.02,-5.74,3.62,fold=('#efe4cf',.16)); R.quilt('#c9a45c',7.02,8.68,-6.28,-5.75,3.62,drop=.27,pat='sọc',seed=3,n=20,lift=.074,out=.03)
R.rug('kB',K.kilim('#e6dac2',['#a9b69c','#d6c08c','#c9a48c'],600,900,border='#a9b69c'),7.85,-6.3,1.9,2.8,top=3.2,yaw=90,y=3.10)
[R.pillow(CR,x,-7.40,4,w=.66,h=.42,t=.13,tilt=-62) for x in(7.45,8.25)]; R.pillow(SG,7.66,-7.18,4.2,w=.42,h=.42,t=.13,tilt=-38,pat='sọc'); R.pillow(MU,8.06,-7.17,4.2,w=.36,h=.36,t=.12,tilt=-38)
R.stack(SP,9.10,-7.6,4,2,seed=12); R.put('standing_picture_frame_02',8.92,-7.72,4,yaw=-20,**lo)
R.art('hoa',K.botanic('flower',fl='#cf8a6a',seed=4),(1,-5.62),'-x',4.62,.46,.62,fr); R.art('bạch đàn',K.botanic('euca'),(1,-4.96),'-x',4.62,.46,.62,fr) if 0 else None
R.art('khối',K.shapes('#efe4d0',['#bd7350','#8fa384','#cfa65a','#5b4636']),(9.0,-5.9),'+x',4.62,.52,.70,fr)
R.save(OUT)
