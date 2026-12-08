# Rèm photobooth: 8 mesh giống hệt (chỉ khác vật liệu) → 1 hình học dùng chung + 1 atlas nướng dùng chung.
# Rèm là tấm Solidify 2 lớp cách ~2 mm (UV trùng nhau): lớp sau dùng chung texel với lớp trước (giá trị tĩnh gần như trùng) → atlas gọn gấp đôi.
# python3 -I setprep.py in_set.glb out_set.glb man.json [--size=2048]
import sys, json, math
import numpy as np
sys.path.insert(0, '/home/claude/pbtool'); sys.path.insert(0, '/home/claude/bake')
from glbkit import GLB
from atlas import grow_charts, project, build_atlas, split_vertices, face_normals
from scipy.spatial import cKDTree
src_p, out_p, man_p = sys.argv[1:4]
opt = {a.split('=')[0][2:]: a.split('=')[1] for a in sys.argv[4:] if a.startswith('--')}
S = int(opt.get('size', 2048))
g = GLB(src_p); J = g.j
CUR = ['COBAN', 'CREAMY', 'CREAMY PINK - TINT', 'PINK', 'PURPLE', 'RED', 'TEAL', 'YELLOW']
nodes = {(n.get('extras') or {}).get('sourceName', n.get('name')): n for n in J['nodes'] if 'mesh' in n}
base = J['meshes'][nodes['COBAN']['mesh']]['primitives'][0]
P = g.read(base['attributes']['POSITION']).astype(np.float64); UV = g.read(base['attributes']['TEXCOORD_0']).astype(np.float64)
I = g.read(base['indices']).reshape(-1, 3).astype(np.int64)
# ---- cặp đỉnh 2 lớp: UV trùng, cách nhau < 6 mm
t = cKDTree(UV); pairs = t.query_pairs(1e-6, output_type='ndarray')
d = np.linalg.norm(P[pairs[:, 0]] - P[pairs[:, 1]], axis=1); pairs = pairs[d < 0.006]
twin = -np.ones(len(P), np.int64)
for a, b in pairs:
    lo, hi = min(a, b), max(a, b)
    if twin[hi] < 0 and twin[lo] < 0: twin[hi] = lo
isB = twin >= 0
faceB = isB[I].all(1)
keyA = {tuple(sorted(f)): i for i, f in enumerate(I.tolist()) if not faceB[i]}
mate = -np.ones(len(I), np.int64)
for i in np.nonzero(faceB)[0]:
    k = tuple(sorted(twin[I[i]].tolist())); mate[i] = keyA.get(k, -1)
faceB &= mate >= 0
print('verts', len(P), 'twins', isB.sum(), 'faces', len(I), 'mirror faces', faceB.sum())
Pp = P.copy(); Pp[isB] = P[twin[isB]]
A_idx = np.nonzero(~faceB)[0]
chA, N, Ar = grow_charts(P, I[A_idx])
chart_of = -np.ones(len(I), np.int64)
for c, fs in enumerate(chA): chart_of[A_idx[fs]] = c
for i in np.nonzero(faceB)[0]: chart_of[i] = chart_of[mate[i]]
charts = [np.nonzero(chart_of == c)[0] for c in range(len(chA))]
NN, AA = face_normals(P, I)
# chiếu theo pháp tuyến chart của lớp trước (tránh lớp sau làm triệt tiêu pháp tuyến tổng)
ch = []
for c, fs in enumerate(charts):
    fa = fs[~faceB[fs]]
    acc = (NN[fa] * AA[fa, None]).sum(0); n = acc / max(np.linalg.norm(acc), 1e-20)
    tt = np.cross(n, [0, 0, 1.0]) if abs(n[2]) < 0.9 else np.cross(n, [1.0, 0, 0]); tt /= np.linalg.norm(tt); bb = np.cross(n, tt)
    vs = np.unique(I[fs]); X = Pp[vs]; uv = np.stack([X @ tt, X @ bb], 1)
    cc = uv.mean(0); C = np.cov((uv - cc).T) if len(uv) > 2 else np.eye(2); w, V = np.linalg.eigh(C); uv = (uv - cc) @ V[:, ::-1]
    ch.append((vs, uv))
item = dict(charts=ch)
dens = build_atlas([item], S)
I2, orig, vchart = split_vertices(I, charts)
buv = np.zeros((len(orig), 2), np.float32)
for c, (vs, q) in enumerate(item['atlas']):
    lut = dict(zip(vs.tolist(), range(len(vs)))); sel = np.nonzero(vchart == c)[0]
    buv[sel] = q[[lut[v] for v in orig[sel]]]
print('charts', len(charts), 'atlas', S, 'density', round(dens), 'texel/m', 'verts', len(P), '→', len(orig))
attrs = {}
for k, ai in base['attributes'].items():
    a = J['accessors'][ai]; raw = g.read(ai, raw=True)
    attrs[k] = g.add_accessor(raw[orig].copy(), typ=a['type'], minmax=('min' in a), normalized=a.get('normalized', False))
attrs['_BAKEUV'] = g.add_accessor(buv)
idx = g.add_accessor(I2.astype(np.uint32 if len(orig) > 65535 else np.uint16).ravel(), typ='SCALAR')
for nm in CUR:
    for p in J['meshes'][nodes[nm]['mesh']]['primitives']:
        p['attributes'] = dict(attrs); p['indices'] = idx
g.save(out_p)
mats = {}
for nm in CUR:
    mn = J['materials'][J['meshes'][nodes[nm]['mesh']]['primitives'][0]['material']]['name']
    mats[nm] = mn
json.dump({'materials': {'__CURTAIN': {'S': S, 'density': dens}}, 'curtain_mats': mats}, open(man_p, 'w'), indent=1)
