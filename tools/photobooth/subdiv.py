# Subdivide 1 lần (Loop — tương đương Subdivision Surface level 1 trên lưới tam giác) cho mesh skin của photobooth: tóc / áo / lông mày.
#  • vị trí + delta shape key: luật Loop trên topo đã HÀN theo vị trí (đường seam UV / cạnh cứng không nứt), biên: luật B-spline biên
#  • mọi thuộc tính khác (normal, UV, _BAKEUV, màu đỉnh, trọng số 4 + trọng số HANA đủ ≤16): nội suy giữa 2 đầu cạnh (giữ seam như cũ)
#  • shape key giữ dạng lượng tử (int16 / int8 normalized + morphScale của mesh, như quant.py) · chỉ số > 65535 → uint32
#  python3 -I subdiv.py in.glb W_in_prefix out.glb W_out_prefix "<mesh>,<mesh>,..."
import sys, json, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB
IN, WIN, OUT, WOUT, NAMES = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], set(sys.argv[5].split(','))
g = GLB(IN); J = g.j; N = J['nodes']
src = lambda n: (n.get('extras') or {}).get('sourceName', n.get('name'))
WJ = json.load(open(WIN + '.json')); WB = open(WIN + '.bin', 'rb').read()

def loop(P, F):
    """P (n,3) vị trí đỉnh glTF, F (m,3) tam giác. Trả về: ma trận thưa dạng (rows, cols, vals) cho đỉnh cũ (n) và đỉnh cạnh (e), danh sách cạnh split."""
    n = len(P)
    key = np.round(P / 1e-6).astype(np.int64); _, wid, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    nw = inv.max() + 1; Tw = inv[F]
    # cạnh split (theo chỉ số glTF) → đỉnh mới
    E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1)
    Es, eidx = np.unique(E, axis=0, return_inverse=True); eidx = eidx.reshape(3, -1).T   # (m,3): cạnh 01, 12, 20
    # cạnh hàn: kề mặt + đỉnh đối diện
    Ew = np.sort(np.concatenate([Tw[:, [0, 1]], Tw[:, [1, 2]], Tw[:, [2, 0]]]), axis=1)
    opp = np.concatenate([Tw[:, 2], Tw[:, 0], Tw[:, 1]])
    Ewu, ewi = np.unique(Ew, axis=0, return_inverse=True); ewi = ewi.reshape(-1)
    cnt = np.bincount(ewi, minlength=len(Ewu))
    oppsum = np.zeros(len(Ewu), np.int64); first_opp = {}; opps = [[] for _ in range(len(Ewu))]
    for k, e in enumerate(ewi): opps[e].append(opp[k])
    bnd = cnt == 1
    # hàng cho đỉnh cạnh hàn (theo chỉ số hàn)
    def edge_rows(e):
        a, b = Ewu[e]
        if bnd[e] or len(opps[e]) != 2: return [(a, .5), (b, .5)]
        c, d = opps[e]; return [(a, .375), (b, .375), (c, .125), (d, .125)]
    # hàng xóm của đỉnh hàn
    nb = [set() for _ in range(nw)]; bnb = [set() for _ in range(nw)]
    for e, (a, b) in enumerate(Ewu):
        if a == b: continue
        nb[a].add(b); nb[b].add(a)
        if bnd[e]: bnb[a].add(b); bnb[b].add(a)
    def vert_rows(v):
        if bnb[v]:
            if len(bnb[v]) == 2: b1, b2 = bnb[v]; return [(v, .75), (b1, .125), (b2, .125)]
            return [(v, 1.0)]
        k = len(nb[v])
        if k < 3: return [(v, 1.0)]
        be = 3 / 16 if k == 3 else 3 / (8 * k); return [(v, 1 - k * be)] + [(u, be) for u in nb[v]]
    VR = [vert_rows(v) for v in range(nw)]
    ew_of = {tuple(x): i for i, x in enumerate(Ewu)}
    rows, cols, vals = [], [], []
    for i in range(n):
        for c, w in VR[inv[i]]: rows.append(i); cols.append(c); vals.append(w)
    for k, (a, b) in enumerate(Es):
        e = ew_of[tuple(sorted((inv[a], inv[b])))]
        for c, w in edge_rows(e): rows.append(n + k); cols.append(c); vals.append(w)
    # tam giác mới
    i0, i1, i2 = F[:, 0], F[:, 1], F[:, 2]; e01, e12, e20 = n + eidx[:, 0], n + eidx[:, 1], n + eidx[:, 2]
    F2 = np.concatenate([np.stack([i0, e01, e20], 1), np.stack([e01, i1, e12], 1), np.stack([e20, e12, i2], 1), np.stack([e01, e12, e20], 1)])
    # toán tử từ đỉnh glTF (đi qua chỉ số hàn): dùng 1 đại diện cho mỗi đỉnh hàn
    rep = wid
    M = (np.array(rows), np.array(cols), np.array(vals), n + len(Es), rep)
    return M, Es, F2
