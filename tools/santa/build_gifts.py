# Dựng bộ quà Secret Santa.  python3 tools/santa/build_gifts.py [thư mục ra]
# Ra: gifts.blend (mỗi món một object GIFT_*, retouch thoải mái, giữ tên) + gifts_raw.glb + previews. Đóng gói vào game: tools/santa/pack.sh
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith('.py') else '/tmp/santa'
os.makedirs(OUT, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True)
ALL = []; reg = lambda f: (ALL.append(f), f)[1]
def star(n, R, r, rot=PI/2): return [((R if i % 2 == 0 else r)*math.cos(rot+i*PI/n), (R if i % 2 == 0 else r)*math.sin(rot+i*PI/n)) for i in range(2*n)]
def heart(s=1, n=28): return [(s*.062*16*math.sin(t)**3, s*.062*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))) for t in [2*PI*i/n for i in range(n)]]
def circ(r, n=24, cx=0, cy=0, sy=1): return [(cx+r*math.cos(2*PI*i/n), cy+r*sy*math.sin(2*PI*i/n)) for i in range(n)]

# ============================================================ DỄ THƯƠNG
def bear(g, body='fur', belly='furL', scarf='red', nose='choco', zombie=False):
    F = dict(noiseA=.018, noiseF=9)
    g.ball((0,0,.40), .34, body, (1,.86,1.05), seg=28, **F); g.ball((0,-.13,.38), .25, belly, (1,.72,1.05), seg=22)
    g.ball((0,-.02,.98), .36, body, (1.08,.94,.94), seg=30, **F); g.ball((0,-.30,.90), .155, belly, (1.15,.8,.82), seg=20); g.ball((0,-.425,.955), .05, nose, (1.25,.8,.85), seg=14)
    g.tube([(0,-.43,.92),(0,-.43,.87)], .009, nose, seg=6); g.smile((0,-.418,.865), .055, .009, nose)
    for q in (-1, 1):
        g.ball((q*.27,0,1.26), .125, body, (1,.62,1), seg=18, **F); g.ball((q*.27,-.06,1.255), .08, belly, (1,.4,1), seg=14)
        g.ball((q*.34,-.12,.50), .125, body, (.85,.95,1.6), rot=(.55,q*.55,0), seg=18, **F); g.ball((q*.20,-.34,.14), .15, body, (1,1.15,.95), seg=20, **F); g.ball((q*.20,-.50,.15), .09, belly, (1,.32,1), seg=16)
        if not zombie: g.eye((q*.145,-.335,1.03), .042, white=False)
        if not zombie: g.ball((q*.235,-.30,.90), .05, 'pink', (1,.4,.7), rot=(0,0,q*.7), seg=12)
    g.torus((0,-.01,.70), .245, .075, scarf, sc=(1,.92,.8), seg=26, noiseA=.012, noiseF=12); g.box((.13,-.30,.54), (.13,.055,.30), scarf, .02, rot=(-.18,-.12,.1)); 
    for i in range(4): g.box((.088+i*.03,-.325,.375), (.018,.03,.06), 'cream', .006, rot=(-.18,-.12,.1))
@reg
def gau_bong(): g = G('gau_bong', 'Gấu bông quàng khăn', 'cute'); bear(g); return g
@reg
def coc_cacao():
    g = G('coc_cacao', 'Cốc ca cao bự', 'cute'); g.lathe((0,0,0), [(0,.02),(.30,0),(.335,.03),(.36,.12),(.37,.4),(.385,.70),(.375,.725),(.35,.715),(.34,.66),(.335,.60),(0,.60)], 'red', seg=36)
    g.lathe((0,0,.60), [(0,.015),(.2,.02),(.337,.008)], 'choco', seg=30); g.tube([(.36,0,.58),(.53,0,.62),(.62,0,.46),(.58,0,.27),(.37,0,.20)], .05, 'red', smoothN=6, seg=12)
    random.seed(4)
    for i, (x, y, z) in enumerate([(-.14,-.1,.66),(.08,-.16,.67),(.17,.06,.66),(-.05,.12,.67),(-.2,.1,.65),(.01,-.02,.75)]): g.cyl((x,y,z-.04), .075, .10, ['white','pink','cream'][i%3], bev=.03, rot=(random.uniform(-.5,.5),random.uniform(-.5,.5),i), seg=16)
    g.extr(star(6,.15,.075), .03, 'cream', (0,-.375,.38), bev=.01); g.tube([(-.10,.18,.55),(-.22,.24,1.0),(-.26,.26,1.12),(-.18,.23,1.20),(-.09,.19,1.13)], .03, 'white', smoothN=5, seg=10)
    for i in range(5): t = i/4; g.torus((-.125-.10*t,.19+.05*t,.68+.32*t), .031, .012, 'crimson', rot=(.1,-.25,0), seg=14, seg2=6)
    return g
@reg
def cau_tuyet():
    g = G('cau_tuyet', 'Quả cầu tuyết', 'cute'); g.lathe((0,0,0), [(0,0),(.40,0),(.42,.03),(.40,.09),(.35,.13),(.34,.18),(.36,.21),(.33,.24),(0,.24)], 'woodD', seg=36); g.torus((0,0,.215), .345, .022, 'gold', seg=36, seg2=8); g.box((0,-.375,.10), (.26,.05,.09), 'gold', .015); g.text('VY & BIN', (0,-.405,.10), .055, 'crimson', d=.004)
    g.lathe((0,0,.22), [(0,.10),(.22,.10),(.31,.06),(.33,.0)], 'snow', seg=30, noiseA=.02); g.box((.05,.02,.42), (.24,.20,.20), 'cream', .012); g.extr([(-.17,0),(.17,0),(0,.17)], .26, 'crimson', (.05,.02,.51), bev=.01); g.extr([(-.185,.02),(0,.205),(.185,.02),(.16,.0),(0,.16),(-.16,0)], .29, 'snow', (.05,.02,.515), bev=.008)
    g.box((.05,-.085,.39), (.065,.03,.12), 'woodD', .008); g.box((.125,-.085,.44), (.05,.02,.05), 'glow', .005); g.box((-.025,-.085,.44), (.05,.02,.05), 'glow', .005); g.box((.12,.05,.63), (.05,.05,.12), 'brick', .006)
    for x, y, k in ((-.17,-.02,1),(-.10,.15,1.15),(.23,.10,.8)):
        for i in range(3): g.cyl((x,y,.32+i*.07*k), .085*k*(1-i*.24), .11*k, 'pine', r2=.012, bev=.006, seg=14)
    random.seed(2)
    for i in range(26): a = random.uniform(0,6.28); r = random.uniform(.05,.27); z = random.uniform(.55,.86); r *= math.sqrt(max(0,1-((z-.56)/.38)**2)); g.ball((r*math.cos(a), r*math.sin(a), z), .011, 'white', seg=6)
    g.ball((0,0,.555), .375, 'glass', seg=36); return g
@reg
def meo_ngu():
    g = G('meo_ngu', 'Mèo ngủ hình ổ bánh', 'cute'); F = dict(noiseA=.012, noiseF=10); g.ball((.02,.06,.25), .42, 'orange', (1.28,.86,.62), seg=34, **F); g.ball((.02,-.12,.17), .3, 'cream', (1.2,.7,.5), seg=22)
    g.push((-.30,-.24,.36)); g.ball((0,0,0), .25, 'orange', (1.1,.94,.9), seg=28, **F); g.ball((0,-.17,-.06), .11, 'cream', (1.3,.7,.8), seg=16); g.ball((0,-.25,-.02), .022, 'rose', (1.3,.8,.8), seg=10); g.smile((-.03,-.25,-.055), .03, .007); g.smile((.03,-.25,-.055), .03, .007)
    for q in (-1,1):
        g.cyl((q*.145,.01,.15), .085, .15, 'orange', r2=.012, bev=.01, rot=(.1,q*.28,0), seg=14, sc=(1,.6,1)); g.cyl((q*.145,-.022,.155), .05, .10, 'pink', r2=.008, bev=.006, rot=(.1,q*.28,0), seg=12, sc=(1,.5,1)); g.smile((q*.105,-.225,.035), .042, .010)
        for z in (-.05,-.085): g.tube([(q*.13,-.2,z),(q*.33,-.24,z+(.02 if z>-.06 else -.03))], .005, 'white', seg=5)
    g.hat((.03,.03,.17), .155, rot=(-.1,.25,.2)); g.pop()
    for i, x in enumerate((-.02,.14,.30)): g.tube([(x-.03,-.20,.42-i*.03),(x,.05,.515-i*.02),(x+.03,.28,.42-i*.03)], .028, 'terra', smoothN=5, seg=8, sc=(1,1,1))
    g.tube([(.46,.16,.18),(.60,-.04,.13),(.50,-.26,.11),(.25,-.36,.10),(.05,-.38,.10)], [.075,.08,.08,.075,.055], 'orange', smoothN=6, seg=14); g.ball((.03,-.38,.10), .065, 'cream', seg=12); return g
