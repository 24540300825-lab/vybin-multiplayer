# Chuẩn bị nướng HANA: thêm UV atlas riêng (_BAKEUV) cho mọi primitive dùng graph HANA (nhóm theo vật liệu → 1 atlas / vật liệu),
# tách đỉnh tại seam chart (mọi thuộc tính + morph target + trọng số DQ đầy đủ đi theo), chuẩn hoá UV card tóc Bin.
# python3 -I bakeprep.py in.glb out.glb manifest.json [weights.json weights.bin out_weights.json out_weights.bin] [--density 1100]
import sys, json, math, re
import numpy as np
sys.path.insert(0, '/home/claude/pbtool'); sys.path.insert(0, '/home/claude/bake')
from glbkit import GLB
from atlas import grow_charts, project, build_atlas, split_vertices
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

args = [a for a in sys.argv[1:] if not a.startswith('--')]
opt = {a.split('=')[0][2:]: a.split('=')[1] for a in sys.argv[1:] if a.startswith('--') and '=' in a}
DENS = float(opt.get('density', 1100)); MAXS = int(opt.get('maxs', 2048)); MINS = int(opt.get('mins', 128))
HAIR_CARDS = set((opt.get('hair', 'HAIR_Hair')).split(','))
src_glb, out_glb, man_path = args[:3]
W = args[3:7] if len(args) >= 7 else None

s = open('/home/claude/24540300825-lab/vybin-multiplayer/src/features/photobooth/npr-graphs.js').read()
i = s.index('export const BL_MATS'); BL = json.loads(s[i + len('export const BL_MATS = '):].rstrip().rstrip(';'))
def hana_name(n):
    n = re.sub(r'@.*$', '', n); n = re.sub(r'^PBR_(Custom|Metal|Fabric)\.', r'HANA_\1.', n)
    if n.startswith('EYE.'): n = 'EYE.003'
    if n == 'Paper_Mat': return n
    return n if n in BL and BL[n].get('group') else None

g = GLB(src_glb); J = g.j
src = lambda n: (n.get('extras') or {}).get('sourceName', n.get('name'))
mesh_name = {}
for n in J['nodes']:
    if 'mesh' in n: mesh_name.setdefault(n['mesh'], src(n))

def card_uv(P, I, uv):
    """UV card tóc: mỗi card (thành phần liên thông theo vị trí) giãn về [0,1]² — U/V giữ hướng gốc (dọc card / ngang card)"""
    key = np.round(P, 5); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
    e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]]]); e = inv[e]; n = inv.max() + 1
    nc, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    vl = lab[inv]; out = uv.copy()
    for c in range(nc):
        m = vl == c; lo = uv[m].min(0); hi = uv[m].max(0)
        out[m] = (uv[m] - lo) / np.maximum(hi - lo, 1e-9)
    return out, nc, vl

groups = {}     # vật liệu → list (mesh idx, prim idx)
for mi, m in enumerate(J['meshes']):
    nm = mesh_name.get(mi)
    if not nm or nm.startswith(('FX_', 'LazyRig')): continue
    for pi, p in enumerate(m['primitives']):
        if 'material' not in p or p.get('mode', 4) != 4: continue
        if 'indices' in p and J['accessors'][p['indices']]['count'] % 3: continue
        if J['accessors'][p['attributes']['POSITION']]['count'] < 3: continue
        h = hana_name(J['materials'][p['material']]['name'])
        if h: groups.setdefault(h, []).append((mi, pi))

prep = {}
for h, lst in groups.items():
    items = []
    for mi, pi in lst:
        p = J['meshes'][mi]['primitives'][pi]
        P = g.read(p['attributes']['POSITION']).astype(np.float64)
        I = g.read(p['indices']).reshape(-1, 3).astype(np.int64) if 'indices' in p else np.arange(len(P)).reshape(-1, 3)
        nm = mesh_name[mi]
        if nm in HAIR_CARDS and 'TEXCOORD_0' in p['attributes']:
            # card tóc: 1 chart / card, toạ độ = UV card chuẩn hoá, giãn KHÔNG đẳng hướng (nhiều texel theo chiều ngang card — vân pigment mảnh chạy dọc card)
            uv0 = g.read(p['attributes']['TEXCOORD_0']).astype(np.float64)
            cu, nc, vl = card_uv(P, I, uv0); AL, AC = [float(x) for x in opt.get('card', '0.09,0.24').split(',')]
            fl = vl[I[:, 0]]; charts = [np.nonzero(fl == c)[0] for c in range(nc)]
            _, A = None, np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) * 0.5
            ch = []
            for fs in charts:
                vs = np.unique(I[fs]); ch.append((vs, np.stack([cu[vs, 0] * AL, cu[vs, 1] * AC], 1)))
            I2, orig, vchart = split_vertices(I, charts)
            print('  card atlas', nm, nc, 'cards')
        else:
            charts, N, A = grow_charts(P, I)
            I2, orig, vchart = split_vertices(I, charts)
            ch = []
            for c, fs in enumerate(charts):
                vs, uv = project(P, I, fs, N, A); ch.append((vs, uv))
        items.append(dict(mi=mi, pi=pi, P=P, I=I, I2=I2, orig=orig, vchart=vchart, charts=ch, area=A.sum()))
    area = sum(it['area'] for it in items)
    S = int(2 ** math.ceil(math.log2(max(MINS, min(MAXS, math.sqrt(area) * DENS / 0.8)))))
    if h in opt.get('big', '').split(','): S = int(opt.get('bigs', 2048))
    d = build_atlas(items, S)
    prep[h] = dict(S=S, items=items, density=d, area=area)
    print(f'{h:18s} prims={len(items)} area={area:.3f}m2 atlas={S} → {d:.0f} texel/m  charts={sum(len(it["charts"]) for it in items)}')

