# Bộ dụng cụ dựng hình cho quà Secret Santa (chạy bằng `pip install bpy==5.2.6` hoặc Blender 5.2: blender -b -P build_gifts.py)
# Quy ước: Z lên, mặt trước nhìn về -Y (vào game thành +Z), gốc = giữa đáy, món quà nằm gọn trong khối ~1 × 1 × 1.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
PI = math.pi
MATS = {}
PAL = {  # tên: (hex, nhám, kim loại, phát sáng)
 'red': ('c8262c', .62), 'crimson': ('8f1820', .7), 'green': ('2f6b43', .7), 'pine': ('1f4a34', .75), 'mint': ('a9dcc8', .6), 'cream': ('f5e9d2', .75), 'white': ('fbf8f2', .7), 'snow': ('f4f8ff', .85),
 'gold': ('e2a83a', .32, .75), 'brass': ('b98a3a', .4, .8), 'wood': ('a86a37', .7), 'woodD': ('6b3f22', .75), 'tan': ('d9a066', .85), 'fur': ('b57b46', .95), 'furL': ('e6c08e', .95), 'choco': ('5a3220', .55), 'ginger': ('b8692f', .8),
 'black': ('1d1a1e', .5), 'ink': ('2a2630', .7), 'grey': ('8c8f96', .7), 'greyD': ('4c4f57', .75), 'steel': ('b9c0c8', .3, .8), 'pink': ('f4a7b5', .65), 'rose': ('e0607a', .6), 'peach': ('f3c4a0', .75), 'orange': ('ee8a2c', .55), 'yellow': ('f7cf3f', .5), 'duck': ('fcc62d', .38),
 'blue': ('4b87c9', .6), 'navy': ('26395f', .7), 'ice': ('cfe8f5', .25), 'purple': ('6f4a93', .65), 'lilac': ('c2a5dd', .7), 'coal': ('2b292d', .9), 'brick': ('b5523a', .92), 'bread': ('d8933f', .7), 'breadL': ('f0cd8e', .8), 'leaf': ('5c9c45', .7), 'cactus': ('4f8d55', .75),
 'bone': ('eee3c8', .7), 'rot': ('8aa86a', .8), 'rotD': ('5f7a4a', .85), 'glow': ('ffc96b', .5, 0, 1.1), 'glowG': ('8df06a', .5, 0, .55), 'glowR': ('f2452a', .5, 0, .6), 'potato': ('c99a5b', .85), 'shine': ('ffffff', .15), 'terra': ('c8693f', .85),
}
def srgb(h):
    c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple((x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c)
def mat(n):
    if n in MATS: return MATS[n]
    m = bpy.data.materials.new('SS_'+n); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
    if n == 'glass':
        b.inputs['Base Color'].default_value = (*srgb('e6f5ff'), 1); b.inputs['Roughness'].default_value = .05; b.inputs['Alpha'].default_value = .20
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    else:
        p = PAL[n]; b.inputs['Base Color'].default_value = (*srgb(p[0]), 1); b.inputs['Roughness'].default_value = p[1]
        if len(p) > 2: b.inputs['Metallic'].default_value = p[2]
        if len(p) > 3: b.inputs['Emission Color'].default_value = (*srgb(p[0]), 1); b.inputs['Emission Strength'].default_value = p[3]
    MATS[n] = m; return m

class G:
    """một món: gom các phần vào một mesh nhiều vật liệu"""
    def __init__(s, name, label, mood): s.name, s.label, s.mood, s.parts, s.M = name, label, mood, [], [Matrix()]
    # ---- ma trận lồng nhau
    def push(s, loc=(0,0,0), rot=(0,0,0), sc=1):
        S = Matrix.Diagonal((*((sc,)*3 if isinstance(sc, (int, float)) else sc), 1)); s.M.append(s.M[-1] @ Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ S); return s
    def pop(s): s.M.pop(); return s
    def add(s, bm, m, loc=(0,0,0), rot=(0,0,0), sc=(1,1,1), smooth=True, sub=0, noiseA=0, noiseF=4):
        if isinstance(sc, (int, float)): sc = (sc,)*3
        me = bpy.data.meshes.new('t')
        if noiseA:
            bm.normal_update()
            for v in bm.verts: v.co += v.normal * noise.noise(v.co*noiseF + Vector((3.1, 7.7, 1.3))) * noiseA
        bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = smooth
        me.materials.append(mat(m)); o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o)
        if sub: md = o.modifiers.new('s', 'SUBSURF'); md.levels = sub; md.render_levels = sub
        o.matrix_world = s.M[-1] @ Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*sc, 1)); s.parts.append(o); return o
    # ---- khối cơ bản
    def ball(s, loc, r, m, sc=(1,1,1), rot=(0,0,0), seg=20, **k):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg*5//8), radius=r); return s.add(bm, m, loc, rot, sc, **k)
    def box(s, loc, size, m, bev=.03, rot=(0,0,0), seg=3, taper=1, **k):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            t = taper if v.co.z > 0 else 1; v.co = Vector((v.co.x*size[0]*t, v.co.y*size[1]*t, v.co.z*size[2]))
        if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(size)*.48), segments=seg, profile=.5, affect='EDGES')
        o = s.add(bm, m, loc, rot, **k); return o
    def cyl(s, loc, r, h, m, r2=None, bev=.02, rot=(0,0,0), seg=24, sc=(1,1,1), **k):
        r2 = r if r2 is None else r2; b = min(bev, h*.45, max(r, r2)*.45); pr = [(0, 0)] if r > 0 else []
        n = 3
        if r > b: pr += [(r-b+b*math.sin(i/n*PI/2), b-b*math.cos(i/n*PI/2)) for i in range(n+1)]
        else: pr += [(r, 0)]
        if r2 > b: pr += [(r2-b+b*math.cos(i/n*PI/2), h-b+b*math.sin(i/n*PI/2)) for i in range(n+1)]
        else: pr += [(r2, h)]
        if r2 > 0: pr += [(0, h)]
        return s.lathe(loc, pr, m, rot=rot, seg=seg, sc=sc, **k)
    def lathe(s, loc, prof, m, rot=(0,0,0), seg=24, sc=(1,1,1), **k):
        bm = bmesh.new(); rings = []
        for r, z in prof: rings.append([bm.verts.new((0, 0, z))] if r < 1e-5 else [bm.verts.new((r*math.cos(2*PI*i/seg), r*math.sin(2*PI*i/seg), z)) for i in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i+1) % seg; f = [a[0], b[j], b[i]] if len(a) == 1 and len(b) > 1 else [a[i], a[j], b[0]] if len(b) == 1 and len(a) > 1 else [a[i], a[j], b[j], b[i]] if len(a) > 1 else None
                if f:
                    try: bm.faces.new(f)
                    except ValueError: pass
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return s.add(bm, m, loc, rot, sc, **k)
    def torus(s, loc, R, r, m, rot=(0,0,0), sc=(1,1,1), seg=24, seg2=10, arc=1, **k):
        n = max(3, int(seg*arc)); pts = [(R*math.cos(2*PI*arc*i/n), R*math.sin(2*PI*arc*i/n), 0) for i in range(n+(0 if arc >= 1 else 1))]
        return s.tube(pts, r, m, closed=arc >= 1, loc=loc, rot=rot, sc=sc, seg=seg2, **k)
    def tube(s, pts, r, m, closed=False, loc=(0,0,0), rot=(0,0,0), sc=(1,1,1), seg=10, caps=True, smoothN=0, **k):
        P = [Vector(p) for p in pts]; R = r if isinstance(r, (list, tuple)) else [r]*len(P)
        if smoothN:   # Catmull-Rom
            Q, RR = [], []; n = len(P)
            for i in range(n if closed else n-1):
                p0, p1, p2, p3 = (P[(i-1) % n], P[i], P[(i+1) % n], P[(i+2) % n]) if closed else (P[max(0, i-1)], P[i], P[i+1], P[min(n-1, i+2)])
                for j in range(smoothN):
                    t = j/smoothN; Q.append(.5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3)); RR.append(R[i]*(1-t)+R[(i+1) % n]*t)
            if not closed: Q.append(P[-1]); RR.append(R[-1])
            P, R = Q, RR
        bm = bmesh.new(); n = len(P); rings = []; T0 = None; N = None
        for i in range(n):
            T = ((P[(i+1) % n]-P[i-1]) if closed else (P[min(n-1, i+1)]-P[max(0, i-1)])).normalized()
            if N is None: N = T.orthogonal().normalized()
            else: N = (T0.rotation_difference(T) @ N); N = (N-T*N.dot(T)).normalized()
            T0 = T; B = T.cross(N); rings.append([bm.verts.new(P[i]+(N*math.cos(2*PI*j/seg)+B*math.sin(2*PI*j/seg))*R[i]) for j in range(seg)])
        def join(a, b, off=0):
            for j in range(seg): bm.faces.new([a[j], a[(j+1) % seg], b[(j+1+off) % seg], b[(j+off) % seg]])
        for a, b in zip(rings, rings[1:]): join(a, b)
        if closed: off = min(range(seg), key=lambda q: (rings[-1][0].co-rings[0][q].co).length); join(rings[-1], rings[0], off)
        elif caps:   # đầu bo tròn
            for ring, c, sgn, rr in ((rings[0], P[0], -1, R[0]), (rings[-1], P[-1], 1, R[-1])):
                T = (P[1]-P[0]).normalized() if sgn < 0 else (P[-1]-P[-2]).normalized(); prev = ring
                for q in (.5, .85): nr = [bm.verts.new(c+(v.co-c)*math.cos(q*PI/2)+T*sgn*rr*math.sin(q*PI/2)) for v in ring]; (join(prev, nr)); prev = nr
                bm.faces.new(prev)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return s.add(bm, m, loc, rot, sc, **k)
    def extr(s, pts, d, m, loc=(0,0,0), rot=(PI/2,0,0), sc=(1,1,1), bev=.02, seg=2, **k):
        """đa giác phẳng (x, y) đùn dày d, bo cạnh; mặc định dựng đứng, nhìn về -Y"""
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, -d/2)) for x, y in pts]); f.normal_update()
        if f.normal.z < 0: f.normal_flip()
        r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, d), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if bev:
            E = [e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z) < 1e-6]; bmesh.ops.bevel(bm, geom=E, offset=bev, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); o = s.add(bm, m, loc, rot, sc, smooth=k.pop('smooth', False), **k); return o
    def text(s, t, loc, size, m, rot=(PI/2,0,0), d=.012):
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = size; cu.extrude = d; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 3; o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o)
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); me.materials.clear(); me.materials.append(mat(m)); q = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(q)
        q.matrix_world = s.M[-1] @ Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4(); s.parts.append(q); return q
    # ---- cụm hay dùng
    def eye(s, loc, r, iris='black', look=(0, 0), rot=(0,0,0), white=True):
        """mắt tròn: nhìn về -Y"""
        s.push(loc, rot)
        if white: s.ball((0,0,0), r, 'white', seg=16)
        k = .56 if white else 1; s.ball((look[0]*r, -r*(.62 if white else 0), look[1]*r), r*k, iris, seg=14); s.ball((look[0]*r-r*.2, -r*(1.1 if white else .86), look[1]*r+r*.28), r*.17, 'shine', seg=8); return s.pop()
    def hat(s, loc, r, rot=(0,0,0), tip=(.55, .1, .9)):
        """mũ Noel, r = bán kính vành"""
        s.push(loc, rot, r); s.tube([(0,0,0), (.04,0,.45), (.22,.02,.85), (tip[0],tip[1],tip[2])], [.92,.68,.36,.13], 'red', smoothN=5, seg=18); s.torus((0,0,.04), .88, .20, 'white', seg=22, seg2=9, noiseA=.05, noiseF=7); s.ball((tip[0]+.08,tip[1],tip[2]-.06), .24, 'white', seg=12, noiseA=.05, noiseF=8); return s.pop()
    def smile(s, loc, w, r, m='black', rot=(0,0,0), up=1): s.push(loc, rot); s.tube([(-w,0,up*w*.4), (-w*.5,-.004,0), (0,-.008,-up*w*.18), (w*.5,-.004,0), (w,0,up*w*.4)], r, m, smoothN=3, seg=7); return s.pop()
    def bow(s, loc, r, m, rot=(0,0,0)):
        s.push(loc, rot, r)
        for q in (-1, 1): s.tube([(0,0,0), (q*.45,-.05,.32), (q*.9,-.02,.24), (q*.92,0,-.18), (q*.45,.03,-.24), (0,0,0)], [.10,.16,.2,.2,.16,.10], m, smoothN=4, seg=8, sc=(1,.7,1)); s.box((q*.28,0,-.5), (.24,.07,.66), m, .02, rot=(0,q*.38,0))
        s.ball((0,-.08,0), .2, m, seg=12); return s.pop()

    # ---- xuất: áp modifier, gộp, bóng khe (AO) nướng vào màu đỉnh, đưa về gốc giữa đáy, cao/rộng tối đa = 1
    def done(s, fit=1.0, ao=True, prefix='GIFT_', at=None):
        dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); mats = []
        for o in s.parts:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
            if o.matrix_world.determinant() < 0: me.flip_normals()
            m = o.data.materials[0]; idx = mats.index(m) if m in mats else (mats.append(m) or len(mats)-1); n0 = len(bm.faces); bm.from_mesh(me); bm.faces.ensure_lookup_table()
            for f in bm.faces[n0:]: f.material_index = idx
            bpy.data.meshes.remove(me)
        for o in s.parts: bpy.data.objects.remove(o)
        me = bpy.data.meshes.new(prefix+s.name); bm.to_mesh(me); bm.free()
        for m in mats: me.materials.append(m)
        lo = Vector([min(v.co[i] for v in me.vertices) for i in range(3)]); hi = Vector([max(v.co[i] for v in me.vertices) for i in range(3)]); k = fit/max(hi-lo); me.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(lo.x+hi.x)/2, -(lo.y+hi.y)/2, -lo.z)))
        if ao: bake_ao(me)
        o = bpy.data.objects.new(prefix+s.name, me); bpy.context.collection.objects.link(o); o['label'] = s.label; o['mood'] = s.mood
        if at is not None: o.location = at
        return o

