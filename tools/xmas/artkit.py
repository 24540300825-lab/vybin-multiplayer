"""Tranh và thảm vẽ bằng cairo (không dùng tác phẩm có sẵn)."""
import cairo,math,numpy as np; from PIL import Image
def H(h): return tuple(int(h[i:i+2],16)/255 for i in(1,3,5))
def cv(w,h,bg): s=cairo.ImageSurface(cairo.FORMAT_RGB24,w,h); c=cairo.Context(s); c.set_source_rgb(*H(bg)); c.paint(); return s,c
def out(s,grain=5,seed=1): a=np.ndarray((s.get_height(),s.get_width(),4),'u1',bytes(s.get_data()))[:,:,2::-1].astype('f4'); a+=np.random.default_rng(seed).normal(0,grain,a.shape[:2])[...,None]; return Image.fromarray(a.clip(0,255).astype('u1'))
def leaf(c,x,y,L,w,a,col):
    c.save(); c.translate(x,y); c.rotate(a); c.move_to(0,0); c.curve_to(L*.25,-w,L*.75,-w*.8,L,0); c.curve_to(L*.75,w*.8,L*.25,w,0,0); c.set_source_rgb(*H(col)); c.fill_preserve(); c.restore()
    c.save(); c.translate(x,y); c.rotate(a); c.move_to(0,0); c.line_to(L*.92,0); c.set_line_width(max(1,w*.08)); c.set_source_rgba(1,1,1,.35); c.stroke(); c.restore()
def botanic(kind,bg='#efe6d4',cols=('#6f8a5e','#8fa577','#55704a'),fl='#d98a94',seed=3,w=600,h=800):      # cành lá / hoa
    s,c=cv(w,h,bg); r=np.random.default_rng(seed); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_source_rgb(*H(cols[2])); c.set_line_width(7); pts=[(w*.5+math.sin(t*2.2+seed)*w*.06,h*(.94-.80*t)) for t in np.linspace(0,1,30)]; c.move_to(*pts[0]); [c.line_to(*p) for p in pts]; c.stroke()
    if kind=='fern':
        for i in range(3,30): x,y=pts[i]; L=w*.36*math.sin((i/30)**.7*math.pi*.96)+20; [leaf(c,x,y,L,L*.13,-math.pi/2+g*1.05,cols[i%3]) for g in(-1,1)]
    elif kind=='euca':
        for i in range(3,30,2): x,y=pts[i]; q=w*.10*(1.25-i/40); g=1 if i//2%2 else -1; a=-math.pi/2+g*1.0; leaf(c,x,y,q*2.1,q*.95,a,cols[i//2%3]); leaf(c,x,y,q*1.7,q*.8,-math.pi/2-g*1.25,cols[(i//2+1)%3])
    else:
        for i in(6,9,12,15): x,y=pts[i]; g=1 if i%2 else -1; leaf(c,x,y,w*.34,w*.07,-math.pi/2+g*.9,cols[i%3])
        for x,y,R in((pts[-1][0],pts[-1][1]+h*.05,w*.2),(w*.27,h*.42,w*.13),(w*.74,h*.36,w*.14)):
            c.set_source_rgb(*H(cols[2])); c.set_line_width(5); c.move_to(*pts[10]); c.curve_to(x,h*.6,x,y+R*2,x,y); c.stroke()
            for k in range(2):
                n=11 if k==0 else 7; rr=R*(1-.42*k)
                for i in range(n): a=i/n*2*math.pi+k*.3; v=H(fl); f=1-.13*(i%2)+.10*k; c.set_source_rgb(*[min(1,q*f) for q in v]); c.save(); c.translate(x,y); c.rotate(a); c.scale(1,.46); c.arc(rr*.56,0,rr*.48,0,7); c.fill(); c.restore()
            c.set_source_rgb(*H('#e9b95a')); c.arc(x,y,R*.2,0,7); c.fill()
    return out(s)