@reg
def gang_tay():
    g = G('gang_tay', 'Găng tay len một đôi', 'cute')
    for q in (-1,1):
        g.push((q*.27,0,0), (0,q*.10,0)); g.ball((0,0,.62), .235, 'green' if q<0 else 'red', (1,.48,1.38), seg=26); g.ball((-q*.235,-.01,.52), .095, 'green' if q<0 else 'red', (1,.62,1.5), rot=(0,-q*.6,0), seg=16)
        for i in range(14): a = i/14*2*PI; g.cyl((.165*math.cos(a),.085*math.sin(a),.10), .040, .26, 'cream', bev=.03, seg=10)
        g.lathe((0,0,.12), [(0,0),(.165,0),(.17,.2),(0,.2)], 'cream', seg=20, sc=(1,.55,1)); g.extr(star(6,.13,.06), .02, 'cream', (0,-.118,.64), bev=.006); 
        for i in range(6): a = i/6*2*PI; g.ball((.165*math.cos(a),-.098,.64+.165*math.sin(a)), .015, 'cream', seg=8)
        g.pop()
    g.tube([(-.27,0,.05),(-.12,-.18,.02),(.0,-.10,.015),(.14,-.2,.02),(.27,0,.05)], .014, 'cream', smoothN=7, seg=7); return g
@reg
def chim_canh_cut():
    g = G('chim_canh_cut', 'Cánh cụt đeo bịt tai', 'cute'); g.lathe((0,0,.05), [(0,0),(.2,.0),(.31,.10),(.345,.30),(.33,.52),(.30,.70),(.27,.86),(.19,1.0),(.08,1.06),(0,1.07)], 'navy', seg=32, sc=(1,.9,1)); g.ball((0,-.095,.40), .285, 'white', (.95,.84,1.18), seg=30)
    for q in (-1,1):
        g.ball((q*.10,-.165,.82), .150, 'white', (.98,.72,1.15), seg=20); g.eye((q*.105,-.262,.86), .036, white=False); g.ball((q*.18,-.235,.765), .035, 'pink', (1,.4,.7), rot=(0,0,q*.8), seg=10)
        g.ball((q*.34,.0,.46), .10, 'navy', (.42,.9,2.35), rot=(.12,-q*.32,0), seg=18); g.ball((q*.145,-.18,.045), .12, 'orange', (1,1.35,.36), rot=(0,0,-q*.25), seg=16); g.ball((q*.292,-.01,.86), .105, 'rose', (.6,1,1), seg=16, noiseA=.02, noiseF=14)
    g.cyl((0,-.255,.79), .052, .11, 'orange', r2=.008, bev=.01, rot=(PI/2+.1,0,0), seg=14, sc=(1.2,.8,1)); g.tube([(-.285,-.01,.88),(-.22,-.01,1.10),(0,-.01,1.185),(.22,-.01,1.10),(.285,-.01,.88)], .024, 'crimson', smoothN=6, seg=10)
    g.torus((0,-.01,.66), .285, .055, 'mint', sc=(1,.92,.8), seg=26); g.box((-.14,-.29,.53), (.11,.045,.24), 'mint', .016, rot=(-.08,.12,0)); return g
@reg
def banh_gung():
    g = G('banh_gung', 'Bánh gừng khổng lồ', 'cute')
    def cap(a,b,r,n=9):
        A,B = Vector((*a,0)),Vector((*b,0)); d = math.atan2(B.y-A.y,B.x-A.x); return [(B.x+r*math.cos(d-PI/2+PI*i/n), B.y+r*math.sin(d-PI/2+PI*i/n)) for i in range(n+1)]
    # viền một nét: chân trái → chân phải → tay phải → đầu → tay trái
    P = cap((-.05,.30),(-.20,.12),.13)[::1]; P = [(-.02,.24),(-.09,.06),(-.17,0),(-.27,.02),(-.32,.10),(-.30,.19),(-.24,.33),(-.225,.47),(-.30,.50),(-.40,.47),(-.48,.50),(-.505,.58),(-.47,.66),(-.39,.695),(-.26,.70),(-.17,.72)]
    P += [(-.215,.80),(-.225,.91),(-.18,1.02),(-.09,1.09),(0,1.11)]; P = P+[(-x,y) for x,y in P[::-1][1:]]
    g.extr(P, .15, 'ginger', (0,0,0), bev=.05, seg=4)
    g.tube([(-.33,-.085,.06),(-.24,-.09,.10),(-.17,-.09,.035)], .016, 'white', smoothN=5, seg=7); g.tube([(.33,-.085,.06),(.24,-.09,.10),(.17,-.09,.035)], .016, 'white', smoothN=5, seg=7)
    for q in (-1,1): g.tube([(q*.41,-.088,.50),(q*.38,-.09,.56),(q*.42,-.09,.61),(q*.38,-.088,.66)], .016, 'white', smoothN=5, seg=7); g.ball((q*.085,-.085,.945), .030, 'black', (1,.5,1), seg=12); g.ball((q*.14,-.08,.87), .035, 'pink', (1,.35,.8), seg=10)
    g.smile((0,-.088,.85), .085, .014, 'white')
    for z, c in ((.62,'red'),(.50,'green'),(.38,'red')): g.ball((0,-.08,z), .042, c, (1,.65,1), seg=14)
    g.bow((0,-.09,.735), .13, 'red'); return g
@reg
def den_nam():
    g = G('den_nam', 'Đèn ngủ cây nấm', 'cute'); g.lathe((0,0,0), [(0,0),(.36,0),(.38,.03),(.36,.08),(0,.10)], 'wood', seg=30); g.lathe((0,0,.07), [(.13,0),(.115,.12),(.10,.30),(.12,.46),(0,.46)], 'cream', seg=24); g.lathe((0,0,.50), [(0,-.03),(.18,-.035),(.33,-.01),(.40,.045),(.415,.10),(.36,.24),(.25,.35),(.12,.41),(0,.425)], 'glowR', seg=34)
    for a, e, r in ((-1.57,.45,.075),(-.55,.35,.06),(-2.6,.4,.065),(-1.1,.95,.055),(-2.1,1.0,.05),(.6,.6,.07),(1.8,.5,.07),(3.0,.9,.06)): 
        p = Vector((.395*math.cos(e)*math.cos(a), .395*math.cos(e)*math.sin(a), .56+.35*math.sin(e))); g.ball(p, r, 'cream', (1,1,.35), rot=(0,PI/2-e,a), seg=14)
    for q in (-1,1): g.eye((q*.05,-.112,.33), .018, white=False)
    g.smile((0,-.112,.285), .028, .006); g.push((.24,-.12,.08)); g.lathe((0,0,0), [(.04,0),(.035,.10),(0,.11)], 'cream', seg=12); g.lathe((0,0,.09), [(0,-.01),(.09,0),(.08,.05),(0,.085)], 'red', seg=16); g.pop()
    for a in (2.4,.2,-2.6): g.ball((.27*math.cos(a),.27*math.sin(a),.09), .09, 'leaf', (1,1,.5), seg=12, noiseA=.02, noiseF=12)
    return g