DIRS = None
def bake_ao(me, N=28, dist=.42):
    global DIRS
    if DIRS is None: DIRS = [Vector((math.cos(i*2.39996)*math.sqrt(1-z*z), math.sin(i*2.39996)*math.sqrt(1-z*z), z)) for i in range(N) for z in [1-(i+.5)/N]]
    me.calc_loop_triangles(); V = [v.co.copy() for v in me.vertices]; bvh = BVHTree.FromPolygons(V, [t.vertices[:] for t in me.loop_triangles]); A = []
    gl = {i for i, m in enumerate(me.materials) if 'glass' in m.name or 'glow' in m.name}
    skip = set(v for p in me.polygons if p.material_index in gl for v in p.vertices)
    for v in me.vertices:
        if v.index in skip: A.append(1.0); continue
        n = v.normal; q = Vector((0, 0, 1)).rotation_difference(n); o = v.co+n*.006; hit = 0
        for d in DIRS:
            w = q @ d; r = bvh.ray_cast(o, w, dist)
            if r[0] is not None: hit += (1-r[3]/dist)
            elif w.z < 0 and o.z > 0 and -o.z/w.z < dist: hit += .55*(1+o.z/w.z/dist)
        A.append(max(.36, 1-1.15*hit/len(DIRS)))
    c = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    for l in me.loops: a = A[l.vertex_index]; c.data[l.index].color = (a, a*.985+.0, a*.97, 1)