def hills(sun,sky,cols,w=800,h=600,seed=2):      # đồi + mặt trời kiểu giữa thế kỷ
    s,c=cv(w,h,sky); r=np.random.default_rng(seed); c.set_source_rgb(*H(sun)); c.arc(w*.66,h*.34,h*.17,0,7); c.fill(); n=len(cols)
    for i,k in enumerate(cols):
        y=h*(.42+.52*i/n); a,b,p=r.uniform(.03,.09)*h,r.uniform(1,2.1),r.uniform(0,6); c.move_to(0,h); [c.line_to(x,y+a*math.sin(x/w*b*math.pi+p)+a*.4*math.sin(x/w*b*7+p)*(i<2)) for x in range(0,w+9,8)]; c.line_to(w,h); c.close_path(); c.set_source_rgb(*H(k)); c.fill()
    return out(s)
def shapes(bg,cols,w=600,h=800,seed=1):      # hình khối trừu tượng
    s,c=cv(w,h,bg); P=[(.36,.30,.24),(.66,.52,.27),(.34,.74,.20)]
    for i,(x,y,R) in enumerate(P):
        c.set_source_rgb(*H(cols[i])); c.save(); c.translate(w*x,h*y); c.rotate(seed*.7+i*1.3); c.arc(0,0,w*R,0,math.pi if i!=1 else 7); c.close_path(); c.fill(); c.restore()
    c.set_source_rgb(*H(cols[3])); c.set_line_width(9); c.set_line_cap(cairo.LINE_CAP_ROUND); c.move_to(w*.18,h*.9); c.curve_to(w*.4,h*.45,w*.55,h*.8,w*.84,h*.14); c.stroke(); return out(s)
def chart(bg='#e8dcc0',ink='#6a4a30',sea='#a9c0b4',w=900,h=640,seed=5):      # bản đồ phiêu lưu (vẽ tay, không địa danh thật)
    s,c=cv(w,h,sea); r=np.random.default_rng(seed); c.set_line_width(1); c.set_source_rgba(*H(ink),.28)
    for i in range(0,w,60): c.move_to(i,0); c.line_to(i,h); c.stroke()
    for i in range(0,h,60): c.move_to(0,i); c.line_to(w,i); c.stroke()
    for cx,cy,R in((.24,.38,.17),(.55,.26,.13),(.62,.68,.18),(.86,.42,.10),(.2,.8,.08)):
        q=[(cx*w+math.cos(t)*R*w*(1+.22*math.sin(3*t+cx*9)+.12*math.sin(7*t+cy*7)),cy*h+math.sin(t)*R*w*.72*(1+.2*math.sin(2*t+cy*5)+.1*math.sin(9*t))) for t in np.linspace(0,2*math.pi,90)]; c.move_to(*q[0]); [c.line_to(*p) for p in q]; c.close_path(); c.set_source_rgb(*H(bg)); c.fill_preserve(); c.set_source_rgb(*H(ink)); c.set_line_width(4); c.stroke()
        for k in range(int(R*40)): x,y=cx*w+r.normal(0,R*w*.38),cy*h+r.normal(0,R*w*.26); c.move_to(x-11,y+8); c.line_to(x,y-9); c.line_to(x+11,y+8); c.set_line_width(3); c.stroke()
    c.set_source_rgb(*H('#b4482f')); c.set_line_width(6); c.set_dash([18,13]); c.move_to(w*.2,h*.8); c.curve_to(w*.3,h*.5,w*.45,h*.6,w*.55,h*.28); c.curve_to(w*.7,h*.1,w*.8,h*.7,w*.86,h*.42); c.stroke(); c.set_dash([])
    for x,y in((.2,.8),(.55,.28),(.86,.42)): c.arc(x*w,y*h,13,0,7); c.fill()
    c.save(); c.translate(w*.42,h*.84); c.set_source_rgb(*H(ink))
    for i in range(8): c.rotate(math.pi/4); L=52 if i%2 else 30; c.move_to(0,-L); c.line_to(8,0); c.line_to(-8,0); c.close_path(); c.fill()
    c.restore(); return out(s,7)
