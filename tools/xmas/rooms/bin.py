# Người hay đi: máy ảnh, va li, ukulele, la bàn, tàu gỗ — xanh rừng · óc chó · cam rỉ · sắt đen
import sys,os; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from roomkit import *; import artkit as K
B=os.environ.get('BASE','/home/claude/tripo/base'); OUT=sys.argv[1]; GR='#6f805e'; RU='#b57c50'; CR='#e9dcc4'; WA='#8a6244'; lo=dict(px=256)
def fix(g):
    for n in('Bookshelf','Reference_Shelf'): g.drop(n,lambda m,a,b:m.startswith('CH_book'))
    g.drop('Bed',lambda m,a,b:m in('CH_terracotta','CH_duvet','CH_cream')); g.drop('Coffee_Table',lambda m,a,b:m.startswith('CH_book') or m in('CH_cream','CH_terracotta','CH_art2')); g.drop('Bar_Counter',lambda m,a,b:m in('CH_mustard','CH_terracotta') or (m=='CH_cream' and a[1]>.9))
src=pre(f'{B}/map-bin.glb',fix,'bin'); D=['Living_Rug','Bedroom_Rug','Kettle','Print_0','Print_1','Print_2','Bedside_Clock']
R=Room(src,skip=set(D)|{'Sofa'}); R.dropn(*D)
SP=R.spines('spB',['#5b4636','#6f805e','#b4714a','#d9c9a4','#33473f','#8a6244','#3f4f5c','#c39a55'],5); fr='#4a3526'
# --- phòng khách
R.put('sofa3',5.92,-2.2,yaw=90,y=0,tint=GR,px=512,rough=235,sc=.95); R.reseat('Sofa',(5.92,.36,-2.2),(.84,.2,2.1))
R.pillow(RU,5.90,-2.90,1,y=.50,tilt=-16,yaw=78); R.pillow(CR,5.90,-1.50,1,y=.50,w=.42,h=.42,tilt=-16,yaw=102,pat='sọc')
R.rug('kX',K.kilim('#e6d8bd',['#a87549','#5f7058','#c9a35e'],600,850,border='#5f7058'),6.85,-2.2,2.5,3.5,y=0)
R.put('vintage_video_camera',7.08,-2.52,1,yaw=-120,sc=1.4,**lo); R.put('seadogs_compass',7.06,-1.86,1,yaw=-80,sc=1.5,**lo); R.put('postcard_set_01',7.06,-2.18,1,yaw=8,sc=.62,**lo); R.stack(SP,7.10,-2.18,1,2,yaw=80,seed=3) if 0 else None
R.put('Camera_01',8.28,-1.52,1,yaw=-80,sc=1.1,**lo); R.stack(SP,8.28,-2.90,.9,3,yaw=88,seed=4)
# --- góc người đi: thảm, ghế bành da, quả địa cầu trên rương, kính thiên văn
R.rug('tròn đi',K.rings(['#e4d6bb','#6b7b60','#a87549']),3.05,-2.35,2.5,2.5,y=0,round_=True)
R.put('mid_century_lounge_chair',3.58,-2.30,yaw=-55,px=512,tint='#a5714a',sc=.92); R.put('treasure_chest',2.42,-3.22,yaw=24,px=512,sc=.80); R.put('globe',2.42,-3.22,1.2,sc=.92,yaw=-30,px=512,sat=.7); R.put('table56',4.30,-3.16,tint=WA,**lo); R.stack(SP,4.28,-3.18,1,3,seed=7); R.put('jug_01',4.30,-2.92,1,sc=.6,**lo) if 0 else None
R.put('telescope',2.72,-1.0,yaw=150,px=512,sat=.62,val=.95)
R.put('backpack',2.34,-4.52,yaw=14,px=512,sat=.8); R.put('vintage_suitcase',1.72,-4.62,yaw=-6,sc=1.25,**lo); R.put('vintage_suitcase',1.72,-4.62,1,yaw=8,sc=1.0,tint='#a5714a',lie=None,**lo)
# --- tường phòng tắm nhìn ra bếp: ukulele, phi tiêu
R.wall('Ukulele_01',(3.0,-5.42),'-x',1.55,sc=1.15,px=256); R.art('b11',K.hills('#f0d9a8','#8fa79c',['#b9b089','#7f8f70','#4f6350','#33473f'],seed=12),(3.0,-6.22),'-x',1.62,.70,.52,fr,px=224)
# --- vách phải dưới gác: tủ thuốc bắc cũ, tàu gỗ, bản đồ
R.put('vintage_wooden_drawer_01',9.42,-6.02,yaw=-90,sc=.74,px=512,tint=WA); R.put('SHIP' if 0 else 'shipm',9.46,-6.18,1.4,yaw=-90,px=512); R.put('brass_candleholders',9.5,-5.6,1.4,**lo) if 0 else None; R.put('binoculars',9.40,-5.62,1.4,yaw=-60,sc=.9,**lo)
R.art('bản đồ',K.chart(),(9.3,-6.02),'+x',1.82,1.15,.80,fr,mat=.05,px=320)
# --- tường cầu thang: ảnh những chuyến đi
for i,(z,y,w,h,im) in enumerate(((-.70,2.05,.62,.48,K.hills('#e0a35c','#e9ddc4',['#b9b089','#7f8f70','#4f6350','#a87549'],seed=3)),(-1.45,2.75,.46,.60,K.botanic('fern',bg='#e9dfc8')),(-2.15,3.40,.62,.48,K.hills('#f1e3c0','#7f9aa0',['#a9b7a4','#6f8577','#3f5548','#8a6244'],seed=8)),(-2.9,4.05,.46,.60,K.shapes('#e9dfc8',['#a87549','#6f805e','#c9a35e','#3f2f24'],seed=2)))): R.art(f'b{i}',im,(9.4,z),'+x',y,w,h,fr,px=224)
R.art('b9',K.chart(bg='#ead9b4',sea='#8fa79c',seed=11),(9.4,-1.7),'+x',4.75,1.25,.88,fr,mat=.05,px=288)
# --- tranh cạnh bàn làm việc
for i,(z,y,w,h,im) in enumerate(((-3.22,2.62,.44,.58,K.botanic('euca',bg='#e9dfc8',seed=5)),(-3.80,2.62,.44,.58,K.shapes('#e6dac0',['#6f805e','#a87549','#c9a35e','#3f2f24'],seed=4)),(-3.50,3.42,.80,.58,K.hills('#d98d4e','#efe0c2',['#c4a878','#8f9a74','#5f7058','#8a5a3c'],seed=5)))): R.art(f'd{i}',im,(.6,z),'-x',y,w,h,fr,px=224)
for i,(a,b,y) in enumerate(((-3.88,-3.12,.08),(-3.88,-3.40,.46),(-3.66,-3.12,.84),(-3.88,-3.72,1.62))): R.books(SP,a,b,.30,y+.2,'+x',(.19,.28),.18,seed=60+i,y=y)
R.put('gaming_console',.32,-4.45,1,yaw=90,sc=.8,**lo) if 0 else R.put('wooden_lantern_01',.38,-4.45,1.2,yaw=70,sc=.8,**lo)
# --- bếp
R.put('wooden_bowl_01',4.68,-5.85,1.6,**lo); [R.put('food_apple_01',4.68+a,-5.85+b,1.6,sc=.85,check=False,**lo) for a,b in((-.05,.03),(.05,.03),(0,-.055))]; R.put('carrot_cake',5.35,-5.92,1.6,**lo); R.put('wooden_candlestick',6.42,-5.9,1.6,tint=WA,**lo)
R.put('vintage_electric_kettle',6.86,-7.62,1.2,yaw=-20,tint='#c8bda6',**lo); R.put('wine_bottles_01',4.35,-7.68,2.8,**lo); R.put('pot_enamel_01',5.30,-7.72,1.42,**lo) if 0 else None; R.put('wicker_basket_02',3.4,-7.5,2.4,sc=1.1,**lo); R.put('brass_pan_01',6.68,-7.45,1.2,yaw=60,**lo) if 0 else None
# --- gác: kệ sách
for i,(a,b,y) in enumerate(((4.31,5.38,3.17),(4.70,5.38,3.54),(4.31,4.95,3.90),(4.31,5.38,4.27),(4.80,5.38,4.63))): R.books(SP,a,b,-7.69,y+.2,'+z',(.19,.29),.18,seed=20+i,y=y)
R.put('vintage_microscope',4.48,-7.69,3.86,sc=.72,**lo); R.put('carved_wooden_elephant',5.18,-7.68,4.2,sc=1.9,yaw=-15,tint=WA,**lo); R.put('mantel_clock_01',4.53,-7.70,4.95,sc=.95,val=1.5,sat=.8,**lo); R.put('vintage_suitcase',4.75,-7.68,5.5,sc=.95,tint='#a5714a',**lo); R.put('brass_vase_03',5.22,-7.68,5.5,sc=1.3,**lo)
# --- gác: góc nghe nhạc
R.rug('tròn nhạc',K.rings(['#e4d6bb','#a87549','#6b7b60']),7.0,-4.95,1.9,1.7,y=3.10,round_=True); R.put('armchair',7.28,-4.72,4,yaw=202,tint=RU,px=512,rough=235,y=3.11,sc=.95); R.pillow(CR,7.28,-4.72,4.2,w=.38,h=.38,t=.11,y=3.56,tilt=-16,yaw=202,pat='ô'); R.put('table56',6.48,-4.70,4,tint=WA,y=3.11,**lo); R.put('cassette_player',6.44,-4.68,4.2,yaw=190,sc=1.3,**lo); R.put('Ottoman_01',7.02,-5.58,4,sc=.62,yaw=12,tint='#a5714a',rough=200,**lo)
R.put('hand_plane_no4',6.25,-7.55,4.3,yaw=20,sc=.8,**lo); R.put('stationery_supplies',7.05,-7.62,4.3,yaw=-14,**lo); R.put('filmstrip_projector_8mm',7.70,-7.55,4.25,yaw=170,sc=.9,**lo); R.put('metal_toolbox',6.10,-7.55,3.5,**lo) if 0 else None
# --- giường
R.rug('kXb',K.kilim('#e2d4b8',['#5f7058','#c9a35e','#a87549'],600,900,border='#5f7058'),2.5,-6.1,1.9,2.7,y=3.10,yaw=90)
R.quilt('#75866a',1.73,3.27,-7.10,-5.90,3.65,drop=.2,fold=(CR,.17),seed=5); R.quilt(RU,1.72,3.28,-6.5,-5.91,3.65,drop=.24,pat='ô',seed=7,n=20,lift=.074,out=.03)
[R.pillow(CR,x,-7.45,4.4,w=.62,h=.42,t=.13,tilt=-60,y=3.64) for x in(2.12,2.88)]; R.pillow(GR,2.34,-7.18,4.4,w=.40,h=.40,t=.13,tilt=-40,y=3.74,pat='sọc'); R.pillow(RU,2.70,-7.17,4.4,w=.36,h=.36,t=.12,tilt=-40,y=3.74)
R.stack(SP,2.2,-5.55,4,3,seed=14); R.put('Camera_01',2.72,-5.55,4,yaw=20,**lo)
R.art('b10',K.botanic('fern',bg='#e9dfc8',seed=7),(9.3,-5.72),'+x',4.75,.44,.58,fr) if 0 else None
R.save(OUT,sat=.92)
