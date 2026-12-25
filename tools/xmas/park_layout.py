"""QUY HOẠCH VƯỜN THÀNH CÔNG VIÊN (map ngoài vườn, nhà L2). Trục chính cổng→cửa · đường dạo khép kín quanh nhà · 5 điểm dừng:
 đài phun nước (sau phải) · chòi nghỉ (trái) · vòng lửa trại (sau trái) · góc xích đu + vườn đá (phải) · quảng trường cây thông (trước trái, sẵn có).
python3 park_layout.py <ext.json: đá lót, vật cản, độ cao nền> → src/season/park-data.js (+ dời vài cụm thông trong xmas-garden-data.js khỏi chỗ chòi)"""
import json,math,re,os,sys,numpy as np
H=os.path.dirname(os.path.abspath(__file__)); E=json.load(open(sys.argv[1])); D=H+'/../../src/season/'
h=np.array([(-.2 if v is None else v) for v in E['h']]).reshape(85,-1)
def gy(x,z): i=min(max((x+26)*2,0),h.shape[1]-1.001); j=min(max((z+26)*2,0),h.shape[0]-1.001); a,b=int(i),int(j); u,v=i-a,j-b; return float((h[b,a]*(1-u)+h[b,a+1]*u)*(1-v)+(h[b+1,a]*(1-u)+h[b+1,a+1]*u)*v)
def cr(P,closed=False,step=.45):      # Catmull-Rom đều bước
    P=np.array(P,float); n=len(P); Q=[]; g=lambda i:P[i%n] if closed else P[min(max(i,0),n-1)]
    for i in range(n if closed else n-1):
        a,b,c,d=g(i-1),g(i),g(i+1),g(i+2)
        for t in np.linspace(0,1,24,endpoint=False): Q.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    Q.append(P[0] if closed else P[-1]); Q=np.array(Q); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; m=max(2,round(s[-1]/step)); u=np.linspace(0,s[-1],m+1); return np.c_[np.interp(u,s,Q[:,0]),np.interp(u,s,Q[:,1])]
RING=cr([(5,7.4),(9.4,8.0),(15,9.4),(20,9.1),(24,7.4),(27,4.6),(29,1),(29.9,-3),(29.4,-7.2),(30,-11.5),(29.3,-14.7),(27,-16.9),(24,-18.3),(19.6,-18.8),(15,-17.3),(10.2,-18.4),(5.5,-20.0),(.5,-19.1),(-5.8,-17.0),(-11.5,-17.9),(-16,-16.1),(-18.9,-13.6),(-19.8,-10.8),(-19.2,-8),(-19.1,-5),(-19.6,-2),(-19.3,1.7),(-18,5),(-15.6,8),(-10,9.7),(-5.9,9.7),(-1,8.2)],True)
FC=(5,7.6); GC=(-15,-6); WC=(18.6,-14.5); CF=(-9.4,-13.9); SC=(26.75,-5.2)      # tâm: sân đài phun · chòi · vườn hoa mùa đông · vòng lửa · xích đu
PATHS=[(RING,1.9),(cr([(5,13.9),(5,10),(5,3.1)]),2.5),(cr([(9.0,-10.2),(9.1,-13),(9.6,-16),(10.2,-18.4)]),1.7),
 (cr([(-19.1,-6.3),(-17.2,-6.1),(-15,-6)]),1.6),(cr([(9.3,-14.5),(13,-14.5),(18.6,-14.5)]),1.6),(cr([(18.6,-14.5),(19.0,-16.6),(19.4,-18.8)]),1.6),(cr([(29.6,-5.2),(28.2,-5.2),(26.75,-5.2)]),1.6),(cr([(-9.4,-13.9),(-10.2,-15.8),(-11.0,-17.9)]),1.5)]
PLAZAS=[(*FC,4.0),(*WC,2.95),(*GC,2.95),(*CF,2.55),(*SC,2.1)]
GZ,FO,SW,HE,FB,RK,FP,BE,BF='PK_Gazebo PK_Fountain PK_Swing PK_Hedge PK_FlowerBed PK_RockGarden PK_Campfire PK_Bench PK_BirdFeeder'.split(); LA,TW,FI='WG_05_Snow_Path_Lantern','WG_04_Twin_Lantern_Post','WG_16_Snowy_Evergreen_Bundle'
R={GZ:2.2,FO:1.75,SW:1.1,HE:.8,FB:.95,RK:1.35,FP:1.9,BE:.85,BF:.35,LA:.24,TW:.62,FI:.42}; CR={GZ:2.15,FO:1.65,SW:.95,HE:.55,FB:.75,RK:1.1,FP:.75,BE:.62,BF:.2,LA:.2,TW:.3,FI:.3}
P=[]; a=lambda k,x,z,s=1.,yaw=0.:P.append([k,x,z,s,yaw]); PO=lambda c,r,t:(c[0]+r*math.cos(math.radians(t)),c[1]+r*math.sin(math.radians(t)))
def arc(c,r,t0,t1,s=.86):      # hàng rào cắt tỉa ôm vòng tròn, các khúc nối liền
    n=max(1,round(math.radians(t1-t0)*r/(1.58*s))); [a(HE,*PO(c,r,t0+(i+.5)*(t1-t0)/n),s,math.pi/2-math.radians(t0+(i+.5)*(t1-t0)/n)) for i in range(n)]