# ---- ghi lại primitive: tách đỉnh, thêm _BAKEUV
man = {'materials': {}, 'prims': []}
remap = {}   # (mi,pi) → orig
for h, pr in prep.items():
    man['materials'][h] = {'S': pr['S'], 'density': pr['density'], 'prims': []}
    for it in pr['items']:
        mi, pi = it['mi'], it['pi']; p = J['meshes'][mi]['primitives'][pi]; orig = it['orig']
        buv = np.zeros((len(orig), 2), np.float32)
        # đỉnh mới của chart c ứng với orig v
        for c, (vs, q) in enumerate(it['atlas']):
            lut = dict(zip(vs.tolist(), range(len(vs))))
            sel = np.nonzero(it['vchart'] == c)[0]
            buv[sel] = q[[lut[v] for v in orig[sel]]]
        def re_acc(ai, norm_hint=None):
            a = J['accessors'][ai]; raw = g.read(ai, raw=True)
            return g.add_accessor(raw[orig].copy(), typ=a['type'], minmax=('min' in a), normalized=a.get('normalized', False))
        nm = mesh_name[mi]
        for k, ai in list(p['attributes'].items()):
            if k == 'TEXCOORD_0' and nm in HAIR_CARDS:
                uv0 = g.read(ai).astype(np.float64); P0 = it['P']
                cu, nc, _ = card_uv(P0, it['I'], uv0); print('  hair cards', nm, nc)
                p['attributes'][k] = g.add_accessor(cu[orig].astype(np.float32)); continue
            p['attributes'][k] = re_acc(ai)
        for t in p.get('targets', []):
            for k in list(t): t[k] = re_acc(t[k])
        p['attributes']['_BAKEUV'] = g.add_accessor(buv)
        n = len(orig); idt = np.uint16 if n < 65536 else np.uint32
        p['indices'] = g.add_accessor(it['I2'].astype(idt).ravel(), typ='SCALAR')
        remap[(mi, pi)] = orig
        man['materials'][h]['prims'].append({'mesh': mesh_name[mi], 'prim': pi, 'verts': int(n), 'orig': int(it['P'].shape[0])})
g.save(out_glb)
json.dump(man, open(man_path, 'w'), indent=1)

# ---- trọng số DQ đầy đủ (studio_weights.*) theo chỉ số đỉnh mới
if W:
    wj = json.load(open(W[0])); wb = open(W[1], 'rb').read(); out = bytearray(); nj = {'meshes': {}}
    name2mi = {v: k for k, v in mesh_name.items()}
    for name, info in wj['meshes'].items():
        mi = name2mi.get(name); prs = []
        for pi, q in enumerate(info['prims']):
            Jx = np.frombuffer(wb, np.uint16, q['count'] * q['k'], q['j']).reshape(q['count'], q['k'])
            Wt = np.frombuffer(wb, np.float32, q['count'] * q['k'], q['w']).reshape(q['count'], q['k'])
            o = remap.get((mi, pi))
            if o is not None: Jx = Jx[o]; Wt = Wt[o]
            while len(out) % 4: out.append(0)
            jo = len(out); out += np.ascontiguousarray(Jx).tobytes()
            while len(out) % 4: out.append(0)
            wo = len(out); out += np.ascontiguousarray(Wt).tobytes()
            prs.append({'count': int(Jx.shape[0]), 'k': q['k'], 'j': jo, 'w': wo})
        nj['meshes'][name] = {**{k: v for k, v in info.items() if k != 'prims'}, 'prims': prs}
    for k, v in wj.items():
        if k != 'meshes': nj[k] = v
    json.dump(nj, open(W[2], 'w'), separators=(',', ':')); open(W[3], 'wb').write(bytes(out))
    print('weights', len(out))
