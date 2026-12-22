#!/usr/bin/env python3
"""Ghép bộ VibeLab FINAL (V10 + sân tuần lộc 90°) thành 3 GLB nguồn, trước bước nén (pack_v7 → simplify → quantize).
Dùng: python3 tools/xmas/build_final.py <thư mục FINAL đã giải nén> <thư mục GLB game cũ (0dd1374)> <thư mục ra>
 map-xmasdeck.glb            : V10 − bãi phải cũ + 10 mesh thay thế + kiến trúc sân 90° (cổng có clip) + COL_Ride_*
 season-christmas-house.glb  : như trên, dời (−9.6, +13.06, +2.0)
 map-xmasin.glb              : V10 (chỉ sửa mặt trùng)
Sửa thêm lỗi còn trong bản bàn giao: mặt trùng (z-fighting), cành thông/mắt đèn/thanh đỡ của lan can cũ còn sót.
"""
import sys, os, re, json, subprocess, tempfile
import numpy as np
from scipy.spatial import cKDTree
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, '..'))
from optimize_anim import load, save, read_acc

OFF = np.array([-9.6, 13.06, 2.0])
DROP = re.compile(r'^(XMD4_Corner_Gift_Display|XMD8_Terrace_|XMD8_House_Side_FlowerTrough$)')