def plans(bg='#2f5878',ink='#e8f0ee',w=800,h=600,kind='sleigh'):      # bản vẽ kỹ thuật
    s,c=cv(w,h,bg); c.set_source_rgba(1,1,1,.12); c.set_line_width(1)
    for i in range(0,w,25): c.move_to(i,0); c.line_to(i,h); c.stroke()
    for i in range(0,h,25): c.move_to(0,i); c.line_to(w,i); c.stroke()
    c.set_source_rgb(*H(ink)); c.set_line_width(4); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    if kind=='sleigh': c.move_to(150,420); c.line_to(560,420); c.curve_to(680,420,690,300,620,290); c.stroke(); c.move_to(180,360); c.curve_to(150,250,190,200,230,190); c.line_to(250,290); c.line_to(440,290); c.curve_to(470,230,540,220,560,250); c.curve_to(590,330,520,360,480,360); c.close_path(); c.stroke(); [(c.move_to(x,360),c.line_to(x,420),c.stroke()) for x in(230,330,450)]; [(c.arc(x,420,7,0,7),c.stroke()) for x in(230,330,450)]
    else: c.arc(270,330,120,0,7); c.stroke(); c.arc(270,330,16,0,7); c.stroke(); [(c.move_to(270+16*math.cos(a),330+16*math.sin(a)),c.line_to(270+120*math.cos(a),330+120*math.sin(a)),c.stroke()) for a in np.linspace(0,2*math.pi,9)[:-1]]; c.rectangle(470,210,200,240); c.stroke(); c.move_to(470,300); c.line_to(670,300); c.stroke(); c.arc(570,375,40,0,7); c.stroke()
    c.set_line_width(2); c.move_to(150,490); c.line_to(690,490); c.stroke(); [(c.move_to(x,480),c.line_to(x,500),c.stroke()) for x in(150,420,690)]; c.rectangle(560,520,200,50); c.stroke(); [(c.move_to(575,532+k*12),c.line_to(575+(150,110,130)[k],532+k*12),c.stroke()) for k in range(3)]; return out(s,4)
def kilim(bg,cols,w=600,h=900,border=None):      # thảm dệt hình thoi
    s,c=cv(w,h,bg); b=border or cols[0]; m=w*.07; c.set_source_rgb(*H(b)); c.rectangle(0,0,w,h); c.rectangle(m,h-m,w-2*m,2*m-h); c.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); c.fill(); c.set_fill_rule(cairo.FILL_RULE_WINDING); n=round(h/w*3); q=(h-2*m)/n
    for i in range(n):
        cy=m+q*(i+.5)
        for k,f in enumerate((.98,.70,.42,.16)): c.set_source_rgb(*H(([*cols,bg])[(k+i%2)%(len(cols)+1)])); a=(w/2-m*1.35)*f; e=q*.49*f; c.move_to(w/2-a,cy); c.line_to(w/2,cy-e); c.line_to(w/2+a,cy); c.line_to(w/2,cy+e); c.close_path(); c.fill()
        for x in(m*1.7,w-m*1.7):
            for y in(cy-q*.5,): c.set_source_rgb(*H(cols[(i+1)%len(cols)])); c.move_to(x-m*.5,y); c.line_to(x,y-m*.5); c.line_to(x+m*.5,y); c.line_to(x,y+m*.5); c.close_path(); c.fill()
    for y in range(6,h,int(m*1.1)): c.set_source_rgb(*H(bg)); [(c.rectangle(x,y,m*.28,m*.5),c.fill()) for x in(m*.35,w-m*.63)]
    for x in range(int(m),int(w-m),int(m*1.1)): [(c.rectangle(x,y,m*.5,m*.28),c.fill()) for y in(m*.35,h-m*.63)]
    return out(s,4)