@reg
def hop_nhac():
    g = G('hop_nhac', 'Hộp nhạc cây thông', 'cute'); g.box((0,0,.17), (.78,.62,.34), 'crimson', .04); g.box((0,0,.02), (.84,.68,.05), 'gold', .015); g.box((0,0,.345), (.80,.64,.035), 'gold', .012); g.lathe((0,0,.355), [(0,.03),(.26,.03),(.28,0)], 'cream', seg=30)
    for x in (-.24,0,.24): g.extr(star(5,.075,.034), .02, 'gold', (x,-.318,.18), bev=.006)
    for i in range(4): g.lathe((0,0,.40+i*.13), [(0,0),(.225-i*.048,0),(.215-i*.048,.02),(.05,.17),(0,.175)], 'pine', seg=22, noiseA=.012, noiseF=14)
    random.seed(7)
    for i in range(16): t = i/16; a = i*2.4; r = .215*(1-t)+.03; g.ball((r*math.cos(a), r*math.sin(a), .43+t*.44), .023, ['gold','red','cream'][i%3], seg=9)
    g.extr(star(5,.085,.038), .035, 'gold', (0,0,1.0), bev=.01); g.cyl((.39,0,.19), .025, .10, 'brass', rot=(0,PI/2,0), seg=12); g.tube([(.48,0,.19),(.50,0,.10)], .018, 'brass', seg=8); g.cyl((.47,0,.085), .035, .09, 'woodD', rot=(0,PI/2,0), seg=14)
    for q in (-1,1): g.push((q*.29,-.18,.375)); g.lathe((0,0,0), [(0,0),(.05,.01),(.045,.07),(0,.09)], 'white', seg=12); g.ball((0,0,.11), .035, 'white', seg=10); g.ball((0,-.034,.11), .009, 'orange', seg=6); g.cyl((0,0,.135), .028, .04, 'black', seg=10); g.pop()
    return g
@reg
def xuong_rong():
    g = G('xuong_rong', 'Xương rồng đội mũ', 'cute'); g.lathe((0,0,0), [(0,0),(.20,0),(.215,.02),(.26,.27),(.295,.28),(.30,.36),(.27,.365),(.25,.33),(0,.32)], 'terra', seg=30); g.lathe((0,0,.32), [(0,.03),(.25,.0)], 'choco', seg=20, noiseA=.02)
    def rib(loc, r, h, rot=(0,0,0)):
        bm = bmesh.new(); n = 32; prof = [(0,0),(.7,.02),(1,.25),(1,.65),(.82,.86),(.45,.97),(0,1)]; R = []
        for k, z in prof: R.append([bm.verts.new((r*k*(1+.10*math.cos(8*2*PI*i/n))*math.cos(2*PI*i/n), r*k*(1+.10*math.cos(8*2*PI*i/n))*math.sin(2*PI*i/n), z*h)) for i in range(n)] if k else [bm.verts.new((0,0,z*h))])
        for a, b in zip(R, R[1:]):
            for i in range(n): j=(i+1)%n; bm.faces.new([a[0],b[j],b[i]] if len(a)==1 else [a[i],a[j],b[0]] if len(b)==1 else [a[i],a[j],b[j],b[i]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); g.add(bm, 'cactus', loc, rot, sub=1)
        for i in range(8):
            for z in (.3,.48,.66): a = 2*PI*i/8; g.push(loc, rot); g.ball((r*1.1*math.cos(a), r*1.1*math.sin(a), z*h), .012, 'cream', seg=5); g.pop()
    rib((0,0,.32), .19, .62); rib((.17,0,.55), .085, .25, (0,.95,0)); rib((.345,0,.63), .085, .24); rib((-.16,0,.66), .075, .19, (0,-1.0,0)); rib((-.30,0,.72), .075, .20)
    for q in (-1,1): g.eye((q*.07,-.205,.70), .026, white=False); g.ball((q*.12,-.19,.655), .025, 'pink', (1,.4,.7), seg=8)
    g.smile((0,-.212,.645), .035, .008)
    for i in range(5): a = i/5*2*PI; g.ball((-.30+.05*math.cos(a),.05*math.sin(a),.935), .035, 'rose', seg=9)
    g.ball((-.30,0,.95), .025, 'yellow', seg=8); g.hat((0,0,.90), .165, rot=(0,.1,0)); return g
@reg
def lo_sao():
    g = G('lo_sao', 'Lọ sao giấy điều ước', 'cute'); random.seed(11); C = ['yellow','pink','mint','lilac','red','blue','orange']; n = 0
    for lay in range(6):
        for i in range(9 if lay < 5 else 5):
            a = i/9*2*PI+lay*.35; r = (.20 if i % 3 else .09); g.extr(star(5,.082,.05), .05, C[n%7], (r*math.cos(a), r*math.sin(a), .10+lay*.105), rot=(random.uniform(0,3),random.uniform(0,3),random.uniform(0,3)), bev=.02); n += 1
    g.lathe((0,0,0), [(0,.0),(.28,0),(.32,.03),(.33,.10),(.33,.62),(.30,.72),(.24,.78),(.24,.83)], 'glass', seg=34); g.cyl((0,0,.80), .215, .16, 'tan', bev=.03, seg=26); g.torus((0,0,.775), .247, .022, 'crimson', seg=28, seg2=8); g.bow((0,-.27,.77), .15, 'crimson'); g.box((.10,-.31,.58), (.20,.02,.13), 'cream', .008, rot=(.05,.12,.2)); g.extr(heart(.055), .014, 'red', (.10,-.328,.58), bev=.004, rot=(PI/2+.05,.12,.2)); return g
@reg
def nguoi_tuyet():
    g = G('nguoi_tuyet', 'Người tuyết tan chảy', 'funny'); F = dict(noiseA=.02, noiseF=6); g.lathe((0,0,0), [(0,.05),(.30,.055),(.45,.03),(.50,0)], 'snow', seg=30, noiseA=.03, noiseF=5); g.ball((0,.02,.26), .31, 'snow', (1.05,1,.82), seg=28, **F); g.push((.05,-.02,.62),(.12,.22,0)); g.ball((0,0,0), .235, 'snow', (1,.98,.94), seg=26, **F)
    for q in (-1,1): g.ball((q*.085,-.205,.05), .026, 'coal', seg=10)
    g.cyl((.0,-.20,-.0), .036, .24, 'orange', r2=.006, bev=.006, rot=(PI/2+.25,0,0), seg=12); g.smile((0,-.215,-.075), .07, .010, 'coal', up=-1); g.cyl((0,0,.17), .23, .025, 'black', bev=.01, seg=28); g.cyl((0,0,.18), .155, .22, 'black', r2=.165, bev=.02, seg=26); g.torus((0,0,.215), .158, .022, 'red', seg=24, seg2=7); g.pop()
    for z in (.20,.33): g.ball((0,-.31+abs(z-.26)*.3,z), .026, 'coal', seg=9)
    for q in (-1,1): g.tube([(q*.27,0,.34),(q*.42,-.05,.42 if q>0 else .22),(q*.52,-.06,.54 if q>0 else .12)], [.02,.016,.012], 'woodD', seg=7); g.tube([(q*.44,-.05,.44 if q>0 else .20),(q*.53,-.12,.46 if q>0 else .20)], .010, 'woodD', seg=6)
    g.torus((.02,0,.45), .22, .055, 'red', sc=(1.05,1,.8), seg=24); return g

# ============================================================ HÀI HƯỚC
@reg
def ga_cao_su():
    g = G('ga_cao_su', 'Gà cao su la hét', 'funny'); Y = 'duck'; g.ball((0,.02,.55), .22, Y, (1,.85,1.35), seg=26); g.tube([(0,0,.72),(0,-.02,.95),(0,-.01,1.12),(0,-.03,1.22)], [.15,.095,.09,.12], Y, smoothN=6, seg=16); g.ball((0,-.03,1.27), .135, Y, (1,1.05,1), seg=22)
    for q in (-1,1): g.eye((q*.075,-.125,1.33), .052, look=(q*.25,-.2)); g.ball((q*.225,0,.56), .11, Y, (.4,.9,1.9), rot=(0,-q*.35,0), seg=16); g.tube([(q*.09,0,.34),(q*.12,-.01,.18),(q*.11,-.02,.05)], .038, 'orange', smoothN=5, seg=10); [g.tube([(q*.11,-.02,.04),(q*.11+dx,-.17,.025)], [.032,.022], 'orange', seg=8) for dx in (-.07,0,.07)]
    g.cyl((0,-.13,1.265), .07, .17, 'orange', r2=.02, bev=.015, rot=(PI/2-.28,0,0), seg=14, sc=(1.1,.55,1)); g.cyl((0,-.12,1.205), .065, .14, 'orange', r2=.02, bev=.015, rot=(PI/2+.42,0,0), seg=14, sc=(1.1,.5,1)); g.ball((0,-.175,1.235), .035, 'crimson', (1,1.4,.6), seg=10)
    for i, (y, z, r) in enumerate(((-.09,1.41,.045),(-.02,1.44,.055),(.06,1.41,.05))): g.ball((0,y,z), r, 'red', (.55,1,1.4), seg=12)
    for q in (-1,1): g.ball((q*.028,-.14,1.14), .035, 'red', (.7,.7,1.5), seg=10)
    return g
@reg
def mi_goi():
    g = G('mi_goi', 'Ly mì cứu đói', 'funny'); g.lathe((0,0,0), [(0,.02),(.25,0),(.265,.02),(.335,.66),(.365,.67),(.37,.70),(.345,.705),(.325,.66),(0,.60)], 'white', seg=36); g.lathe((0,0,0), [(.283,.10),(.327,.52),(.330,.52),(.286,.10)], 'red', seg=36); g.torus((0,0,.54), .328, .012, 'gold', seg=36, seg2=6); g.text('MÌ', (0,-.327,.33), .25, 'yellow', rot=(PI/2-.10,0,0), d=.012); g.text('CỨU ĐÓI', (0,-.297,.16), .075, 'white', rot=(PI/2-.10,0,0), d=.008)
    random.seed(5)
    for i in range(20): a = random.uniform(0,6.28); r = random.uniform(.04,.20); g.torus((.10*math.cos(a),.10*math.sin(a),.655+random.uniform(0,.05)), r*.75+.05, .020, 'yellow', rot=(random.uniform(-.4,.4),random.uniform(-.4,.4),0), seg=16, seg2=6)
    g.ball((-.12,-.10,.72), .11, 'white', (1,1,.5), seg=18); g.ball((-.12,-.10,.765), .05, 'orange', (1,1,.6), seg=14); g.ball((.14,-.13,.72), .07, 'rose', (1.2,.7,.5), rot=(0,0,.5), seg=12); [g.cyl((.05+i*.06,.10-i*.03,.71), .03, .018, 'leaf', seg=10, rot=(.3,.2*i,0)) for i in range(3)]
    for q in (0,1): g.tube([(.10+q*.05,.02,.62),(.30+q*.07,.28,1.22)], [.014,.020], 'woodD', seg=8)
    return g
@reg
def giay_vang():
    g = G('giay_vang', 'Cuộn giấy hoàng gia', 'funny'); g.lathe((0,0,0), [(.10,.0),(.33,0),(.35,.02),(.35,.60),(.33,.62),(.10,.62),(.10,0)], 'white', seg=40); g.lathe((0,0,0), [(.098,.005),(.082,.0),(.082,.62),(.098,.615)], 'tan', seg=26); 
    cur = [(-.10,-.352),(-.24,-.352),(-.34,-.345),(-.42,-.33),(-.47,-.36),(-.50,-.42),(-.56,-.46),(-.66,-.46),(-.74,-.44)]; g.extr([(x, y-.013) for x, y in cur]+[(x, y+.013) for x, y in cur[::-1]], .56, 'white', (0,0,.30), rot=(0,0,0), bev=.004)
    for z in (.16,.31,.46): g.extr(star(5,.05,.024), .014, 'gold', (0,-.352,z), bev=.004)
    for a in (-.6,.6,1.6,2.6,3.7): [g.extr(star(5,.045,.02), .014, 'gold', (.352*math.sin(a),-.352*math.cos(a),z), rot=(PI/2,0,a), bev=.004) for z in (.22,.42)]
    g.push((0,0,.63)); g.lathe((0,0,0), [(.235,0),(.255,.0),(.26,.10),(.24,.10),(.235,0)], 'gold', seg=30)
    for i in range(7): a = i/7*2*PI; g.push((0,0,0),(0,0,a)); g.extr([(-.10,0),(.10,0),(.055,.10),(0,.22),(-.055,.10)], .025, 'gold', (0,-.248,.07), rot=(PI/2+.10,0,0), bev=.008); g.ball((0,-.275,.29), .028, 'red' if i%2 else 'ice', seg=10); g.pop()
    g.pop(); return g
@reg
def vit_vang():
    g = G('vit_vang', 'Vịt vàng chất chơi', 'funny'); g.ball((0,.06,.26), .34, 'duck', (.95,1.22,.76), seg=32); g.cyl((0,.40,.32), .16, .26, 'duck', r2=.03, bev=.03, rot=(-1.0,0,0), seg=18, sc=(1.1,.7,1)); g.ball((0,-.16,.66), .245, 'duck', seg=30); g.ball((0,-.06,.44), .2, 'duck', seg=20); g.ball((.02,-.17,.90), .05, 'duck', (.7,1,1.5), rot=(-.5,0,0), seg=12)
    for q in (-1,1): g.ball((q*.31,.10,.30), .17, 'duck', (.35,1.2,.75), rot=(-.35,0,q*.15), seg=18); g.box((q*.115,-.385,.70), (.20,.05,.115), 'black', .03, rot=(0,-q*.04,q*.22)); g.box((q*.085,-.418,.725), (.05,.012,.022), 'ice', .005, rot=(0,.5,q*.2)); g.tube([(q*.215,-.355,.72),(q*.245,-.16,.71)], .015, 'black', seg=6)
    g.ball((0,-.40,.585), .10, 'orange', (1.15,1,.32), seg=18); g.ball((0,-.385,.555), .085, 'orange', (1,.9,.3), seg=16); g.torus((0,-.09,.45), .205, .022, 'gold', rot=(.45,0,0), seg=26, seg2=8); g.extr(star(5,.065,.03), .025, 'gold', (0,-.315,.33), rot=(PI/2-.2,0,0), bev=.008); return g
@reg
def cuc_than():
    g = G('cuc_than', 'Cục than cho bé hư', 'funny'); random.seed(9); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.42)
    for v in bm.verts: v.co *= .86+.28*noise.noise(v.co*2.3+Vector((5,1,2)))+.10*noise.noise(v.co*6)
    g.add(bm, 'coal', (0,0,.40), sc=(1.1,.95,.92), smooth=False); 
    for x, y, z, r in ((.42,-.12,.12,.13),(-.40,-.18,.10,.11),(.30,.30,.10,.12)): bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r); [setattr(v,'co',v.co*(.85+.3*random.random())) for v in bm.verts]; g.add(bm, 'coal', (x,y,z), smooth=False)
    g.eye((-.13,-.365,.52), .10, look=(.2,-.25)); g.eye((.13,-.36,.54), .125, look=(-.25,.1)); g.tube([(-.13,-.40,.30),(-.04,-.425,.26),(.06,-.425,.27),(.15,-.40,.33)], .017, 'cream', smoothN=4, seg=7); g.box((.03,-.43,.258), (.05,.02,.05), 'white', .008); g.hat((.02,.02,.76), .20, rot=(.05,.12,0)); return g