class G:
    def __init__(s, path):
        s.j, b = load(path); s.b = bytearray(b)
        for t in s.j.get('textures', []):      # EXT_texture_webp → nguồn thường (pack_v7 đóng gói lại sau)
            w = t.get('extensions', {}).get('EXT_texture_webp')
            if w: t['source'] = w['source']; t.pop('extensions')
        for k in ('extensionsUsed', 'extensionsRequired'):
            if k in s.j:
                s.j[k] = [x for x in s.j[k] if x != 'EXT_texture_webp']
                if not s.j[k]: s.j.pop(k)
    def acc(s, i): return read_acc(s.j, bytes(s.b), i) if False else read_acc(s.j, s.b, i)
    def add(s, arr, comp, typ, target, mm=False):
        while len(s.b) % 4: s.b.append(0)
        raw = arr.tobytes(); s.j['bufferViews'].append({'buffer': 0, 'byteOffset': len(s.b), 'byteLength': len(raw), 'target': target}); s.b.extend(raw)
        a = {'bufferView': len(s.j['bufferViews']) - 1, 'componentType': comp, 'count': int(arr.shape[0] if arr.ndim > 1 else arr.size), 'type': typ}
        if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        s.j['accessors'].append(a); return len(s.j['accessors']) - 1
    def node(s, name): return next((i for i, n in enumerate(s.j['nodes']) if n.get('name') == name), None)
    def parent(s, i): return next((k for k, n in enumerate(s.j['nodes']) if i in n.get('children', [])), None)
    def prims(s, name):
        n = s.j['nodes'][s.node(name)]
        return s.j['meshes'][n['mesh']]['primitives']
    def matname(s, p): return s.j['materials'][p['material']]['name']
    def setpos(s, p, P): p['attributes']['POSITION'] = s.add(P.astype(np.float32), 5126, 'VEC3', 34962, True)
    def setidx(s, p, I):
        f = I.reshape(-1); big = f.max() >= 65535
        p['indices'] = s.add(f.astype(np.uint32 if big else np.uint16), 5125 if big else 5123, 'SCALAR', 34963)
    def save(s, path):
        # vật liệu có AO / normal bake: giữ nguyên PBR của asset, không cho bộ tô vân của game thay (src/stylize.js)
        for m in s.j['materials']:
            if 'occlusionTexture' in m or 'normalTexture' in m: m.setdefault('extras', {})['noSty'] = True
            # AO bake của bộ FINAL HỎNG (atlas ~đen: ván sân 0.04–0.21, tuyết 0.17, thông 0.03) → bỏ; game có AO khối 3D riêng (src/ao.js)
            m.pop('occlusionTexture', None)
            # cây thông thư viện: ô màu gốc bị gắn nhầm atlas AO → trả màu theo tên
            b = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
            if b and b.get('texCoord') == 1 and 'AO' in s.j['images'][s.j['textures'][b['index']]['source']].get('name', ''):
                f = next((c for k, c in (('bauble_cap', (.72, .52, .2)), ('bauble_gold', (.86, .56, .15)), ('bauble_red', (.62, .025, .035)), ('bauble_silver', (.8, .83, .88)), ('bulb', (1, .82, .5)), ('light_wire', (.03, .075, .04)), ('red_thread', (.5, .02, .03))) if k in m['name']), None)
                if f: m['pbrMetallicRoughness'].pop('baseColorTexture'); m['pbrMetallicRoughness']['baseColorFactor'] = [*f, 1]; print('  sửa màu', m['name'])
                else: print('  !! màu gốc = AO', m['name'])
        tc = lambda m: {v.get('texCoord', 0) for v in [m.get('normalTexture', {}), m.get('emissiveTexture', {}), *[x for x in m.get('pbrMetallicRoughness', {}).values() if isinstance(x, dict)]]}
        for me in s.j['meshes']:
            for p in me['primitives']:
                if 'material' in p and 1 not in tc(s.j['materials'][p['material']]): p['attributes'].pop('TEXCOORD_1', None)
        s.dedupe(); s.compact()
        s.j['buffers'] = [{'byteLength': len(s.b)}]; save(path, s.j, bytes(s.b))

    def dedupe(s):
        """ảnh / texture / vật liệu giống hệt nhau về nội dung → dùng chung một bản (ít lần vẽ + ít VRAM, hình không đổi)."""
        import hashlib
        J = s.j; h = {}; im = []
        for i, x in enumerate(J.get('images', [])):
            v = J['bufferViews'][x['bufferView']]; o = v.get('byteOffset', 0); im.append(h.setdefault(hashlib.md5(bytes(s.b[o:o + v['byteLength']])).hexdigest(), i))
        h = {}; tx = []
        for i, t in enumerate(J.get('textures', [])): t['source'] = im[t['source']]; tx.append(h.setdefault((t['source'], json.dumps(J['samplers'][t['sampler']], sort_keys=True) if 'sampler' in t else ''), i))
        def fix(o):
            if isinstance(o, dict): return {k: (tx[v] if k == 'index' else fix(v)) for k, v in o.items()}
            return [fix(x) for x in o] if isinstance(o, list) else o
        J['materials'] = [fix(m) for m in J['materials']]; h = {}; mt = []
        for i, m in enumerate(J['materials']): mt.append(h.setdefault(json.dumps({k: v for k, v in m.items() if k != 'name'}, sort_keys=True), i))
        for me in J['meshes']:
            for p in me['primitives']:
                if 'material' in p: p['material'] = mt[p['material']]
        print('  gộp vật liệu trùng:', len(mt), '→', len(h))
    def append(s, o):
        """chép toàn bộ glTF o vào s; trả về ánh xạ node."""
        while len(s.b) % 4: s.b.append(0)
        base = len(s.b); s.b.extend(o.b); J, O = s.j, json.loads(json.dumps(o.j))
        n = {k: len(J.setdefault(k, [])) for k in ('bufferViews', 'accessors', 'images', 'samplers', 'textures', 'materials', 'meshes', 'nodes', 'animations')}
        for v in O.get('bufferViews', []): v['buffer'] = 0; v['byteOffset'] = v.get('byteOffset', 0) + base; J['bufferViews'].append(v)
        for a in O['accessors']:
            if 'bufferView' in a: a['bufferView'] += n['bufferViews']
            J['accessors'].append(a)
        for im in O.get('images', []): im['bufferView'] += n['bufferViews']; J['images'].append(im)
        J['samplers'].extend(O.get('samplers', []))
        for t in O.get('textures', []):
            if 'sampler' in t: t['sampler'] += n['samplers']
            w = t.get('extensions', {}).get('EXT_texture_webp')
            if w: t['source'] = w['source']; t.pop('extensions')
            t['source'] += n['images']; J['textures'].append(t)
        def fix(d):
            if isinstance(d, dict):
                for k, v in d.items():
                    if k.endswith('Texture') and isinstance(v, dict) and 'index' in v: v['index'] += n['textures']
                    else: fix(v)
            elif isinstance(d, list): [fix(x) for x in d]
        for m in O.get('materials', []): fix(m); J['materials'].append(m)
        for m in O['meshes']:
            for p in m['primitives']:
                p['attributes'] = {k: v + n['accessors'] for k, v in p['attributes'].items()}
                if 'indices' in p: p['indices'] += n['accessors']
                if 'material' in p: p['material'] += n['materials']
            J['meshes'].append(m)
        for x in O['nodes']:
            if 'mesh' in x: x['mesh'] += n['meshes']
            if 'children' in x: x['children'] = [c + n['nodes'] for c in x['children']]
            J['nodes'].append(x)
        for an in O.get('animations', []):
            for q in an['samplers']: q['input'] += n['accessors']; q['output'] += n['accessors']
            for c in an['channels']: c['target']['node'] += n['nodes']
            J['animations'].append(an)
        if not J['animations']: J.pop('animations')
        for k in ('extensionsUsed', 'extensionsRequired'):
            v = sorted((set(J.get(k, [])) | set(O.get(k, []))) - {'EXT_texture_webp'})
            if v: J[k] = v
            else: J.pop(k, None)
        return n['nodes'], [r + n['nodes'] for r in O['scenes'][O.get('scene', 0)]['nodes']]

    def drop(s, rx):
        dead = {i for i, n in enumerate(s.j['nodes']) if rx.search(n.get('name', ''))}
        for n in s.j['nodes']:
            if 'children' in n: n['children'] = [c for c in n['children'] if c not in dead] or n.pop('children') and []
            if n.get('children') == []: n.pop('children')
        for sc in s.j['scenes']: sc['nodes'] = [x for x in sc['nodes'] if x not in dead]
        return [s.j['nodes'][i]['name'] for i in dead]

    def compact(s):
        """bỏ node/mesh không còn trong cảnh (không để dữ liệu chết trong file)."""
        J = s.j; keep = []
        def go(i): keep.append(i); [go(c) for c in J['nodes'][i].get('children', [])]
        for sc in J['scenes']: [go(r) for r in sc['nodes']]
        nm = {o: k for k, o in enumerate(sorted(keep))}; ms = sorted({J['nodes'][i]['mesh'] for i in keep if 'mesh' in J['nodes'][i]}); mm = {o: k for k, o in enumerate(ms)}
        nodes = []
        for i in sorted(keep):
            n = J['nodes'][i]
            if 'mesh' in n: n['mesh'] = mm[n['mesh']]
            if 'children' in n: n['children'] = [nm[c] for c in n['children']]
            nodes.append(n)
        J['nodes'] = nodes; J['meshes'] = [J['meshes'][m] for m in ms]
        for sc in J['scenes']: sc['nodes'] = [nm[r] for r in sc['nodes']]
        for a in J.get('animations', []): a['channels'] = [c for c in a['channels'] if c['target']['node'] in nm]; [c['target'].__setitem__('node', nm[c['target']['node']]) for c in a['channels']]
        used = sorted({p['material'] for m in J['meshes'] for p in m['primitives'] if 'material' in p}); um = {o: k for k, o in enumerate(used)}
        for m in J['meshes']:
            for p in m['primitives']:
                if 'material' in p: p['material'] = um[p['material']]
        J['materials'] = [J['materials'][i] for i in used]
        # texture / ảnh không dùng
        tu = set()
        def walk(d, f):
            if isinstance(d, dict):
                for k, v in d.items():
                    if k.endswith('Texture') and isinstance(v, dict) and 'index' in v: f(v)
                    else: walk(v, f)
        for m in J['materials']: walk(m, lambda v: tu.add(v['index']))
        tl = sorted(tu); tm = {o: k for k, o in enumerate(tl)}
        for m in J['materials']: walk(m, lambda v: v.__setitem__('index', tm[v['index']]))
        J['textures'] = [J['textures'][t] for t in tl]
        il = sorted({t['source'] for t in J['textures']}); im = {o: k for k, o in enumerate(il)}
        for t in J['textures']: t['source'] = im[t['source']]
        J['images'] = [J['images'][i] for i in il]


