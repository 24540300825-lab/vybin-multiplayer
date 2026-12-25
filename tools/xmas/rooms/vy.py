# Tiệm hoa nhỏ của Vy: hoa, gốm, gương cổ, góc đọc sách — hồng khô · kem · xanh lá nhạt · đồng thau
import sys,os; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from roomkit import *; import artkit as K
B=os.environ.get('BASE','/home/claude/tripo/base'); OUT=sys.argv[1]; RO='#c99c98'; SG='#9bab8e'; CR='#f0e6d6'; HO='#b98f68'; lo=dict(px=256)
def fix(g):
    for n in('Mezz_Bookshelf','Reference_Bookcase'): g.drop(n,isbook)
    g.drop('DeskShelf',lambda m,lo,hi:True); g.drop('Bed',lambda m,lo,hi:m in('FWS_blush','FWS_cream_fabric')); g.drop('Coffee_Table',lambda m,lo,hi:m in('FWS_sage','FWS_rose','FWS_blush','FWS_ceramic'))
src=pre(f'{B}/map-vy.glb',fix,'vy'); D=['Armchair','Living','Desk_Rug','Desk_Rug_Inner','Bedroom_Rug','Shelf_Vase','Kettle','Print_A','Print_B']
R=Room(src,skip=set(D)|{'Sofa','DeskShelf'}); R.dropn(*D)
SP=R.spines('spV',['#b9807e','#e6d8c2','#8fa183','#7d5a4c','#d8b7a6','#5f7466','#c9a36a','#a56a6c'],7)
# --- phòng khách
R.put('sofa3',4.16,-2.2,yaw=-90,y=0,tint=RO,px=512,rough=235,sc=.94); R.reseat('Sofa',(4.16,.36,-2.2),(.86,.2,2.08))
R.pillow(CR,4.16,-2.88,1,y=.50,tilt=-16,yaw=-78,pat='sọc'); R.pillow(SG,4.16,-1.52,1,y=.50,w=.42,h=.42,tilt=-16,yaw=-102)
R.rug('kV',K.kilim('#f0e4d4',['#c79a98','#dcc3a8','#a3b096'],600,830,border='#c79a98'),3.7,-2.2,2.7,3.2,y=0)
R.put('peony_s',3.0,-2.52,1,px=512,yaw=30); R.stack(SP,3.0,-1.86,1,3,yaw=86,seed=3); R.put('Camera_01',3.05,-2.2,1,yaw=60,**lo)
R.put('jug_01',1.66,-2.915,1,sc=.85,**lo); R.put('brass_vase_03',1.68,-1.48,1,sc=1.1,**lo); R.put('blanketbasket',5.02,-.72,sat=.45,val=.98,hue=-4,px=512,yaw=-60)
# --- góc tiệm hoa trước phòng tắm
R.put('flowercart',7.98,-4.47,px=1024); R.put('watering_can_metal_01',7.14,-4.20,yaw=35,val=1.1,**lo); R.put('planter_pot_clay',7.16,-4.66,sc=1.15,tint='#c08a72',**lo); R.put('planter_pot_clay',7.16,-4.66,1,sc=1.05,yaw=70,tint='#c08a72',check=False,**lo); R.put('wooden_bucket_01',6.62,-4.60,sc=.72,yaw=20,tint='#b08a62',**lo)
R.rug('tròn hoa',K.rings(['#eee2d0','#a9b59a','#c9a09c']),8.72,-1.7,2.3,2.3,y=0,round_=True)
# --- bếp + quầy
R.put('strawberry_chocolate_cake',3.62,-5.86,1.6,sc=1.05,**lo); R.put('teapot',5.62,-5.92,1.6,yaw=40,**lo); R.put('ceramic_vase_01',4.98,-7.68,2.6,sc=.85,tint=SG,**lo); R.put('wicker_basket_02',5.42,-7.68,2.6,yaw=15,**lo); R.put('brass_pot_01',5.92,-7.68,2.6,sc=.8,**lo)
R.put('vintage_electric_kettle',5.95,-7.55,1.3,yaw=-30,tint='#e3cfc4',**lo); R.put('wicker_basket_02',6.6,-7.5,2.4,sc=1.1,yaw=-20,**lo); R.put('wooden_bowl_01',3.6,-7.5,1.3,sc=.8,**lo); [R.put('food_apple_01',3.6+a,-7.5+b,1.3,sc=.75,check=False,**lo) for a,b in((-.04,.02),(.045,-.01))]
# --- góc ghế bành dưới gác
R.put('armchair',1.02,-6.48,yaw=78,tint=SG,px=512,rough=235); R.pillow(RO,1.02,-6.48,1.2,w=.38,h=.38,t=.12,y=.47,tilt=-16,yaw=78,pat='ô'); R.put('side_table_tall_01',.50,-5.62,tint=HO,**lo); R.put('peony_s',.50,-5.62,1.4,sc=.85,px=512,yaw=80); R.put('wooden_stool_02',1.86,-6.1,yaw=-70,sc=1.25,tint=HO,**lo); R.stack(SP,1.86,-6.1,.6,2,yaw=20,seed=6)
g='#b58a4c'; F=lambda k,s,c=None:K.botanic(k,seed=s,**({'fl':c} if c else {}))
R.art('v1',F('flower',4,'#cf8f94'),(1,-6.85),'-x',1.72,.42,.58,g); R.art('v2',F('fern',2),(1,-6.28),'-x',1.72,.42,.58,g); R.art('v3',F('euca',6),(1,-5.71),'-x',1.72,.42,.58,g) if 0 else None
R.wall('ornate_mirror_01',(.75,-7.2),'-z',1.72,sc=1.05,px=256)
# --- tranh leo theo cầu thang
for i,(z,y,w,h,k,s,c) in enumerate(((-.62,2.05,.5,.68,'flower',5,'#d9a5a0'),(-1.36,2.74,.42,.56,'euca',9,None),(-2.05,3.32,.5,.68,'fern',2,None),(-2.78,3.98,.42,.56,'flower',8,'#c98a7a'))): R.art(f'c{i}',F(k,s,c),(.6,z),'-x',y,w,h,g,px=224)
R.art('c4',K.hills('#e3b07a','#f3e4d6',['#e0c9b4','#c9a5a0','#a3b096','#8a7466']),(.6,-1.75),'-x',4.75,1.05,.76,g,mat=.06)
# --- bàn làm việc, tủ sách
for i,(a,b,y) in enumerate(((-3.90,-3.36,.03),(-3.90,-3.50,.53),(-3.60,-3.10,1.03),(-3.52,-3.12,1.53))): R.books(SP,a,b,9.70,y+.2,'-x',(.19,.28),.18,seed=60+i,y=y)
R.put('ceramic_vase_02',9.70,-3.82,1.4,sc=.8,tint=RO,**lo); R.put('mantel_clock_01',9.72,-3.64,2.4,yaw=-90,val=1.6,sat=.8,sc=.85,**lo); R.books(SP,-3.62,-3.36,9.72,2.2,'-x',(.18,.24),.16,seed=70,y=2.03) if 0 else None
# --- gác: bàn trang điểm, bàn vẽ, kệ
R.put('brass_vase_01',1.66,-7.62,4.3,sc=.55,**lo); R.put('wooden_candlestick',.92,-7.62,4.3,tint='#c9a566',**lo); R.put('stationery_supplies',3.72,-7.62,4.2,yaw=20,**lo); R.put('jug_01',2.96,-7.66,4.2,**lo)
for i,(a,b,y) in enumerate(((4.62,5.70,3.13),(4.98,5.70,3.58),(4.62,5.30,4.03),(5.0,5.68,4.48))): R.books(SP,a,b,-7.69,y+.2,'+z',(.19,.29),.18,seed=80+i,y=y)
R.put('ceramic_vase_04',4.76,-7.69,3.95,sc=.85,tint=RO,**lo); R.put('horse_statue_01',5.52,-7.68,4.4,sc=1.4,yaw=-20,**lo); R.put('ceramic_vase_01',4.76,-7.69,4.9,sc=.95,tint=SG,**lo); R.put('wicker_basket_02',5.40,-7.70,5.4,**lo); R.put('antique_ceramic_vase_01',4.86,-7.69,5.6,sc=.8,**lo)
# --- góc đọc giữa gác
R.rug('tròn đọc',K.rings(['#efe4d2','#c9a09c','#a9b59a']),3.83,-4.98,1.8,1.6,y=3.10,round_=True); R.put('Rockingchair_01',4.26,-4.88,4,yaw=-62,tint='#c79f7c',px=512); R.pillow(RO,4.26,-4.88,4,w=.38,h=.38,t=.1,y=3.52,tilt=-18,yaw=-62); R.put('table56',3.32,-4.60,4,tint=HO,y=3.11,**lo); R.put('teapot',3.24,-4.70,4.2,sc=.8,yaw=30,**lo); R.stack(SP,3.40,-4.47,4.2,2,seed=11,yaw=-20); R.put('Ottoman_01',3.34,-5.38,4,sc=.62,yaw=25,tint=RO,px=256,rough=230)
# --- giường
R.rug('kVb',K.kilim('#efe3d3',['#a9b59a','#d9bfa6','#c79a98'],600,900,border='#a9b59a'),7.5,-6.1,1.8,2.7,y=3.10,yaw=90)
R.quilt('#d2aaa6',6.73,8.27,-7.18,-5.87,3.68,drop=.20,fold=(CR,.17),seed=5); R.quilt(SG,6.72,8.28,-6.45,-5.88,3.68,drop=.24,pat='ô',seed=7,n=20,lift=.074,out=.03)
R.pillow(SG,7.32,-7.12,4.4,w=.40,h=.40,t=.13,tilt=-42,y=3.75,pat='sọc'); R.pillow(RO,7.70,-7.10,4.4,w=.36,h=.36,t=.12,tilt=-40,y=3.75)
R.stack(SP,8.62,-7.46,4,2,seed=15,yaw=8) if 0 else None; R.stack(SP,7.1,-5.4,4,3,seed=14,yaw=12); R.pillow(RO,7.85,-5.4,4,w=.44,h=.34,t=.12,tilt=-90)
R.art('v5',K.shapes('#f1e6d8',['#c99c98','#9bab8e','#d3ae72','#7d5a4c'],seed=3),(9.3,-7.62),'+x',4.9,.36,.48,g) if 0 else None
R.save(OUT,sat=.9)
