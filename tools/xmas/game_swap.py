"""Phòng Game: thay máy khối hộp bằng máy Tripo (arcade ×3, bóng rổ ×2, máy nhảy, bi lắc, bục đố vui ×2) + màn hình trò chơi phát sáng. Chung một atlas. Giữ node (ghim trò chơi) và vị trí.
python3 game_swap.py <vào.glb> <ra.glb> <thư mục props>"""
import sys,os,math,numpy as np,cv2; from PIL import Image,ImageDraw,ImageFont; H_=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H_); from glbkit import Glb
G=Glb(sys.argv[1]); OUT,D=sys.argv[2:4]; AW,AH=3072,2560
CELL={'arcade':(0,0,1024),'arcadeB':(1024,0,1024),'foosball':(2048,0,1024),'hoops':(0,1024,1024),'hoopsB':(1024,1024,1024),'dance':(2048,1024,1024),'podium':(0,2048,512),'podiumB':(512,2048,512)}
at={t:np.zeros((AH,AW,3),'u1') for t in 'cnr'}; at['n'][:]=(255,128,128); at['r'][:]=(0,200,255); PR={}
def tone(c,blue,wood):
    h=cv2.cvtColor(c,cv2.COLOR_BGR2HSV).astype('f4'); pk=(h[...,0]>138)&(h[...,0]<174)&(h[...,1]>90)
    if blue: h[...,0]=np.where(pk,h[...,0]-48,h[...,0])
    if wood: w=(h[...,0]>12)&(h[...,0]<28)&(h[...,1]>120); h[...,0]=np.where(w,13+(h[...,0]-20)*.3,h[...,0]); h[...,1]=np.where(w,h[...,1]*.58,h[...,1]); h[...,2]=np.where(w,h[...,2]*.60,h[...,2])
    h[...,1]*=.84; h[...,2]=np.where(h[...,1]>60,h[...,2]*.90,h[...,2]); return cv2.cvtColor(h.clip(0,255).astype('u1'),cv2.COLOR_HSV2BGR)
for k,(x,y,s) in CELL.items():
    b=k.rstrip('B'); z=np.load(f'{D}/{b}.npz'); u=z['U']*s; PR[k]=(z['P'],z['N'],np.c_[(u[:,0]+x)/AW,(u[:,1]+y)/AH],z['I'])
    for t in 'cnr': m=cv2.imread(f'{D}/{b}_{t}.png'); m=cv2.resize(m,(s,s),interpolation=cv2.INTER_AREA); at[t][y:y+s,x:x+s]=tone(m,k!=b,k=='foosball') if t=='c' else m
at['r'][...,1]=np.maximum(at['r'][...,1],120)
hf=lambda a:cv2.resize(a,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)
M=len(G.j['materials']); G.j['materials'].append({'name':'GMT_Props','pbrMetallicRoughness':{'baseColorTexture':{'index':G.tex(cv2.resize(at['c'],None,fx=2/3,fy=2/3,interpolation=cv2.INTER_AREA),88,'GMT_c')},'metallicRoughnessTexture':{'index':G.tex(hf(at['r']),80,'GMT_r')},'metallicFactor':0},'normalTexture':{'index':G.tex(hf(at['n']),86,'GMT_n'),'scale':.7},'extras':{'noSty':True}})
# ---- màn hình trò chơi: 4 ô 512 + dải biển hiệu
S=Image.new('RGB',(1024,1280),(6,8,20)); d=ImageDraw.Draw(S); ft=lambda s:ImageFont.truetype(H_+'/Nunito-Black.ttf',s)
def grid(x,y,c):
    for i in range(0,512,32): d.line((x+i,y,x+i,y+511),fill=c); d.line((x,y+i,x+511,y+i),fill=c)
d.rectangle((0,0,511,511),fill=(10,14,38)); [d.rectangle((250,i,261,i+22),fill=(90,110,170)) for i in range(20,500,44)]; d.rounded_rectangle((36,150,56,270),6,fill=(255,92,150)); d.rounded_rectangle((456,240,476,360),6,fill=(80,190,255)); d.ellipse((300,196,326,222),fill=(255,244,214)); d.text((170,24),'3',font=ft(72),fill=(255,92,150)); d.text((300,24),'2',font=ft(72),fill=(80,190,255))
ox=512; d.rectangle((ox,0,ox+511,511),fill=(16,12,36)); grid(ox,0,(28,22,56)); CO=[(255,92,150),(80,190,255),(255,204,84),(110,220,140),(180,130,255)]; rg=np.random.default_rng(4)
for r in range(16):
    for c in range(16):
        if r>10 and rg.random()<.80 or (r,c) in((4,7),(5,7),(6,7),(6,8)): q=CO[2] if r<8 else CO[int(rg.integers(5))]; d.rounded_rectangle((ox+c*32+2,r*32+2,ox+c*32+29,r*32+29),6,fill=q)