def comp_labels(P, I):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _, inv = np.unique(np.round(P / 1e-4).astype(np.int64), axis=0, return_inverse=True); J = inv.ravel()[I]; n = J.max() + 1
    r = np.r_[J[:, 0], J[:, 1]]; c = np.r_[J[:, 1], J[:, 2]]
    return connected_components(coo_matrix((np.ones(len(r)), (r, c)), shape=(n, n)), directed=False)[1][J[:, 0]]


def filter_comps(g, name, keep, off):
    """giữ thành phần liên thông thoả keep(verts ở toạ độ map xmasdeck, tên vật liệu)."""
    cut = 0
    for p in list(g.prims(name)):
        P = g.acc(p['attributes']['POSITION']).astype(np.float64) - off; I = g.acc(p['indices']).reshape(-1, 3).astype(np.int64); L = comp_labels(P, I)
        m = np.ones(len(I), bool)
        for q in np.unique(L):
            t = L == q
            if not keep(P[np.unique(I[t])], g.matname(p)): m[t] = False
        cut += int((~m).sum())
        if m.all(): continue
        if not m.any(): g.prims(name).remove(p)
        else: g.setidx(p, I[m])
    print(f'  {name}: bỏ {cut} mặt thừa'); return cut


def nudge(g, name, mat, moves, off):
    """đẩy đỉnh nằm đúng trên một mặt phẳng (trục, cao độ) đi vài mm → hết trùng mặt."""
    k = 0
    for p in g.prims(name):
        if not re.search(mat, g.matname(p)): continue
        P = g.acc(p['attributes']['POSITION']).astype(np.float64); W = g.j['nodes'][g.node(name)]
        assert 'rotation' not in W
        t = np.array(W.get('translation', [0, 0, 0])) - off
        for ax, at, d in moves:
            m = np.abs(P[:, ax] + t[ax] - at) < 0.0035; P[m, ax] += d; k += int(m.sum())
        g.setpos(p, P)
    print(f'  {name}/{mat}: dời {k} đỉnh')


