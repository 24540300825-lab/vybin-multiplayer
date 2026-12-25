# Ngăn kéo ký ức: đồng hồ quả lắc, rương, bưu thiếp, máy quay cũ, ảnh hai đứa — hồng đất · vàng cổ · xanh rêu
import sys,os; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from roomkit import *; import artkit as K
B=os.environ.get('BASE','/home/claude/tripo/base'); OUT=sys.argv[1]; RO='#b98078'; MO='#6f7a58'; GO='#c39a55'; CR='#efe2cc'; WA='#8a6244'; lo=dict(px=256); VL=os.path.dirname(os.path.abspath(__file__))+'/../../../assets/vl/'
def fix(g):
    g.drop('Memory_Wall',lambda m,a,b:m!='L2_Neon_Pink'); g.drop('Bookshelf',lambda m,a,b:m.startswith('CH_book')); g.drop('Coffee_Table',lambda m,a,b:m.startswith('CH_book') or m in('CH_cream','CH_terracotta','CH_art2'))
    g.drop('Desk',lambda m,a,b:a[1]>.745 and m in('CH_screen','CH_charcoal','CH_display','CH_art0','CH_art1','CH_art2','CH_terracotta','CH_mustard','CH_cream'))
src=pre(f'{B}/map-memory.glb',fix,'memory'); D=['Living_Rug']; R=Room(src,skip=set(D)|{'Sofa'}); R.dropn(*D)
R.tint('CH_teal',MO); SP=R.spines('spM',['#8a5a50','#e6d6ba','#6f7a58','#c39a55','#6a4a3a','#b98078','#4f5a48','#d8b7a0'],13); fr='#6a4630'; g='#b58a4c'
# --- tường kỷ niệm: ảnh thật của hai đứa ở giữa, tranh nhỏ xung quanh
ph=[Image.open(VL+f).convert('RGB') for f in('601884587d52.jpg','acc109aaf7d2.jpg','f87db743c556.jpg')]; A=lambda k,im,x,y,w,h,f,**o:R.art(k,im,(x,-4.2),'-z',y,w,h,f,**o)
A('p3',ph[2],3.72,1.86,1.00,.77,g,mat=.05,px=384); A('p1',ph[0],2.72,1.82,.60,.80,g,mat=.05,px=384); A('p2',ph[1],4.72,1.82,.66,.78,g,mat=.05,px=384)
A('m1',K.botanic('flower',fl='#b98078',seed=4),1.98,2.02,.36,.48,fr,px=192); A('m2',K.hills('#d9a25c','#f0e0ca',['#d8b7a0','#b98078','#6f7a58','#6a4a3a'],seed=4),1.98,1.50,.48,.36,fr,px=192); A('m3',K.botanic('euca',seed=9),5.45,2.02,.36,.48,fr,px=192); A('m4',K.shapes('#efe2cc',['#b98078','#6f7a58','#c39a55','#6a4a3a'],seed=6),5.45,1.46,.36,.48,fr,px=192)
# --- bàn: máy quay, máy chiếu, bưu thiếp
R.put('filmstrip_projector_8mm',3.32,-4.68,1.2,yaw=60,sc=.95,px=256); R.put('vintage_video_camera',3.92,-4.78,1.2,yaw=-20,sc=1.6,**lo); R.put('postcard_set_01',3.78,-4.52,1.2,yaw=6,sc=.62,**lo); R.put('Camera_01',4.28,-4.60,1.2,yaw=-30,**lo); R.put('vintage_oil_lamp',4.52,-4.84,1.2,sc=.9,**lo); R.stack(SP,3.02,-4.80,1.2,4,seed=4)
# --- góc nhà: đồng hồ quả lắc, va li, rương
R.put('vintage_grandfather_clock_01',.48,-1.55,yaw=90,px=512,val=1.25); R.wall('vintage_telephone_wall_clock',(1.0,-3.88),'-x',1.55,px=256,sat=.8); R.put('vintage_suitcase',5.42,-4.78,sc=1.35,tint='#9a6a4c',**lo); R.put('vintage_suitcase',5.42,-4.80,1,sc=1.1,yaw=6,tint=MO,**lo); R.put('mantel_clock_01',5.42,-4.80,1.4,yaw=-6,val=1.6,sat=.8,**lo)
R.put('treasure_chest',7.86,-1.10,yaw=-90,px=512,sc=.85); R.put('blanketbasket',7.72,-.42,yaw=-50,sat=.5,px=512) if 0 else None; R.put('spinning_wheel_01',6.72,-.72,yaw=60,px=512,tint=WA)
# --- xem phim cũ: TV trên thùng gỗ, sofa
R.rug('kM',K.kilim('#eddfc6',['#b98078','#c9ab72','#7f8a68'],600,850,border='#b98078'),6.72,-2.9,2.5,3.3,y=0)
R.put('sofa3',7.84,-2.9,yaw=-90,y=0,tint=RO,px=512,rough=235,sc=.94); R.reseat('Sofa',(7.84,.36,-2.9),(.86,.2,2.1)); R.pillow(MO,7.86,-3.56,1,y=.50,tilt=-16,yaw=-78); R.pillow(CR,7.86,-2.24,1,y=.50,w=.42,h=.42,tilt=-16,yaw=-102,pat='sọc')
R.put('wooden_crate_01',5.02,-2.95,yaw=90,sc=1.0,tint=WA,**lo); R.put('Television_01',5.02,-2.95,1,yaw=90,px=512,val=1.15); R.put('brass_vase_03',5.0,-3.28,1,sc=.9,**lo) if 0 else None
R.put('tea_set_01',6.74,-2.62,1,yaw=90,sc=.62,**lo); R.put('seadogs_compass',6.70,-3.20,1,sc=1.3,**lo); R.stack(SP,6.76,-3.02,1,2,yaw=85,seed=8) if 0 else None
for i,(a,b,y) in enumerate(((6.01,7.08,.07),(6.40,7.08,.44),(6.01,6.62,.80),(6.01,7.08,1.17),(6.50,7.08,1.53))): R.books(SP,a,b,-4.89,y+.2,'+z',(.19,.29),.18,seed=20+i,y=y)
R.put('jug_01',6.18,-4.89,.72,sc=.95,**lo); R.put('horse_statue_01',6.86,-4.88,1.1,sc=1.2,tint=CR,**lo); R.put('Camera_01',6.24,-4.88,1.85,**lo); R.put('brass_vase_01',6.18,-4.90,2.4,sc=.7,**lo); R.put('wicker_basket_02',6.78,-4.90,2.4,sc=1.1,**lo)
# --- ghế bập bênh nhìn ra ban công
R.rug('tròn nhớ',K.rings(['#eadcc2','#b98078','#8b9670']),3.35,-.98,1.7,1.6,y=0,round_=True); R.put('Rockingchair_01',3.42,-1.02,yaw=12,tint=WA,px=512); R.pillow(RO,3.42,-1.02,1.0,w=.38,h=.38,t=.1,y=.42,tilt=-18,yaw=12,pat='ô'); R.put('side_table_tall_01',2.66,-1.02,tint=WA,**lo) if 0 else R.put('table56',2.62,-.90,tint=WA,**lo); R.put('antique_ceramic_vase_01',2.62,-.92,1.2,sc=.62,**lo)
R.art('r1',K.chart(bg='#ecdcb8',sea='#c7a79a',ink='#6a4a3a',seed=9),(7.6,-1.15),'+x',1.72,.95,.70,g,mat=.05,px=256); R.art('r2',K.botanic('flower',fl='#c9a05c',seed=7),(.9,-.75),'-x',1.95,.40,.54,g,px=192) if 0 else None
R.save(OUT,sat=.92)
