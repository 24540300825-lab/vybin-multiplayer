# Tiệm game đêm: TV cổ, máy chơi game, boombox, cờ vua — navy · hồng neon · cyan
import sys,os; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from roomkit import *; import artkit as K
B=os.environ.get('BASE','/home/claude/tripo/base'); OUT=sys.argv[1]; NV='#33406b'; PK='#d86a94'; CY='#5fb3bf'; CR='#e6dfe0'; WO='#5a4640'; lo=dict(px=256)
D=['Living_Rug']; R=Room(f'{B}/map-game1.glb',skip=set(D)|{'Sofa'}); R._p=R.put; R.put=lambda n,x,z,top=2.4,**k:R._p(n,x,z,top,**k); R.dropn(*D); R.tint('CH_teal','#c9668c'); R.tint('CH_terracotta','#3b4a78'); R.tint('CH_cream','#d9d2d8'); fr='#23283f'; BG='#1c2240'
SP=R.spines('spG',['#33406b','#d86a94','#5fb3bf','#e6dfe0','#7a5aa0','#e0b04c','#26304f','#a84f72'],9)
R.rug('kG',K.kilim('#2a3259',['#c9668c','#5aa5b3','#e0d6da'],600,800,border='#c9668c'),4.9,-2.6,3.0,3.9,y=0)
def quiz():      # màn hình 'Ai hiểu ai hơn'
    from PIL import ImageFont; im=Image.new('RGB',(960,480),(24,30,62)); d=ImageDraw.Draw(im); f=lambda z:ImageFont.truetype(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/Nunito-Black.ttf',z); c=lambda y,t,z,q:d.text(((960-d.textlength(t,font=f(z)))/2,y),t,font=f(z),fill=q)
    [d.line((x,0,x,480),fill=(34,42,82)) for x in range(0,960,48)]; [d.line((0,y,960,y),fill=(34,42,82)) for y in range(0,480,48)]; c(38,'AI HIỂU AI HƠN?',86,(255,244,248)); d.rounded_rectangle((110,200,450,390),28,fill=(216,92,142)); d.rounded_rectangle((510,200,850,390),28,fill=(74,140,196)); [d.text((x-d.textlength(t,font=f(104))/2,222),t,font=f(104),fill=(255,250,252)) for x,t in((280,'VY'),(680,'BIN'))]; d.ellipse((430,245,530,345),fill=(255,206,96)); d.text((480-d.textlength('?',font=f(80))/2,240),'?',font=f(80),fill=(40,36,70)); return im
R.art('quiz',quiz(),(2.2,-1.0),'-z',2.0,1.40,.70,'#1a1d30',mat=0,t=.012,px=320,dep=.008)
# --- góc máy chơi game cổ
R.rug('tròn game',K.rings(['#2c355e','#c9668c','#5aa5b3']),8.75,-5.85,2.0,1.9,y=0,round_=True)
R.put('wooden_crate_01',9.88,-6.0,yaw=-90,sc=1.1,tint=WO,**lo); R.put('Television_01',9.90,-6.02,1.2,yaw=-90,sc=1.15,px=512,val=1.15); R.put('television_02',9.92,-6.02,1.6,yaw=-84,sc=.8,**lo); R.put('gaming_console',9.62,-5.70,1,yaw=-90,sc=.7,**lo) if 0 else None
R.put('gaming_console',9.28,-6.42,.5,yaw=-70,sc=.85,**lo); [R.put('gamepad',9.12,z,.5,yaw=a,sc=.8,tint=t,**lo) for z,a,t in((-5.60,-95,PK),(-6.02,-80,CY))]
R.put('beanbag',8.30,-5.40,yaw=74,px=512,tint=PK,rough=230,sc=.92); R.put('beanbag',8.34,-6.24,yaw=100,px=512,tint='#4a78a8',rough=230,sc=.92)
R.put('claw',9.74,-8.42,px=1024,sat=.82,val=.92)
# --- quầy nhạc bên trái
R.put('vintage_wooden_drawer_01',.62,-6.35,yaw=90,sc=.72,px=512,tint=NV); R.put('boombox',.60,-6.30,1.4,yaw=90,px=512,val=1.2); R.stack(SP,.62,-6.86,1.4,4,yaw=88,seed=3); R.put('cassette_player',.70,-5.78,1.4,yaw=70,**lo)
G=lambda k,c:K.pixel(k,BG,c); A=[('tim',['#ff6aa0','#ffd0df','#ffffff']),('tên lửa',['#e6dfe0','#5fb3bf','#ff6aa0','#ffc45c']),('mèo',['#5fc4d0','#1c2240','#ff6aa0']),('cúp',['#ffc45c','#fff0c0','#7a5aa0'])]
for i,(z,j) in enumerate(((-6.95,0),(-6.35,1),(-5.75,2))): R.art(f'g{j}',G(*A[j]),(.8,z),'-x',1.78,.46,.62,'#c9668c' if i%2==0 else '#5aa5b3',mat=0,px=224)
R.art('g3',G(*A[3]),(.8,-1.25),'-x',1.85,.70,.94,'#5aa5b3',mat=0,px=256)
for i,(z,y,j) in enumerate(((-1.7,2.35,2),(-2.6,3.05,3),(-3.5,3.70,1))): R.art(f'h{j}',G(*A[j]),(9.7,z),'+x',y,.56,.74,'#c9668c' if i%2 else '#5aa5b3',mat=0,px=224)
R.put('football',6.55,-4.65,.8,sc=1.0,**lo) if 0 else None
# --- gác: sofa xem trận, bàn cờ vua
R.put('sofa3',7.99,-7.18,4,yaw=90,y=2.80,tint=NV,px=512,rough=235,sc=.95); R.reseat('Sofa',(7.99,3.16,-7.18),(.86,.2,2.1))
R.pillow(PK,7.97,-7.86,4,y=3.30,tilt=-16,yaw=78,pat='sọc'); R.pillow(CY,7.97,-6.50,4,y=3.30,w=.42,h=.42,tilt=-16,yaw=102)
R.rug('kG2',K.kilim('#2a3259',['#5aa5b3','#c9668c','#e0d6da'],600,800,border='#5aa5b3'),8.95,-7.18,1.7,2.4,y=2.80)
R.put('table56',5.30,-5.70,4,sc=1.25,tint=WO,**lo); R.put('chess_set',5.30,-5.70,4,sc=.72,yaw=90,px=512)
R.put('gamepad',10.02,-6.62,3.6,yaw=-80,sc=.8,tint=PK,**lo) if 0 else None
R.art('g5',G(*A[1]),(.8,-5.6),'-x',4.35,.56,.74,'#c9668c',mat=0,px=224) if 0 else None
R.save(OUT,sat=.95)