oy=512; d.rectangle((0,oy,511,oy+511),fill=(8,26,24)); grid(0,oy,(14,40,36))
for q,L in(((110,220,140),[(3,4),(4,4),(5,4),(6,4),(6,5),(6,6),(7,6),(8,6)]),((255,146,190),[(12,12),(11,12),(10,12),(10,11),(9,11)])): [d.rounded_rectangle((c*32+1,oy+r*32+1,c*32+30,oy+r*32+30),9,fill=q) for c,r in L]
d.ellipse((11*32+4,oy+5*32+4,11*32+28,oy+5*32+28),fill=(255,92,92))
for i in range(12): c=(30+i*9,14+i*3,70+i*8); d.rectangle((512,oy+i*43,1023,oy+i*43+43),fill=c)
for i,(q,a) in enumerate(((CO[0],'left'),(CO[1],'down'),(CO[2],'up'),(CO[0],'right'))):
    for k,yy in enumerate((90,250,400) if i%2 else (150,330)):
        cx,cy=512+80+i*118,oy+yy; T={'left':[(-34,0),(4,-36),(4,-14),(34,-14),(34,14),(4,14),(4,36)]}['left']; an={'left':0,'up':90,'right':180,'down':270}[a]; ca,sa=math.cos(math.radians(an)),math.sin(math.radians(an)); d.polygon([(cx+x*ca-y*sa,cy+x*sa+y*ca) for x,y in T],fill=q)
for i,(t,c,b) in enumerate((('PONG',(255,240,220),(190,40,104)),('XẾP GẠCH',(255,240,220),(32,96,190)),('RẮN ĐÔI',(255,240,220),(190,40,104)))): y=1024+i*84; d.rectangle((0,y,511,y+79),fill=b); f=ft(58); w=d.textlength(t,font=f); d.text(((512-w)/2,y-1),t,font=f,fill=c)
SC=cv2.cvtColor(np.array(S),cv2.COLOR_RGB2BGR); st=G.tex(SC,88,'GMT_screen'); G.j['materials'].append({'name':'GMT_Screen','pbrMetallicRoughness':{'baseColorFactor':[0,0,0,1],'metallicFactor':0,'roughnessFactor':.35},'emissiveTexture':{'index':st},'emissiveFactor':[.95,.95,.95],'extras':{'noSty':True}})
def quad(x0,x1,y0,y1,zf,c,o): u=np.array(c,float)/[1024,1280,1024,1280]; P=np.array([[x0,y0,zf(y0)],[x1,y0,zf(y0)],[x1,y1,zf(y1)],[x0,y1,zf(y1)]])+o; n=np.cross(P[1]-P[0],P[3]-P[0]); n/=np.linalg.norm(n); return P,np.tile(n,(4,1)),np.array([[u[0],u[3]],[u[2],u[3]],[u[2],u[1]],[u[0],u[1]]]),np.array([[0,1,2],[0,2,3]])
def put(node,L,Q=()):
    i=G.node(node); G.drop(node,(lambda m,lo,hi:m in('L2_Arcade_Pink','L2_Arcade_Blue','L2_White','L2_Button_Red')) if node=='Quiz_Booth' else lambda *a:True); pr=G.j['meshes'][G.j['nodes'][i]['mesh']]['primitives']; o=G.off(i); a=[[],[],[],[]]; k0=0
    for k,x,y,z in L: P,N,U,I=PR[k]; a[0].append(P+[x,y,z]-o); a[1].append(N); a[2].append(U); a[3].append(I+k0); k0+=len(P)
    pr.append(G.prim(*[np.concatenate(v) for v in a],M))
    for q in Q: pr.append(G.prim(q[0]-o,*q[1:],M+1))
AZ=-8.91+.47
for i,(n,k,x) in enumerate((('Arcade_Pong','arcade',4.75),('Arcade_Tetris','arcadeB',5.55),('Arcade_Snake','arcade',6.35))):
    o=np.array([x,0,AZ]); c=[(0,0,512,512),(512,0,1024,512),(0,512,512,1024)][i]; q=[quad(-.262,.262,1.085,1.575,lambda y:-.346*y+.449+.030,c,o),quad(-.30,.30,1.755,1.895,lambda y:MZ,(0,1024+i*84,512,1024+i*84+79),o)] if (MZ:=float(os.environ.get('MZ','.026'))) else []
    put(n,[(k,x,0,AZ)],q)
for n,k,x in(('Basketball_1','hoops',.85),('Basketball_2','hoopsB',1.95)): put(n,[(k,x,0,-8.86+.88)])
put('Dance_Machine',[('dance',7.975,0,-8.93+.81)],[quad(-.60,.60,1.09,1.80,lambda y:-.248-.015*y+.055,(512,512,1024,1024),np.array([7.975,0,-8.12]))])
put('Foosball',[('foosball',7.6,0,-2.5)]); put('Quiz_Booth',[('podium',1.6,0,-1.5),('podiumB',2.8,0,-1.5)])
G.save(OUT)