@reg
def dep_to_ong():
    g = G('dep_to_ong', 'Dép tổ ong huyền thoại', 'funny')
    for q in (-1,1):
        g.push((q*.235,(q>0)*.04,0),(0,0,-q*.07)); out = []
        for i in range(30): a = i/30*2*PI; y = .5*math.sin(a); w = .185-.03*math.sin(a*1)+.012*math.cos(3*a); w = .19 if y > .1 else .165; out.append(((.165+.03*(1/(1+math.exp(-y*9))))*math.cos(a), -y))
        g.extr(out, .11, 'cream', (0,0,.055), rot=(0,0,0), bev=.022, smooth=False)
        for r in range(9):
            for c in range(5):
                y = -.36+r*.09; x = -.13+c*.065+(r%2)*.032
                if abs(x) < .135: g.cyl((x,y+.0,.106), .021, .008, 'tan', bev=.002, seg=6, smooth=False)
        g.tube([(-.20,-.24,.06),(-.175,-.23,.20),(0,-.22,.27),(.175,-.23,.20),(.20,-.24,.06)], .055, 'cream', smoothN=6, seg=12, sc=(1,1,1)); g.tube([(-.20,-.13,.06),(-.17,-.12,.21),(0,-.11,.285),(.17,-.12,.21),(.20,-.13,.06)], .055, 'cream', smoothN=6, seg=12)
        for i in range(7):
            t = (i-3)/3; ang = t*1.0
            for y in (-.235,-.175,-.115): g.ball((.185*math.sin(ang),y,.075+.255*math.cos(ang)*1.0), .017, 'tan', seg=7)
        g.pop()
    g.bow((0,-.20,.31), .10, 'red'); return g