def bake(g, name):
    """nướng transform node (sân 90° lưu xoay) thành đỉnh, để so/sửa theo toạ độ map."""
    n = g.j['nodes'][g.node(name)]; x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]); T = np.array(n.get('translation', [0, 0, 0]))
    for p in g.prims(name):
        P = g.acc(p['attributes']['POSITION']).astype(np.float64) @ R.T + T; g.setpos(p, P)
        N = g.acc(p['attributes']['NORMAL']).astype(np.float64) @ R.T; p['attributes']['NORMAL'] = g.add(N.astype(np.float32), 5126, 'VEC3', 34962)
        if 'TANGENT' in p['attributes']: p['attributes'].pop('TANGENT')
    n.pop('rotation', None); n.pop('translation', None)


def braces(g, off):
    """thanh chống sân bám vào tường: bản cũ lơ lửng cách tường 10–30 cm, 3 thanh đâm vào cửa sổ → dời khỏi cửa sổ + thêm trụ ốp tường."""
    X0, X1, Z0, Z1 = 9.35, 19.85, -10.25, -1.12; n = 0
    for p in g.prims('XM_Deck_Support'):
        t = np.array(g.j['nodes'][g.node('XM_Deck_Support')].get('translation', [0, 0, 0]))
        A = {k: np.array(g.acc(i)) for k, i in p['attributes'].items()}; P = A['POSITION'].astype(np.float64) + t - off; I = np.array(g.acc(p['indices'])).reshape(-1, 3).astype(np.int64); L = comp_labels(P, I); posts = []
        for q in np.unique(L):
            v = np.unique(I[L == q]); V = P[v]; lo, hi = V.min(0), V.max(0)
            if not (.8 < hi[1] - lo[1] < 1.6 and -.45 < hi[1] < -.1 and max(hi[0] - lo[0], hi[2] - lo[2]) > .6): continue
            f = V[V[:, 1] < lo[1] + .12].mean(0); c = (lo + hi) / 2
            if abs(f[0] - 14.6) < .3 and f[2] > -2:          # giữa mặt trước: rút ngắn, chân đặt trên đà cửa sổ
                P[v] = np.array([V[:, 0], hi[1] + (V[:, 1] - hi[1]) * .74, Z1 + (V[:, 2] - Z1) * 1.0]).T; f = np.array([f[0], hi[1] + (f[1] - hi[1]) * .74, f[2]]); foot = .03
            elif f[2] < -10 and 11 < f[0] < 18:              # mặt sau: tránh hai ô cửa sổ
                d = {12: 13.35, 15: 14.6, 17: 15.85}[round(f[0])] - c[0]; P[v] += [d, 0, 0]; f[0] += d; foot = .2
            else: foot = .2
            y0, y1, w = f[1] - foot, -.26, .1
            if f[2] > -2 and X0 < f[0] < X1: B = [(f[0] - w, f[0] + w), (y0, y1), (Z1 - .04, f[2] + .05)]
            elif f[2] < -10: B = [(f[0] - w, f[0] + w), (y0, y1), (f[2] - .05, Z0 + .04)]
            elif f[0] < X0: B = [(f[0] - .05, X0 + .04), (y0, y1), (f[2] - w, f[2] + w)]
            else: B = [(X1 - .04, f[0] + .05), (y0, y1), (f[2] - w, f[2] + w)]
            posts.append((B, v[0]))
        n += len(posts)
        if not posts: continue
        add = {k: [a] for k, a in A.items() if k != 'POSITION'}; PP = [P]; II = [I]; base = len(P)
        for B, ref in posts:
            for ax in range(3):
                for sg in (0, 1):
                    u, w2 = [(2, 1), (0, 2), (0, 1)][ax]; co = []
                    for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)): x = np.zeros(3); x[ax] = B[ax][sg]; x[u] = B[u][a]; x[w2] = B[w2][b]; co.append(x)
                    co = np.array(co); nn = np.zeros(3); nn[ax] = 1 if sg else -1; tri = np.array([[0, 1, 2], [0, 2, 3]])
                    if np.dot(np.cross(co[1] - co[0], co[2] - co[0]), nn) < 0: tri = tri[:, ::-1]
                    PP.append(co); II.append(tri + base); base += 4
                    for k in add:
                        if k == 'NORMAL': add[k].append(np.tile(nn, (4, 1)))
                        elif k == 'TEXCOORD_0': add[k].append(np.stack([co[:, 1], co[:, u] if u != 1 else co[:, w2]], 1) * .5)
                        else: add[k].append(np.repeat(A[k][ref:ref + 1], 4, 0))
        g.setpos(p, np.concatenate(PP) - t + off); g.setidx(p, np.concatenate(II))
        for k, a in add.items():
            o = g.j['accessors'][p['attributes'][k]]; arr = np.concatenate(a)
            if o['componentType'] == 5126 or k in ('NORMAL', 'TEXCOORD_0'): p['attributes'][k] = g.add(arr.astype(np.float32), 5126, o['type'], 34962)
            else: p['attributes'][k] = g.add(arr.astype(A[k].dtype), o['componentType'], o['type'], 34962); g.j['accessors'][-1]['normalized'] = o.get('normalized', False)
    print('  thanh chống ốp tường:', n)


