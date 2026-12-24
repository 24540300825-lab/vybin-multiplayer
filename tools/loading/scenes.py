# MỘT CAMERA, MỘT KHÔNG GIAN. Mỗi phòng có 3 tầng: HẬU (tường + mọi thứ gắn/áp tường) · TRUNG (đồ giữa phòng) · TIỀN (sát ống kính).
# p = px/mét của mặt phẳng = tỉ lệ phối cảnh = tốc độ cuộn (v = p × 2,3 m/s). Mọi mảnh cùng tầng bake CÙNG p → cùng cỡ, cùng tốc độ.
from shots import o,G,X,K,H,E
Q=1.25
P=dict(garden=dict(sky=14,far=25,back=95,mid=160,near=215,front=520),game=dict(back=154,mid=208,front=520),xmasin=dict(back=165,mid=205,front=520))
kit=lambda n,ry=0,**k:dict(o(K,n+'__L0',ry=ry),**k)
def g(room,plane,role,d,pf=1,**k): return dict(d,ppm=P[room][plane]*pf,role=role,**k)
def grp(a,*n,no=None): return dict(parts=[dict(asset=a,nodes=list(n),**({'not':no} if no else {}))],pitch=0,yaw=0)
FULLX=[-.05,11.45,-.02,3.3]; FULLG=[-.12,10.52,-.02,5.62]
A='garden'; B='game'; C='xmasin'
R={
A:dict(
  spruceS=g(A,'sky','sky',kit('WG_16_Snowy_Evergreen_Bundle')),
  house=g(A,'far','far',dict(parts=[dict(asset=E,nodes=['HOUSE_L1','HOUSE_L2'],**{'not':'^(L2_Greenhouse|L2_Roof_Lounge|L2_Roof_Rail|L2_Roof_StairCap)'}),dict(asset=H,nodes=['exterior@L2-2','/^XMD[4678]/'])],yaw=.3,pitch=.04,clip=[-15.5,25.5,-.35,22.6]),ss=4),
  spruceF=g(A,'far','far',kit('WG_16_Snowy_Evergreen_Bundle',1.3)),
  fence=g(A,'back','back',dict(parts=[dict(asset=E,nodes=['FENCE','GATE'])],clip=[-3.2,13.2,-.3,2.2],pitch=0),ss=3),
  garl=g(A,'back','decor',kit('WG_12_Fence_Garland_2m'),fat=.5,ss=3),
  spruceM=g(A,'mid','mid',kit('WG_16_Snowy_Evergreen_Bundle',.6)),fir=g(A,'mid','mid',kit('WG_01_Grand_Christmas_Fir',.3)),post=g(A,'mid','mid',kit('WG_04_Twin_Lantern_Post',.35)),snowman=g(A,'mid','mid',kit('WG_09_Snowman',.35)),
  sleigh=g(A,'mid','mid',kit('WG_17_Festive_Sleigh',.2)),deer=g(A,'mid','mid',kit('WG_10_Illuminated_Reindeer',.15)),bench=g(A,'mid','mid',kit('WG_03_Cozy_Bench',.35)),
  gate=g(A,'near','near',kit('WG_02_Winter_Gateway',.5)),lamp=g(A,'near','near',kit('WG_05_Snow_Path_Lantern',.4)),gifts=g(A,'near','near',kit('WG_08_Christmas_Gifts',.3)),urn=g(A,'near','near',kit('WG_06_Winter_Urn')),cane=g(A,'near','near',kit('WG_11_Candy_Cane_Stake',.3)),
  fgSpruce=g(A,'front','fg',kit('WG_16_Snowy_Evergreen_Bundle'),shadow=0),fgFir=g(A,'front','wipe',kit('WG_01_Grand_Christmas_Fir',.3),shadow=0,close=5,pf=.66)),
B:dict(
  wall=g(B,'back','far',dict(grp(G,'Walls','Mezzanine','Mezz_Rail','Stair','Stair_Rail','Spiral_Stair','P_Sofa','/Plant/'),clip=FULLG),timber=1,ss=2),
  board=g(B,'back','board',o(G,'Score_Board'),pitch=0,ss=3),garl=g(B,'back','decor',kit('WG_12_Fence_Garland_2m'),fat=.5,ss=3),
  bball=g(B,'back','mid',o(G,'Basketball_1',ry=.5)),pong=g(B,'back','mid',o(G,'Arcade_Pong',ry=.42)),dance=g(B,'back','mid',o(G,'Dance_Machine',ry=-.4)),
  quiz=g(B,'mid','near',o(G,'Quiz_Booth',ry=.25)),hockey=g(B,'mid','near',o(G,'Air_Hockey',ry=.3),pitch=.16),foos=g(B,'mid','near',o(G,'Foosball',ry=.5),pitch=.16),pouf=g(B,'mid','near',o(G,'P_Pouf')),
  fgPlant=g(B,'front','fg',o(G,'P_Plant_Desk'),shadow=0),fgArcade=g(B,'front','wipe',o(G,'Arcade_Tetris',ry=.42),shadow=0)),
C:dict(
  wall=g(C,'back','far',dict(grp(X,'XM_In_Shell','XM_In_Windows','XM_In_SillSnow','XM_In_Skirting'),clip=FULLX),timber=1,ss=2.4),
  decor=g(C,'back','decor',dict(grp(X,'XM_In_Garland','XM_In_WallDecor','/NeedleSprays_XM_In_(Garland|WallDecor)/','XM_In_Sconce_Iron','/Pendant_Sconce/'),clip=FULLX),fat=.8,ss=2.4),
  furn=g(C,'back','mid',dict(grp(X,'XM_In_Fireplace','/Pendant_Hearth/','XM_In_Mantel_Decor','XM_In_Hearth','/NeedleSprays_XM_In_Mantel/','/XMD4_Mantel/','/XMD5_Mantel/','XMD6_Hearth_Ember_Bed','XMD7_Continuous_Arch_Mortar','XMD7_Radial_Arch_Stonework','XMD7_Knitted_Stockings','XM_In_HearthProps','/[Ff]ire/','XM_In_Tree','/XMD4_Tree/','XM_In_OrnamentBox','XMD5_Winter_Village_Console','XMD5_Candle_Window_Console','/NeedleSprays_XMD5_Candle/','XM_In_Easel',no='EdgeLighting|Interior_Seasonal'),clip=FULLX),ss=2.4),
  hang=g(C,'mid','decor',dict(grp(X,'/XMD5_(Ceiling_Festoon|Ceiling_Supports|Hanging_Stars|Pendant_Lanterns)/','XMD6_Ceiling_Eyelets'),clip=[-.05,11.45,1.9,3.3],zr=[-2.08,-.6]),fat=1.,ss=2.4),
  bench=g(C,'mid','near',o(X,'XM_In_GiftBench','/XMD4_Bench/','DeskLamp_Head',ry=-1.2),pitch=.13),arm=g(C,'mid','near',o(X,'XM_In_Armchair','Pendant_Reading_Bulb')),
  table=g(C,'mid','near',o(X,'XM_In_CoffeeTable','XMD7_Turned_Coffee_Tabletop','XMD5_Cocoa_And_Cookies','XMD7_Sculpted_Holly_Centerpiece'),pitch=.13),wrap=g(C,'mid','near',o(X,'XMD5_Gift_Wrapping_Corner')),
  fgGifts=g(C,'front','fg',kit('WG_08_Christmas_Gifts',.2),shadow=0),fgDresser=g(C,'front','wipe',o(X,'XM_In_CardDresser','/XMD4_Dresser/',ry=-1.25),shadow=0),
  stone=dict(grp(X,'XM_In_Fireplace'),ppm=300,role='wipe',clip=[4.28,5.02,1.62,3.2],shadow=0)),
}