@reg
def banh_mi():
    g = G('banh_mi', 'Bánh mì có tâm hồn', 'funny'); g.push((0,0,.24)); g.ball((0,.04,.06), .24, 'bread', (2.1,1,.9), seg=34, noiseA=.012); g.ball((0,-.03,-.09), .22, 'bread', (2.15,1.05,.55), seg=30)
    random.seed(3)
    for i in range(9): x = -.36+i*.09; g.ball((x,-.20,-.0+.015*math.sin(i*2)), .06, 'leaf', (1.2,.8,.45), rot=(random.uniform(-.5,.5),0,0), seg=10, noiseA=.02, noiseF=15)
    for i in range(4): g.cyl((-.27+i*.18,-.20,-.055), .07, .025, 'red', seg=16, rot=(.35,0,0)); g.box((-.18+i*.15,-.21,-.035), (.13,.10,.022), 'peach', .008, rot=(.3,0,.1*i))
    for i in range(5): g.tube([(-.30+i*.14,-.24,.02),(-.22+i*.14,-.275,-.02)], .014, 'orange', seg=6)
    for i in range(3): g.tube([(-.24+i*.20,-.06,.265),(-.19+i*.20,.06,.283),(-.12+i*.20,.16,.245)], [.006,.022,.006], 'breadL', smoothN=4, seg=8)
    for q in (-1,1): g.eye((q*.10,-.205,.135), .045, look=(0,.1)); g.ball((q*.19,-.195,.08), .035, 'rose', (1,.4,.65), seg=10)
    g.smile((0,-.225,.085), .05, .011); g.push((-.36,0,.16),(0,-.55,0)); g.hat((0,0,0), .13); g.pop(); g.pop(); return g
@reg
def cuc_gach():
    g = G('cuc_gach', 'Cục gạch tình yêu', 'funny'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v,'co',Vector((v.co.x*.92,v.co.y*.46,v.co.z*.34))) for v in bm.verts]; bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.025, segments=2, profile=.5, affect='EDGES'); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .2], cuts=5, use_grid_fill=True)
    g.add(bm, 'brick', (0,0,.17), smooth=False, noiseA=.018, noiseF=9)
    for i in range(3):
        for j in range(2): g.cyl((-.26+i*.26,-.10+j*.2,.337), .055, .012, 'crimson', bev=.004, seg=18)
    g.box((0,0,.17), (.115,.50,.375), 'gold', .012); g.bow((0,-.0,.42), .24, 'gold'); g.box((.29,-.245,.20), (.30,.02,.17), 'cream', .008, rot=(.05,.06,0)); g.text('YÊU', (.29,-.262,.20), .11, 'crimson', rot=(PI/2+.05,.06,0), d=.005); return g
@reg
def khoai_tay():
    g = G('khoai_tay', 'Củ khoai quý tộc', 'funny'); g.ball((0,0,.42), .36, 'potato', (.92,.82,1.16), seg=30, noiseA=.05, noiseF=3); random.seed(8)
    for i in range(9): a = random.uniform(.6,5.6)-PI/2; z = random.uniform(.2,.65); g.ball((.315*math.cos(a),.28*math.sin(a),z), .018, 'woodD', (1,1,.6), seg=7)
    for q in (-1,1): g.tube([(q*.31,0,.40),(q*.44,-.05,.30),(q*.36,-.16,.25)], .024, 'woodD', smoothN=5, seg=8); g.tube([(q*.12,-.02,.06),(q*.13,-.05,.02),(q*.15,-.13,.015)], .028, 'woodD', seg=8); g.ball((q*.07,-.322,.445), .055, 'black', (1.5,.45,.62), rot=(0,-q*.28,0), seg=12); g.tube([(q*.10,-.32,.44),(q*.18,-.31,.47),(q*.20,-.30,.52)], [.03,.02,.006], 'black', smoothN=4, seg=8)
    g.eye((-.105,-.275,.58), .055); g.eye((.105,-.275,.58), .055); g.torus((.105,-.325,.58), .075, .010, 'gold', rot=(PI/2,0,0), seg=20, seg2=6); g.tube([(.18,-.325,.56),(.22,-.29,.40),(.20,-.28,.30)], .006, 'gold', smoothN=4, seg=5); g.push((0,0,.83)); g.cyl((0,0,0), .27, .03, 'black', bev=.01, seg=28); g.cyl((0,0,.02), .18, .30, 'black', r2=.195, bev=.02, seg=26); g.torus((0,0,.055), .183, .024, 'crimson', seg=26, seg2=7); g.pop(); return g
@reg
def ca_no():
    g = G('ca_no', 'Con cá đeo nơ', 'funny'); g.push((0,0,.40),(0,.12,0)); g.ball((0,0,0), .27, 'blue', (1.45,.62,1), seg=30); g.ball((-.05,-.02,-.07), .24, 'ice', (1.35,.62,.78), seg=24); g.extr([(0,0),(.20,.20),(.26,.18),(.20,0),(.26,-.18),(.20,-.20)], .07, 'navy', (.36,0,0), bev=.025); g.extr([(-.12,0),(-.02,.14),(.12,.12),(.16,0)], .05, 'navy', (.02,0,.24), bev=.02)
    for q in (-1,1): g.eye((-.25,q*-.14,.07), .072, rot=(0,0,(-.35 if q>0 else PI+.35)), look=(-.2,0)); g.ball((.05,-q*.175,-.03), .09, 'navy', (1.3,.25,.7), rot=(0,.5,0), seg=12)
    g.torus((-.375,0,-.04), .045, .024, 'rose', rot=(0,PI/2,0), seg=16, seg2=8); [g.torus((-.02+i*.10,-.150+abs(i-1)*.01,.03-(i%2)*.05), .045, .008, 'navy', rot=(PI/2,0,0), arc=.5, seg=14, seg2=5) for i in range(3)]; g.pop()
    g.bow((-.17,-.19,.20), .20, 'red'); g.lathe((0,0,0), [(0,0),(.26,0),(.27,.03),(.22,.07),(0,.075)], 'wood', seg=28); g.tube([(0,0,.05),(0,0,.20)], .025, 'brass', seg=10); return g

# ============================================================ ĐÁNG SỢ (kiểu hoạt hình)
@reg
def gau_ma(): 
    g = G('gau_ma', 'Gấu bông dậy lúc nửa đêm', 'scary'); bear(g, 'rot', 'rotD', 'crimson', 'black', True); g.ball((-.145,-.325,1.03), .062, 'black', (1,.5,1), seg=14)
    for r in (.7,-.7): g.box((-.145,-.36,1.03), (.10,.012,.018), 'cream', .004, rot=(0,r,0))
    g.eye((.15,-.31,1.04), .075, 'glowR'); g.tube([(-.02,-.35,1.12),(-.10,-.33,1.22),(-.12,-.25,1.29)], .010, 'black', seg=6); [g.box((-.03-i*.032,-.345+i*.018,1.135+i*.045), (.07,.014,.014), 'black', .003, rot=(0,.6,0)) for i in range(4)]; [g.box((-.06+i*.03,-.425,.845), (.018,.02,.035), 'white', .004) for i in range(5)]; g.ball((.30,-.10,.80), .05, 'white', (1.3,.8,.8), seg=9, noiseA=.02, noiseF=16); return g
@reg
def nhen():
    g = G('nhen', 'Nhện lông xù', 'scary'); g.ball((0,.20,.34), .29, 'purple', (1,1.08,.92), seg=28, noiseA=.045, noiseF=16); g.ball((0,-.13,.30), .21, 'purple', (1.05,.95,.9), seg=26, noiseA=.03, noiseF=16)
    for q in (-1,1):
        for i in range(4): a = -.75+i*.5; dx, dy = math.cos(a)*q, math.sin(a); g.tube([(dx*.15,dy*.12-.05,.30),(dx*.36,dy*.32-.05,.50),(dx*.50,dy*.46-.05,.28),(dx*.56,dy*.54-.05,.02)], [.045,.04,.034,.022], 'ink', smoothN=5, seg=9)
        g.eye((q*.085,-.30,.36), .080, look=(-q*.12,-.1)); g.eye((q*.185,-.245,.43), .042); g.cyl((q*.05,-.315,.215), .026, .10, 'white', r2=.004, bev=.004, rot=(PI,0,0), seg=9)
    g.extr(heart(.16), .03, 'rose', (0,.40,.58), rot=(.95,0,PI), bev=.01); g.hat((0,-.12,.45), .12, rot=(-.15,.1,0)); return g