def face(c,r,t,k=BE): x,z=PO(c,r,t); a(k,x,z,1,math.atan2(c[0]-x,c[1]-z))      # ghế quay vào tâm
# 1) SÂN TRƯỚC — trang trọng: đài phun giữa trục cổng→cửa, bốn cung hàng rào, bốn cột đèn, hai cặp thông + bồn hoa soi gương qua trục x=5
a(FO,*FC); [arc(FC,4.55,*t) for t in((25,64),(116,155),(199,227),(313,341))]
for sx in(-1,1):
    for sz in(-1,1): a(TW,5+sx*2.42,7.6+sz*2.42,.86,0)
    a(FI,5+sx*4.3,12.15,1.5,sx); a(FB,5+sx*4.6,3.75,.82,sx)
# 2) CHÂN TƯỜNG NHÀ — rào thấp liền mạch, thông nhọn làm nhịp, hai cánh soi gương
for m in(lambda x:x,lambda x:10-x): [a(HE,m(x),-.30,1,0) for x in(-1.45,-4.95,-6.6,-8.25)]; a(FI,m(-3.2),-.15,1.35,m(1))
# 3) CHÒI NGHỈ (trái): rào ôm nửa vòng, hai ghế, hai đèn ở lối vào
a(GZ,*GC,1,math.pi/2); arc(GC,3.55,-128,128,.9); a(LA,-18.0,-7.55,1.1); a(LA,-18.0,-4.75,1.1)
# 4) VƯỜN HOA MÙA ĐÔNG (sau phải): một bồn hoa lớn ở tâm, ba ghế nhìn vào, rào khép
a(FB,*WC,1.3); [face(WC,2.38,t) for t in(-38,38)]; arc(WC,3.55,-68,68,.9); arc(WC,3.55,112,158,.9); arc(WC,3.55,202,248,.9) if 0 else None; [a(LA,*PO(WC,2.45,t),1.1) for t in(140,-140)]
# 5) VÒNG LỬA (sau trái): lửa là điểm nhấn duy nhất, thông làm phông
a(FP,*CF); [a(FI,*PO(CF,3.6,t),k,t) for t,k in((-166,1.7),(-122,1.2),(160,1.35))]
# 6) XÍCH ĐU + VƯỜN ĐÁ (phải): góc duy nhất kiểu tự nhiên
a(SW,*SC,1,math.pi/2); a(RK,23.3,-7.6,1.15,2.1); a(RK,23.7,-2.3,.75,4.0); a(FI,22.6,-5.3,1.9,1); a(BF,27.2,-8.0,1,-.8)
# 7) ĐƯỜNG DẠO: đèn thấp cách đều bên trong, bốn ghế
s_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(RING,axis=0),axis=1))]; C=np.array([5,-5.5]); N_=15
def along(i,inn,off):
    p=RING[i%len(RING)]; q=RING[(i+1)%len(RING)]-RING[(i-1)%len(RING)]; q/=np.linalg.norm(q); n=np.array([-q[1],q[0]]); n=n if (np.dot(n,C-p)>0)==inn else -n; return p+n*off,-n
for j in range(N_):
    c,_=along(int(np.argmin(abs(s_-(j+.5)*s_[-1]/N_))),True,1.27)
    if not any(math.hypot(c[0]-x,c[1]-z)<r+.45 for x,z,r in PLAZAS): a(LA,c[0],c[1],1.1,0)
for x,z in((14.2,9.3),(-4.2,9.3),(26.2,-17.3),(-16.6,-15.6)):
    c,f=along(int(np.argmin(np.hypot(RING[:,0]-x,RING[:,1]-z))),True,1.62); a(BE,c[0],c[1],1,math.atan2(f[0],f[1]))