HOUSE = [('XM_House_Shell', r'^XM_Beam_Honey$', [(0, 8.1, -.008), (0, 21.1, .008)]),                       # vì kèo đầu hồi trùng mặt mái
         ('XM_House_Shell', r'^XMD9_XM_Beam_Honey', [(0, 13.78, -.003), (0, 15.42, .003)]),
         ('XM_House_Windows', r'Frame_Pine|Beam_Honey', [(2, -4.4, .006), (2, -12.4, -.006), (0, 8.6, -.006), (0, 20.6, .006)]),
         ('XM_PadL_Booth_Window', r'Frame_Pine|Beam_Honey', [(2, -7.0, .006), (0, .85, -.006), (0, 6.9, .006)])]


def deck(src, rep, arch, col, ref, out, off):
    tmp = tempfile.mkdtemp()
    fx = os.path.join(tmp, 'v10.glb'); subprocess.run([sys.executable, os.path.join(H, 'fix_orient_v7.py'), src, ref, fx], check=True)
    g = G(fx); print(os.path.basename(out), 'bỏ:', len(g.drop(DROP)), 'node bãi cũ')
    r = G(rep)
    if not off.any(): rf = os.path.join(tmp, 'rep.glb'); subprocess.run([sys.executable, os.path.join(H, 'fix_orient_v7.py'), rep, ref, rf], check=True); r = G(rf)
    else:   # bản vỏ ngoài: dời đỉnh rồi mới so hướng mặt với bản cũ
        for n in r.j['nodes']:
            if 'mesh' in n: [r.setpos(p, r.acc(p['attributes']['POSITION']).astype(np.float64) + off) for p in r.j['meshes'][n['mesh']]['primitives']]
        a = os.path.join(tmp, 'r0.glb'); rf = os.path.join(tmp, 'rep.glb'); r.save(a); subprocess.run([sys.executable, os.path.join(H, 'fix_orient_v7.py'), a, ref, rf], check=True); r = G(rf)
    names = [n['name'] for n in r.j['nodes'] if 'mesh' in n]; base, _ = g.append(r)
    for i, n in enumerate(r.j['nodes']):
        if 'mesh' in n: k = g.node(n['name']); assert k < base; g.j['nodes'][k]['mesh'] = g.j['nodes'][base + i]['mesh']
    print('  thay', len(names), 'mesh')
    # cành thông rời: chỉ giữ cành còn bám vào vòng thông mới
    V = np.concatenate([g.acc(p['attributes']['POSITION']).astype(np.float64) - off for p in g.prims('XMD4_Rail_Garlands')]); T = cKDTree(V)
    filter_comps(g, 'XMD8_NeedleSprays_XMD4_Rail_Garlands', lambda v, m: T.query(v)[0].min() < .06, off)
    filter_comps(g, 'XMD6_Small_Contact_Repairs', lambda v, m: v[:, 0].min() < 21.5, off)
    # KHÔNG dời / bớt món trang trí nào khác: bố cục sân thượng là chủ ý của người dùng
    for nm, mt, mv in HOUSE: nudge(g, nm, mt, mv, off)
    braces(g, off)
    # sân 90°
    a = G(arch)
    for n in [x['name'] for x in a.j['nodes'] if 'mesh' in x and not x['name'].startswith('INTRO_Batch_INTRO_Gate')]: bake(a, n)
    z0 = np.zeros(3)
    nudge(a, 'INTRO_Batch_Structure', r'Beam_Dark', [(2, -13.13, .016), (2, -4.43, -.016), (0, 20.6, .016), (0, 31.018, -.016)], z0)
    nudge(a, 'INTRO_Batch_Structure', r'Deck_Board', [(2, -13.13, .008), (2, -4.432, -.008), (0, 20.6, .008), (0, 31.018, -.008)], z0)
    nudge(a, 'INTRO_Batch_Wayfinding', r'Cranberry', [(0, 30.465, .006)], z0)
    b2, roots = g.append(a); root = g.node('XMASDECK') if g.node('XMASDECK') is not None else g.j['scenes'][0]['nodes'][0]
    grp = {'name': 'XM_Ride_Terrace', 'children': roots}
    if off.any(): grp['translation'] = off.tolist()
    g.j['nodes'].append(grp); g.j['nodes'][root].setdefault('children', []).append(len(g.j['nodes']) - 1)
    if col:
        _, cr = g.append(G(col)); g.j['nodes'][root]['children'].extend(cr)
    if off.any(): g.j.pop('animations', None)        # vỏ ngoài nhìn từ xa: cổng đóng, không cần clip
    g.compact(); g.save(out)