@reg
def con_ma():
    g = G('con_ma', 'Con ma Giáng sinh', 'scary'); bm = bmesh.new(); n = 40; R = []; prof = [(.40,.0),(.37,.12),(.33,.34),(.315,.55),(.29,.74),(.22,.90),(.11,.985)]
    for k, (r, z) in enumerate(prof): w = max(0, 1-k/2.5); R.append([bm.verts.new((r*(1+.10*w*math.sin(7*2*PI*i/n))*math.cos(2*PI*i/n), r*.9*(1+.10*w*math.sin(7*2*PI*i/n))*math.sin(2*PI*i/n), z+.055*w*math.cos(7*2*PI*i/n)+.05*w)) for i in range(n)])
    R.append([bm.verts.new((0,0,1.01))])
    for a, b in zip(R, R[1:]):
        for i in range(n): j=(i+1)%n; bm.faces.new([a[i],a[j],b[0]] if len(b)==1 else [a[i],a[j],b[j],b[i]])
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=-.02); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); g.add(bm, 'white', sub=1)
    for q in (-1,1): g.ball((q*.11,-.255,.70), .062, 'black', (.85,.45,1.35), rot=(.15,0,q*.2), seg=16); g.ball((q*.115-.015,-.29,.735), .016, 'shine', seg=7); g.ball((q*.185,-.245,.60), .042, 'pink', (1,.4,.65), rot=(0,0,q*.6), seg=10); g.ball((q*.34,-.10,.50), .09, 'white', (1.35,.85,.75), rot=(.3,-q*.7,0), seg=16)
    g.ball((0,-.285,.575), .055, 'black', (1,.4,1.3), seg=14); g.ball((0,-.30,.55), .034, 'rose', (1,.4,.8), seg=10); g.hat((0,.0,.93), .19, rot=(.05,.15,0)); return g
@reg
def hop_he():
    g = G('hop_he', 'Hộp hề bật nắp', 'scary'); g.box((0,0,.24), (.56,.56,.46), 'purple', .03); [g.box((sx*.265,sy*.265,.24), (.06,.06,.50), 'gold', .012) for sx in (-1,1) for sy in (-1,1)]; g.extr(star(5,.15,.068), .03, 'yellow', (0,-.285,.24), bev=.01); g.text('?', (0,-.306,.235), .16, 'crimson', d=.005)
    g.box((0,.30,.70), (.58,.045,.52), 'purple', .018, rot=(-.28,0,0)); P = [(.13*math.cos(a), .13*math.sin(a), .44+a*.0145) for a in [i*.45 for i in range(48)]]; g.tube(P, .018, 'steel', seg=6)
    g.push((0,-.02,.98)); g.ball((0,0,0), .205, 'cream', seg=28); g.ball((0,-.205,.0), .055, 'red', seg=14)
    for q in (-1,1): g.eye((q*.085,-.165,.07), .058, 'glowG', look=(q*-.1,0)); g.tube([(q*.04,-.195,.145),(q*.13,-.17,.185)], .012, 'crimson', seg=6); [g.ball((q*.21+q*dx,.02,.03+dz), .085, 'orange', seg=12, noiseA=.02, noiseF=12) for dx, dz in ((0,0),(.04,.10),(.05,-.08))]; g.tube([(q*.085,-.198,-.0),(q*.085,-.19,-.06)], [.018,.004], 'blue', seg=6)
    g.tube([(-.13,-.155,-.05),(-.07,-.185,-.10),(0,-.195,-.115),(.07,-.185,-.10),(.13,-.155,-.05)], .024, 'red', smoothN=5, seg=8); [g.cyl((-.075+i*.0375,-.198+abs(i-2)*.006,-.085-(2-abs(i-2))*.008), .015, .035, 'white', r2=.002, bev=.002, rot=(PI,0,0), seg=6) for i in range(5)]
    g.lathe((0,0,-.19), [(.10,.03),(.24,0),(.26,-.02),(.10,-.02)], 'yellow', seg=28, noiseA=.02, noiseF=10); g.cyl((0,0,.17), .14, .30, 'crimson', r2=.01, bev=.01, seg=20, rot=(0,.15,0)); g.ball((.045,0,.48), .045, 'yellow', seg=10); g.pop(); return g
@reg
def ban_tay():
    g = G('ban_tay', 'Bàn tay xin lộc', 'scary'); g.lathe((0,0,0), [(0,.13),(.20,.13),(.33,.07),(.40,0)], 'choco', seg=26, noiseA=.05, noiseF=7); g.tube([(0,0,.05),(.01,0,.30),(0,0,.52)], [.12,.105,.125], 'rot', smoothN=5, seg=16); g.ball((0,0,.62), .165, 'rot', (1,.55,1.05), seg=22)
    for i, (x, L, r) in enumerate(((-.115,.27,-.22),(-.04,.33,-.06),(.04,.31,.08),(.112,.24,.24))): g.tube([(x,0,.72),(x+r*.25,-.02,.72+L*.55),(x+r*.55,-.09,.72+L)], [.044,.040,.032], 'rot', smoothN=5, seg=11); g.ball((x+r*.56,-.112,.72+L+.005), .026, 'bone', (.9,.5,1.2), seg=8); g.ball((x+r*.25,-.045,.72+L*.55), .030, 'rotD', (1,.5,.6), seg=8)
    g.tube([(.13,-.02,.55),(.24,-.05,.66),(.27,-.08,.77)], [.052,.044,.034], 'rot', smoothN=5, seg=11); g.tube([(-.10,-.075,.60),(-.02,-.095,.63),(.07,-.09,.58)], .009, 'rotD', seg=5); g.box((.06,-.09,.55), (.15,.012,.02), 'cream', .004, rot=(0,.5,0)); g.lathe((0,0,.36), [(.15,.0),(.165,.02),(.16,.14),(.145,.15)], 'red', seg=24); g.torus((0,0,.51), .15, .045, 'white', seg=22, noiseA=.015, noiseF=10)
    g.box((-.0,-.13,.86), (.24,.05,.12), 'red', .012, rot=(.15,.1,0)); g.extr(star(5,.035,.015), .012, 'gold', (0,-.162,.86), rot=(PI/2+.15,.1,0), bev=.003); g.push((.28,-.22,.04)); g.box((0,0,.07), (.11,.05,.16), 'grey', .02); g.text('RIP', (0,-.028,.085), .05, 'ink', d=.003); g.pop(); return g
@reg
def dau_lau():
    g = G('dau_lau', 'Đầu lâu nến lung linh', 'scary'); g.ball((0,.03,.48), .33, 'bone', (.95,1.05,.95), seg=30); g.box((0,-.10,.22), (.34,.32,.22), 'bone', .07, taper=1.15); g.ball((0,-.10,.33), .24, 'bone', (1.05,1,.6), seg=20)
    for q in (-1,1): g.ball((q*.125,-.285,.46), .092, 'ink', (1,.55,1.08), seg=16); g.ball((q*.125,-.318,.455), .028, 'glowR', seg=9); g.ball((q*.225,-.20,.32), .06, 'bone', (1,1,.7), seg=12)
    g.extr([(-.04,-.03),(.04,-.03),(0,.06)], .05, 'ink', (0,-.33,.34), bev=.01); [g.box((-.125+i*.05,-.262,.185), (.042,.04,.095), 'white', .012) for i in range(6)]; g.box((0,-.262,.186), (.30,.02,.008), 'ink', 0)
    g.lathe((0,.02,.76), [(0,.05),(.10,.045),(.15,.0),(.17,-.05)], 'cream', seg=20, noiseA=.03, noiseF=8); g.cyl((0,.02,.77), .075, .20, 'cream', bev=.02, seg=18); [g.tube([(.074*math.cos(a),.02+.074*math.sin(a),.94),(.085*math.cos(a),.02+.085*math.sin(a),.94-l)], [.014,.02], 'cream', seg=7) for a, l in ((-1.2,.13),(-2.2,.18),(.3,.10),(2.0,.16))]; g.tube([(0,.02,.96),(0,.02,1.0)], .008, 'ink', seg=5); g.lathe((0,.02,.99), [(0,0),(.035,.035),(.03,.08),(0,.16)], 'glow', seg=14)
    for a in (-.9,-1.57,-2.2,.3,2.8): g.push((.30*math.cos(a),.30*math.sin(a)-.0,.07),(0,0,a)); g.ball((0,0,0), .07, 'pine', (1.3,.8,.4), seg=9); g.ball((.02,0,.04), .025, 'red', seg=8); g.pop()
    return g