if __name__=='__main__':
    t=open(D+'xmas-garden-data.js').read(); m=re.search(r'export const GARDEN = (\[.*?\]);\n',t); G=json.loads(m[1])
    KEEP=[('WG_02',None),('WG_12',None),('WG_06',[(2.65,3.75),(7.35,3.75)]),('WG_07',None),('WG_01',None),('WG_08',[(-4.35,5.55),(-7.55,5.75),(-5.75,6.3),(14.55,4.1),(18.35,5.75),(1.75,-13.45)]),('WG_10',None),('WG_03',[(-2.2,5.35),(4.0,-13.6)]),('WG_09',None),('WG_17',None),('WG_16',[(-1.7,-13.3)]),('WG_11',[(2.25,12.1),(7.75,12.1)])]
    ok=lambda g:any(g[0].startswith(k) and (L is None or (g[1],g[3]) in L) for k,L in KEEP); G0=G; G=[g for g in G if ok(g)]; mv={}
    for g in G:
        k=(g[1],g[3])
        if k in mv: g[1],g[3]=mv[k]; g[2]=round(gy(*mv[k])-.036,4)
    T=t[:m.start(1)]+json.dumps(G,separators=(',',':'))+t[m.end(1):]; c=re.search(r'export const CLEAR = (\[.*?\]);',T); CL=[x for x in json.loads(c[1]) if x[0]!=5 and (any(abs(x[0]-g[1])<.02 and abs(x[1]-g[3])<.02 for g in G) or not any(abs(x[0]-g[1])<.02 and abs(x[1]-g[3])<.02 for g in G0))]
    for x in CL:
        if (x[0],x[1]) in mv: x[0],x[1]=mv[(x[0],x[1])]
    T=T[:c.start(1)]+json.dumps(CL,separators=(',',':'))+T[c.end(1):]; open(D+'xmas-garden-data.js','w').write(T)
    HOUSE=[(-10.4,0,-10.5,-1.0),(-.35,10.35,-8.5,1.05),(9.9,20.4,-10.5,-1.0)]; native=[c for c in E['c'] if not any(abs(c[0]-g[1])<.05 and abs(c[1]-g[3])<.05 for g in G0)]; bad=0; out=[]
    def dseg(x,z): return min((float(np.min(np.hypot(p[:,0]-x,p[:,1]-z)))-w/2) for p,w in PATHS)
    for i,(k,x,z,s,y) in enumerate(P):
        r=R[k]*s; e=[]; hx=k==HE
        for cx,cz,q,hh in native:
            if math.hypot(x-cx,z-cz)<(r*.8 if not hx else .5)+q*.85: e.append(f'chạm vật có sẵn ({cx},{cz}) r{q}')
        for x0,x1,z0,z1 in HOUSE:
            if math.hypot(max(x0-x,0,x-x1),max(z0-z,0,z-z1))<(r*.8 if not hx else .3): e.append('chạm nhà')
        if k in(BE,FB,RK,TW,LA,BF,HE) and not any(math.hypot(x-px,z-pz)<pr+.2 for px,pz,pr in PLAZAS):
            d=dseg(x,z); q={BE:.35,LA:.12,TW:.2,HE:.38}.get(k,r*.85)
            if d<q: e.append(f'lấn đường {d:.2f}<{q:.2f}')
        for g in G:
            if g[0].startswith(('WG_12','WG_02')): continue
            q=.35 if 'Lantern' in g[0] or 'Stake' in g[0] else .8*(g[4] if not isinstance(g[4],list) else 1)
            if math.hypot(x-g[1],z-g[3])<(r if not hx else .45)*.8+q*.8: e.append(f'chồng {g[0]} ({g[1]},{g[3]})')
        for p in P[:i]:
            if math.hypot(x-p[1],z-p[2])<(r+R[p[0]]*p[3])*.72 and not(hx and p[0]==HE) and FO not in(k,p[0]) : e.append(f'chồng {p[0]}@{p[1]:.1f},{p[2]:.1f}')
        if e: bad+=1; print('!!',k,round(x,2),round(z,2),'·','; '.join(e))
        out.append([k,round(x,3),round(gy(x,z)-.02,4),round(z,3),s,round(y,3)])
    J=lambda v:json.dumps(v,separators=(',',':')); js='// TỰ SINH: tools/xmas/park_layout.py — quy hoạch công viên (sửa ở đó, không sửa file này)\n// PARK [món, x, y, z, tỉ lệ, yaw] · PATHS [[điểm…], rộng] · PLAZAS [x, z, bán kính] (toạ độ map vườn)\n'
    js+='export const PARK = '+J(out)+';\nexport const PARK_R = '+J(CR)+';\nexport const PATHS = '+J([[[[round(float(q[0]),2),round(float(q[1]),2)] for q in p],w] for p,w in PATHS])+';\nexport const PLAZAS = '+J(PLAZAS)+';\n'
    js+='// chỗ cỏ rạp quanh món đồ\nexport const PARK_CLEAR = '+J([[round(x,2),round(z,2),round(R[k]*s*.95+.15,2)] for k,x,z,s,y in P if k!=HE]+[[round(x+d,2),round(z,2),.55] for k,x,z,s,y in P if k==HE for d in((-.5,.5) if abs(y)<.1 else (0,))])+';\n'
    open(D+'park-data.js','w').write(js); print(len(P),'món ·',bad,'lỗi')