def main(F, old, out):
    os.makedirs(out, exist_ok=True); R = f'{F}/F07_Ride_Terrace_90deg/05_Ride/'
    deck(f'{F}/F06_Rooftop/02_Rooftop/models/map-xmasdeck.glb', R + 'Intro_SourceMesh_Replacements.glb', R + 'Intro_Architecture_Final.glb', R + 'Ride_Collision_Proxies.glb', f'{old}/map-xmasdeck.glb', f'{out}/map-xmasdeck.glb', np.zeros(3))
    deck(f'{F}/F05_Exterior/02_Rooftop/models/season-christmas-house.glb', R + 'Intro_SourceMesh_Replacements.glb', R + 'Intro_Architecture_Final.glb', None, f'{old}/season-christmas-house.glb', f'{out}/season-christmas-house.glb', OFF)
    subprocess.run([sys.executable, os.path.join(H, 'fix_orient_v7.py'), f'{F}/F04_Interior/02_Rooftop/models/map-xmasin.glb', f'{old}/map-xmasin.glb', f'{out}/map-xmasin.glb'], check=True)
    g = G(f'{out}/map-xmasin.glb'); z = np.zeros(3)
    for nm, mt, mv in [('XM_In_Rug', 'Rug_Red', [(1, .016, .002)]), ('XM_In_Windows', 'Beam_Honey', [(1, .88, .004)]), ('XM_In_OrnamentBox', 'Soot', [(1, .2, .002)]),
                       ('XMD5_Gift_Wrapping_Corner', 'RibbonGold', [(1, .27, .003)]), ('XMD4_Tree_Gifts', 'RibbonGold', [(1, .32, .003), (1, .24, .003)]), ('XMD4_Bench_Gifts', 'RibbonGold', [(1, .51, .003), (1, .46, .003)])]: nudge(g, nm, mt, mv, z)
    g.compact(); g.save(f'{out}/map-xmasin.glb')


if __name__ == '__main__': main(*sys.argv[1:4])