def apply(M, X):
    rows, cols, vals, n2, rep = M; Xw = X[rep]; out = np.zeros((n2, X.shape[1]), np.float64)
    np.add.at(out, rows, Xw[cols] * vals[:, None]); return out
def mid(X, Es): return np.concatenate([X, (X[Es[:, 0]].astype(np.float64) + X[Es[:, 1]]) / 2])
def merge_w(J0, W0, Es, K):
    """trọng số đỉnh cạnh = trung bình 2 đầu (gộp theo xương), giữ K lớn nhất, chuẩn hoá"""
    n = len(J0); Jn = np.zeros((n + len(Es), K), J0.dtype); Wn = np.zeros((n + len(Es), K), np.float32)
    k0 = J0.shape[1]; Jn[:n, :min(K, k0)] = J0[:, :K]; Wn[:n, :min(K, k0)] = W0[:, :K]
    for r, (a, b) in enumerate(Es):
        d = {}
        for j, w in zip(J0[a], W0[a]):
            if w > 0: d[int(j)] = d.get(int(j), 0) + w * .5
        for j, w in zip(J0[b], W0[b]):
            if w > 0: d[int(j)] = d.get(int(j), 0) + w * .5
        it = sorted(d.items(), key=lambda t: -t[1])[:K]; s = sum(w for _, w in it) or 1
        for q, (j, w) in enumerate(it): Jn[n + r, q] = j; Wn[n + r, q] = w / s
    return Jn, Wn