def wool(bg,ln,w=600,h=900,k=(.055,.085),lw=(.012,.004)):      # thảm len trơn: một màu, hai đường chỉ viền — nền lặng cho đồ trong phòng nổi lên
    s,c=cv(w,h,bg); g=np.random.default_rng(3)
    for y in range(0,h,3): c.set_source_rgba(0,0,0,float(g.uniform(0,.055))); c.rectangle(0,y,w,1.6); c.fill()
    c.set_source_rgb(*H(ln)); [(c.set_line_width(w*b),c.rectangle(w*a,w*a,w-2*w*a,h-2*w*a),c.stroke()) for a,b in zip(k,lw)]; return out(s,4)
def disc(bg,ln,w=600):      # thảm len tròn trơn, hai đường chỉ sát mép
    s,c=cv(w,w,bg); R=w/2; c.set_line_width(1.4); c.set_source_rgba(0,0,0,.05); [(c.arc(R,R,r,0,7),c.stroke()) for r in range(6,int(R),6)]; c.set_source_rgb(*H(ln)); [(c.set_line_width(w*b),c.arc(R,R,R*a,0,7),c.stroke()) for a,b in((.92,.012),(.875,.004))]; return out(s,6)
def rings(cols,w=600):      # thảm tròn bện
    s,c=cv(w,w,cols[0]); R=w/2; n=14
    for i in range(n): c.set_source_rgb(*H(cols[(0,0,1,0,2,2,0,1,1,0,2,0,1,2)[i]%len(cols)])); c.arc(R,R,R*(1-i/n),0,7); c.fill()
    c.set_source_rgba(0,0,0,.10); c.set_line_width(2)
    for i in range(n): c.arc(R,R,R*(1-i/n),0,7); c.stroke()
    return out(s,6)
PX={'tim':['..11...11..','.1111.1111.','11311111111','13111111111','11111111111','.111111111.','..1111111..','...11111...','....111....','.....1.....'],
'tên lửa':['.....1.....','....111....','....121....','...12221...','...11111...','...11111...','..3111113..','.331111133.','.33.111.33.','....444....','.....4.....'],
'mèo':['1.........1','11.......11','111111111111'[:11],'11111111111','11211111211','11211111211','11111311111','11131113111','.111111111.','..1111111..'],
'cúp':['..1111111..','11111111111','1.1121111.1','1.1211111.1','11111111111','..1111111..','...11111...','....111....','.....1.....','...33333...','..3333333..']}
def pixel(k,bg,cols,w=600,h=800):      # áp phích điểm ảnh
    s,c=cv(w,h,bg); G=PX[k]; n=max(map(len,G)); q=w*.72/n; x0=(w-n*q)/2; y0=(h-len(G)*q)*.42
    c.set_source_rgba(*H(cols[1]),.16); c.set_line_width(2)
    for i in range(0,w+1,50): c.move_to(i,0); c.line_to(i,h); c.stroke()
    for i in range(0,h+1,50): c.move_to(0,i); c.line_to(w,i); c.stroke()
    for y,r in enumerate(G):
        for x,v in enumerate(r):
            if v!='.': c.set_source_rgb(*H(cols[int(v)-1])); c.rectangle(x0+x*q+1,y0+y*q+1,q-2,q-2); c.fill()
    for i in range(3): c.set_source_rgb(*H(cols[i%len(cols)])); c.rectangle(w*.32+i*w*.13,h*.86,w*.10,h*.022); c.fill()
    return out(s,3)
if __name__=='__main__':
    L=[botanic('fern'),botanic('euca'),botanic('flower'),shapes('#efe4d0',['#c9743c','#8fa58a','#d9a441','#5b4636']),hills('#e2a04a','#f0dcc0',['#c9b58c','#9db08c','#6f8f7a','#c87a4a']),chart(),plans(),plans(kind='x'),kilim('#efe3cd',['#b5563c','#d9a441','#5f7f6c']),rings(['#eadfc8','#c98a92','#a9b89a'])]; W=Image.new('RGB',(1500,620),'#777'); x=y=0
    for i in L: i.thumbnail((290,300)); W.paste(i,(x%1500,x//1500*310)); x+=300
    W.save('/tmp/s/art.png')