@reg
def hop_quai():
    g = G('hop_quai', 'Hộp quà biết cắn', 'scary'); g.box((0,0,.25), (.72,.62,.48), 'red', .035); g.box((0,-.012,.25), (.13,.635,.492), 'gold', .012); g.push((0,.31,.52),(-.52,0,0)); g.box((0,-.33,.085), (.78,.68,.15), 'red', .035); g.box((0,-.335,.085), (.14,.70,.162), 'gold', .012); g.bow((0,-.33,.26), .20, 'gold')
    for i in range(7): g.cyl((-.30+i*.10,-.635,.015), .045, .14, 'white', r2=.004, bev=.004, rot=(PI,0,0), seg=10)
    for q in (-1,1): g.eye((q*.18,-.66,.20), .115, 'glowG', look=(-q*.1,-.05), rot=(.45,0,0))
    g.pop()
    for i in range(6): g.cyl((-.25+i*.10,-.285,.47), .042, .13, 'white', r2=.004, bev=.004, seg=10)
    g.box((0,0,.482), (.62,.52,.02), 'crimson', .008); g.tube([(0,.05,.50),(.03,-.16,.545),(.06,-.34,.52),(.10,-.47,.36),(.15,-.52,.20)], [.13,.13,.12,.105,.06], 'rose', smoothN=6, seg=14, sc=(1,1,.8)); [g.ball((q*.24,-.24,.03), .10, 'crimson', (1,1.3,.5), seg=12) for q in (-1,1)]; return g
@reg
def krampus():
    g = G('krampus', 'Krampus tập sự', 'scary'); F = dict(noiseA=.03, noiseF=12); g.ball((0,.02,.34), .29, 'ink', (1,.85,1.05), seg=26, **F); g.ball((0,-.05,.80), .27, 'choco', (1.04,.92,.95), seg=28, **F); g.ball((0,-.24,.72), .13, 'fur', (1.2,.75,.8), seg=18); g.ball((0,-.335,.765), .04, 'black', (1.3,.8,.8), seg=10); g.smile((0,-.335,.69), .08, .010)
    for q in (-1,1): g.tube([(q*.14,-.02,.98),(q*.26,-.04,1.12),(q*.27,-.02,1.28),(q*.18,.02,1.36)], [.06,.05,.036,.010], 'bone', smoothN=6, seg=12); g.eye((q*.10,-.27,.87), .058, 'glowR', look=(-q*.15,0)); g.tube([(q*.04,-.315,.92),(q*.16,-.265,.965)], .018, 'black', seg=6); g.cyl((q*.045,-.345,.69), .016, .05, 'white', r2=.002, bev=.002, rot=(PI,0,0), seg=7); g.ball((q*.29,-.02,.85), .07, 'choco', (1.4,.5,.7), rot=(0,q*.4,0), seg=12); g.tube([(q*.24,-.05,.46),(q*.36,-.16,.40),(q*.34,-.26,.44)], [.07,.06,.05], 'ink', smoothN=5, seg=11); g.ball((q*.13,-.14,.07), .10, 'black', (1,1.4,.7), seg=12)
    g.ball((0,-.255,.62), .07, 'red', (.8,.35,1.5), seg=12); g.tube([(-.30,-.02,.62),(0,-.27,.42),(.30,-.02,.28)], .022, 'steel', smoothN=5, seg=8); g.tube([(-.34,-.26,.30),(-.36,-.30,.72)], .012, 'woodD', seg=6); [g.tube([(-.36,-.30,.66),(-.36+dx,-.31+dy,.92)], [.009,.004], 'woodD', seg=5) for dx, dy in ((-.08,0),(-.03,.05),(.03,-.03),(.08,.03),(0,0))]; g.torus((0,.0,.57), .235, .04, 'red', sc=(1,.9,.8), seg=24); g.ball((0,-.24,.55), .045, 'gold', seg=12); return g

# ============================================================ ẤM ÁP
@reg
def may_anh():
    g = G('may_anh', 'Máy ảnh lấy liền', 'warm'); g.box((0,0,.33), (.82,.36,.56), 'cream', .07, seg=4); g.box((0,-.03,.10), (.84,.40,.18), 'mint', .05); g.box((0,-.225,.095), (.56,.03,.028), 'ink', .008); g.cyl((0,-.16,.39), .19, .10, 'greyD', rot=(PI/2,0,0), bev=.02, seg=32); g.cyl((0,-.25,.39), .15, .06, 'black', rot=(PI/2,0,0), bev=.015, seg=30); g.ball((0,-.285,.39), .105, 'navy', (1,.35,1), seg=20); g.ball((-.035,-.32,.43), .022, 'shine', seg=8); g.torus((0,-.265,.39), .175, .012, 'gold', rot=(PI/2,0,0), seg=30, seg2=6)
    g.box((-.27,-.175,.52), (.17,.04,.11), 'ice', .02); g.cyl((.28,-.17,.53), .045, .04, 'black', rot=(PI/2,0,0), seg=16); g.cyl((-.29,-.0,.60), .06, .05, 'red', bev=.015, seg=18); [g.box((.17+i*.035,-.183,.44), (.022,.012,.14), c, .003) for i, c in enumerate(('red','orange','yellow','leaf','blue'))]
    g.box((.0,-.42,.095), (.46,.40,.014), 'white', .004, rot=(.10,0,.04)); g.box((.0,-.40,.112), (.38,.27,.006), 'navy', .002, rot=(.10,0,.04)); g.extr(heart(.09), .012, 'rose', (0,-.40,.122), rot=(.10,0,.04), bev=.003); g.tube([(-.42,0,.50),(-.55,-.05,.40),(-.58,-.15,.12),(-.45,-.30,.02),(-.30,-.38,.02)], .016, 'choco', smoothN=6, seg=8); return g
@reg
def tai_nghe():
    g = G('tai_nghe', 'Tai nghe tuần lộc', 'warm'); g.tube([(-.34,0,.34),(-.35,0,.62),(-.22,0,.86),(0,0,.95),(.22,0,.86),(.35,0,.62),(.34,0,.34)], .038, 'choco', smoothN=7, seg=12); g.tube([(-.20,0,.82),(0,0,.89),(.20,0,.82)], .062, 'fur', smoothN=6, seg=12, sc=(1,1,1))
    for q in (-1,1): g.cyl((q*.30,0,.30), .19, .10, 'red', rot=(0,q*PI/2,0), bev=.03, seg=30); g.torus((q*.285,0,.30), .135, .062, 'fur', rot=(0,PI/2,0), seg=26, seg2=12); g.extr(star(5,.085,.04), .02, 'gold', (q*.41,0,.30), rot=(PI/2,0,q*PI/2), bev=.006); g.tube([(q*.15,0,.90),(q*.24,0,1.06),(q*.36,0,1.16)], [.034,.028,.014], 'wood', smoothN=5, seg=10); g.tube([(q*.23,0,1.04),(q*.20,0,1.18)], [.026,.012], 'wood', seg=9); g.tube([(q*.30,0,1.11),(q*.43,0,1.08)], [.02,.010], 'wood', seg=8); g.ball((q*.06,-.055,.92), .02, 'black', seg=8)
    g.ball((0,-.075,.875), .048, 'red', seg=14); g.tube([(-.34,0,.12),(-.30,-.10,.03),(-.10,-.18,.015),(.12,-.10,.015),(.30,-.20,.015)], .012, 'ink', smoothN=6, seg=6); return g
@reg
def nen_thom():
    g = G('nen_thom', 'Nến thơm mùi thông', 'warm'); g.lathe((0,0,0), [(0,0),(.30,0),(.33,.03),(.335,.08),(.335,.46),(.31,.50),(.29,.49),(.295,.42),(0,.42)], 'pine', seg=36); g.lathe((0,0,.42), [(0,.012),(.15,.01),(.294,.02)], 'cream', seg=28); [g.lathe((x,y,.44), [(0,0),(.024,.03),(.022,.06),(0,.12)], 'glow', seg=12) or g.tube([(x,y,.42),(x,y,.46)], .006, 'ink', seg=5) for x, y in ((-.11,-.05),(.11,-.05),(0,.12))]
    g.box((0,-.33,.25), (.34,.03,.22), 'cream', .012); g.text('ẤM', (0,-.35,.275), .11, 'crimson', d=.004); g.text('hơn cả lò sưởi', (0,-.35,.185), .036, 'choco', d=.002); g.torus((0,0,.10), .345, .016, 'gold', seg=36, seg2=6); g.cyl((.42,-.10,0), .115, .045, 'wood', bev=.012, seg=20); g.cyl((.42,-.10,.045), .10, .012, 'woodD', bev=.003, seg=20); [g.tube([(-.36-.02*i,-.12+.05*i,.03),(-.47+.03*i,-.30+.06*i,.03)], .022, 'choco', seg=8) for i in range(3)]; g.push((-.33,-.27,.06)); g.ball((0,0,0), .055, 'wood', (1,1,1.3), seg=10, noiseA=.02, noiseF=18); g.pop(); return g