newW = {}
done = set()
for ni, nd in enumerate(N):
    if 'mesh' not in nd or src(nd) not in NAMES or nd['mesh'] in done: continue
    done.add(nd['mesh']); me = J['meshes'][nd['mesh']]; ms = (me.get('extras') or {}).get('morphScale')
    for pi, pr in enumerate(me['primitives']):
        if pr.get('mode', 4) != 4: continue
        at = pr['attributes']; F = g.read(pr['indices']).reshape(-1, 3).astype(np.int64); P = g.read(at['POSITION']).astype(np.float64)
        M, Es, F2 = loop(P, F); n0 = len(P)
        P2 = apply(M, P)
        na = {'POSITION': g.add_accessor(P2.astype(np.float32), 'VEC3', target=34962, minmax=True)}
        for k, ai in at.items():
            if k == 'POSITION' or k.startswith('JOINTS_') or k.startswith('WEIGHTS_'): continue
            X = g.read(ai).astype(np.float64); Y = mid(X, Es)
            if k == 'NORMAL': Y /= np.maximum(np.linalg.norm(Y, axis=1, keepdims=True), 1e-9)
            A0 = J['accessors'][ai]; ct = A0['componentType']
            if A0.get('normalized') and ct != 5126:   # giữ đúng kiểu lượng tử gốc (UV / bake UV uint16, pháp tuyến int8, màu …)
                dt = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16}[ct]; mx = np.iinfo(dt).max; lo = 0 if np.iinfo(dt).min == 0 else -mx
                na[k] = g.add_accessor(np.clip(np.round(Y * mx), lo, mx).astype(dt), A0['type'], target=34962, normalized=True)
            else: na[k] = g.add_accessor(Y.astype(np.float32), A0['type'], target=34962)
        Jg = g.read(at['JOINTS_0']); Wg = g.read(at['WEIGHTS_0']).astype(np.float32)
        Jn, Wn = merge_w(Jg, Wg, Es, 4)
        na['JOINTS_0'] = g.add_accessor(Jn.astype(np.uint16 if Jg.max() > 255 else np.uint8), 'VEC4', target=34962); na['WEIGHTS_0'] = g.add_accessor(Wn, 'VEC4', target=34962)
        pr['attributes'] = na
        pr['indices'] = g.add_accessor(F2.reshape(-1).astype(np.uint32 if len(P2) > 65535 else np.uint16), 'SCALAR', target=34963)
        if pr.get('targets'):
            sc = ms[pi] if ms else None; nt = []
            for ti, t in enumerate(pr['targets']):
                o = {}
                for k, ai in t.items():
                    a = J['accessors'][ai]; X = g.read(ai).astype(np.float64)
                    if sc and a.get('normalized'): X *= sc['p' if k == 'POSITION' else 'n'][ti]
                    Y = apply(M, X) if k == 'POSITION' else mid(X, Es)
                    if sc and a.get('normalized'):
                        s = float(np.abs(Y).max()) or 1.0; sc['p' if k == 'POSITION' else 'n'][ti] = s
                        dt, mx = (np.int16, 32767) if a['componentType'] == 5122 else (np.int8, 127)
                        o[k] = g.add_accessor(np.round(Y / s * mx).astype(dt), 'VEC3', normalized=True)
                    else: o[k] = g.add_accessor(Y.astype(np.float32), 'VEC3')
                    if k == 'POSITION': J['accessors'][o[k]].update({'min': [float(x) for x in (Y if not (sc and a.get('normalized')) else Y / s).min(0)], 'max': [float(x) for x in (Y if not (sc and a.get('normalized')) else Y / s).max(0)]})
                nt.append(o)
            pr['targets'] = nt
        # trọng số HANA
        wm = WJ['meshes'].get(src(nd))
        if wm and pi < len(wm['prims']):
            p = wm['prims'][pi]; c, K = p['count'], p['k']; assert c == n0, (src(nd), c, n0)
            Jh = np.frombuffer(WB, np.uint16, c * K, p['j']).reshape(c, K); Wh = np.frombuffer(WB, np.float32, c * K, p['w']).reshape(c, K)
            newW[(src(nd), pi)] = merge_w(Jh, Wh, Es, K)
        print(src(nd), 'p%d' % pi, n0, '→', len(P2), 'đỉnh,', len(F), '→', len(F2), 'tam giác', 'morph', len(pr.get('targets', [])))
g.save(OUT)
# file trọng số mới (giữ thứ tự mesh / prim)
chunks = []; off = 0
for name, m in WJ['meshes'].items():
    for pi, p in enumerate(m['prims']):
        if (name, pi) in newW: Jn, Wn = newW[(name, pi)]; c, K = len(Jn), Jn.shape[1]
        else: c, K = p['count'], p['k']; Jn = np.frombuffer(WB, np.uint16, c * K, p['j']); Wn = np.frombuffer(WB, np.float32, c * K, p['w'])
        jb, wb = np.ascontiguousarray(Jn, np.uint16).tobytes(), np.ascontiguousarray(Wn, np.float32).tobytes()
        p.update({'count': int(c), 'k': int(K), 'j': off, 'w': off + len(jb)}); chunks += [jb, wb]; off += len(jb) + len(wb)
json.dump(WJ, open(WOUT + '.json', 'w')); open(WOUT + '.bin', 'wb').write(b''.join(chunks))