@reg
def khan_choang():
    g = G('khan_choang', 'Khăn len cuộn tròn', 'warm')
    P = [((.045+.0235*a)*math.cos(a), 0, .36+(.045+.0235*a)*math.sin(a)) for a in [i*.33 for i in range(39)]]
    for k, c in enumerate(('red','cream','green','cream','red')): g.push((0,-.24+k*.12,0)); g.tube(P, .068, c, smoothN=2, seg=12, sc=(1,.95,1)); g.pop()
    for k, c in enumerate(('red','cream','green','cream','red')): g.box((.44,-.24+k*.12,.05), (.34,.115,.075), c, .03); [g.box((.66,-.275+k*.12+j*.035,.03), (.13,.02,.02), c, .006, rot=(0,.05,.12*(j-1))) for j in range(3)]
    g.torus((0,0,.37), .36, .02, 'gold', rot=(PI/2,0,0), sc=(1.02,1.02,3.0), seg=40, seg2=6); g.bow((0,-.0,.76), .19, 'gold'); return g
@reg
def phieu_qua():
    g = G('phieu_qua', 'Phiếu quà tự viết', 'warm'); N = 9; W, H = .5, .27; P = []
    def arc(cx, cy, a0, a1, r=.05): return [(cx+r*math.cos(a0+(a1-a0)*i/6), cy+r*math.sin(a0+(a1-a0)*i/6)) for i in range(7)]
    P = arc(-W,-H,PI/2,0)+arc(W,-H,PI,PI/2)+arc(W,0,-PI/2,-3*PI/2)+arc(W,H,-PI/2,-PI)+arc(-W,H,0,-PI/2)+arc(-W,0,PI/2,-PI/2)
    g.push((0,0,.32),(-.12,0,0)); g.extr(P, .035, 'cream', (0,0,0), bev=.008); g.box((0,-.02,.20), (.84,.012,.012), 'gold', .002); g.box((0,-.02,-.20), (.84,.012,.012), 'gold', .002); [g.box((q*.42,-.02,0), (.012,.012,.40), 'gold', .002) for q in (-1,1)]; g.extr(star(5,.05,.022), .012, 'crimson', (-.33,-.022,.12), bev=.003); g.extr(star(5,.05,.022), .012, 'crimson', (.33,-.022,.12), bev=.003); g.text('PHIẾU QUÀ', (0,-.02,.125), .085, 'crimson', d=.004); g.pop(); return g
# ============================================================ ĐỒ TRANG TRÍ 3D GẮN LÊN HỘP
def D(name, label):
    def w(f): ALL.append(lambda: ('DECO', name, label, f)); return f
    return w
@D('chuong','Chuông vàng')
def d1(g): g.lathe((0,0,0), [(0,.02),(.30,.02),(.40,0),(.42,.06),(.33,.18),(.27,.45),(.20,.62),(.08,.70),(0,.71)], 'gold', seg=28); g.ball((0,0,.0), .09, 'brass', seg=14); g.torus((0,0,.76), .07, .025, 'gold', rot=(PI/2,0,0), seg=16, seg2=8); g.bow((0,-.10,.74), .32, 'red')
@D('keo_gay','Kẹo gậy')
def d2(g):
    P = [(.18,0,0),(.18,0,.5),(.18,0,.72),(.10,0,.92),(-.06,0,.97),(-.19,0,.86),(-.21,0,.72)]; g.tube(P, .085, 'white', smoothN=6, seg=14)
    for i in range(6): z = .06+i*.125; g.torus((.18,0,z), .078, .024, 'red', rot=(.45,0,0), seg=16, seg2=6)
    g.torus((.02,0,.96), .078, .024, 'red', rot=(0,1.9,0), seg=16, seg2=6); g.torus((-.16,0,.90), .078, .024, 'red', rot=(0,.9,0), seg=16, seg2=6); g.bow((.18,-.09,.55), .20, 'green')
@D('qua_thong','Quả thông')
def d3(g):
    for i in range(7):
        for j in range(8): a = j/8*2*PI+i*.39; r = .30*math.sin(PI*(i+1.6)/9.2); g.ball((r*math.cos(a), r*math.sin(a), .08+i*.105), .085, 'wood', (.8,1,.42), rot=(0,-.5,a), seg=8)
    g.ball((0,0,.40), .24, 'woodD', (1,1,1.6), seg=12); [g.tube([(0,0,.02),(.30*math.cos(a),.30*math.sin(a),.03)], [.05,.02], 'pine', seg=7) for a in (0,2.1,4.2)]
@D('sao','Ngôi sao')
def d4(g): g.extr(star(5,.5,.23), .16, 'gold', (0,0,.45), bev=.06, seg=3)
@D('trai_tim','Trái tim')
def d5(g): g.extr(heart(.5, 56), .24, 'red', (0,0,.5), bev=.085, seg=5, smooth=True)
@D('nho_do','Lá ô rô')
def d6(g):
    L = [(0,0),(.10,.05),(.20,.0),(.22,.12),(.36,.10),(.36,.20),(.52,.22),(.36,.26),(.36,.36),(.22,.34),(.20,.44),(.10,.40),(0,.42)]
    for q in (-1,1): g.extr([(q*(x+.02),y-.21) for x, y in L][::q], .05, 'pine', (0,0,.25), rot=(PI/2,-q*.35,0), bev=.015)
    for x, z in ((-.09,.30),(.09,.30),(0,.16)): g.ball((x,-.07,z), .095, 'red', seg=14)
@D('mat_google','Mắt lồi')
def d7(g): [g.eye((q*.25,0,.25), .24, look=(q*-.2,-.25)) for q in (-1,1)]
@D('ria_mep','Ria mép')
def d8(g): [g.tube([(q*.02,0,.18),(q*.20,-.02,.13),(q*.38,0,.20),(q*.50,.02,.36)], [.10,.12,.08,.015], 'black', smoothN=6, seg=12) for q in (-1,1)]
@D('bong_len','Bông len')
def d9(g): g.ball((0,0,.4), .4, 'white', seg=26, noiseA=.09, noiseF=12)
@D('gac','Gạc tuần lộc')
def d10(g): [(g.tube([(q*.05,0,0),(q*.18,0,.30),(q*.42,0,.62)], [.07,.055,.02], 'wood', smoothN=5, seg=10), g.tube([(q*.15,0,.22),(q*.38,0,.26)], [.045,.015], 'wood', seg=9), g.tube([(q*.24,0,.40),(q*.12,0,.62)], [.045,.015], 'wood', seg=9)) for q in (-1,1)]; g.ball((0,-.05,.05), .10, 'red', seg=14)
@D('luoi','Cái lưỡi lêu lêu')
def d11(g): g.tube([(-.36,0,.62),(-.15,-.04,.55),(.15,-.04,.55),(.36,0,.62)], .035, 'black', smoothN=5, seg=8); g.ball((.02,-.10,.32), .20, 'rose', (1,.35,1.5), seg=18); g.tube([(.02,-.18,.52),(.02,-.18,.24)], .010, 'crimson', seg=5)
@D('bang_tuyet','Bông tuyết')
def d12(g):
    for i in range(6): a = i/6*2*PI; g.push((0,0,.5),(0,a,0)); g.box((0,0,.24), (.055,.06,.48), 'ice', .02); [g.box((q*.075,0,.33), (.045,.05,.19), 'ice', .015, rot=(0,q*.8,0)) for q in (-1,1)]; g.pop()

if __name__ == '__main__':
    objs = []; i = 0
    for f in ALL:
        r = f()
        if isinstance(r, tuple): _, n, lab, fn = r; g = G(n, lab, 'deco'); fn(g); o = g.done(prefix='DECO_', at=((i%8)*1.5, (i//8)*1.6, 0))
        else: o = r.done(at=((i%8)*1.5, (i//8)*1.6, 0))
        objs.append(o); print(o.name, len(o.data.polygons), sum(len(p.vertices)-2 for p in o.data.polygons), [round(x, 2) for x in o.dimensions]); i += 1
    bpy.ops.wm.save_as_mainfile(filepath=OUT+'/VIBELAB_SecretSanta_Gifts.blend')
    for o in objs: o.location = (0, 0, 0)
    bpy.ops.export_scene.gltf(filepath=OUT+'/gifts_raw.glb', export_format='GLB', export_apply=False, export_extras=True, export_animations=False, export_yup=True, export_vertex_color='ACTIVE', export_materials='EXPORT')
    print('món:', len(objs))
