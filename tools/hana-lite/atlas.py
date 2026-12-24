# Bake atlas: chia chart theo pháp tuyến (region growing), chiếu phẳng, xếp (shelf pack) vào atlas vuông — không chồng, có đệm chống lộ seam.
import heapq, math
import numpy as np

def face_normals(P, I):
    n = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    a = np.linalg.norm(n, axis=1)
    return n / np.maximum(a, 1e-20)[:, None], a * 0.5

def adjacency(I):
    """cạnh chung theo CHỈ SỐ đỉnh (giữ nguyên các đường seam sẵn có của mesh)"""
    e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    f = np.tile(np.arange(len(I)), 3)
    e = np.sort(e, axis=1)
    key = e[:, 0].astype(np.int64) * (int(I.max()) + 1) + e[:, 1]
    o = np.argsort(key, kind='stable'); key = key[o]; f = f[o]
    nb = [[] for _ in range(len(I))]
    same = np.nonzero(key[1:] == key[:-1])[0]
    for i in same:
        a, b = f[i], f[i + 1]
        if a != b: nb[a].append(b); nb[b].append(a)
    return nb

def grow_charts(P, I, cone_deg=58.0, crease_deg=70.0, max_faces=1 << 30):
    N, A = face_normals(P, I)
    nb = adjacency(I)
    cc, cr = math.cos(math.radians(cone_deg)), math.cos(math.radians(crease_deg))
    chart = -np.ones(len(I), np.int64); charts = []
    order = np.argsort(-A)
    for seed in order:
        if chart[seed] >= 0: continue
        cid = len(charts); chart[seed] = cid; acc = N[seed] * A[seed]; cn = N[seed].copy()
        faces = [seed]; q = [seed]; qi = 0
        while qi < len(q) and len(faces) < max_faces:
            f = q[qi]; qi += 1
            for g in nb[f]:
                if chart[g] >= 0: continue
                if N[g] @ cn < cc or N[g] @ N[f] < cr: continue
                chart[g] = cid; faces.append(g); q.append(g)
                acc = acc + N[g] * A[g]; l = np.linalg.norm(acc)
                if l > 1e-20: cn = acc / l
        charts.append(np.array(faces))
    # loại mặt lật so với pháp tuyến cuối của chart → chart mới
    out = []
    for fs in charts:
        acc = (N[fs] * A[fs, None]).sum(0); l = np.linalg.norm(acc)
        cn = acc / l if l > 1e-20 else N[fs[0]]
        bad = N[fs] @ cn < 0.15
        if bad.any() and (~bad).any():
            out.append(fs[~bad]); out.extend([np.array([f]) for f in fs[bad]])
        else: out.append(fs)
    return out, N, A

def project(P, I, fs, N, A):
    acc = (N[fs] * A[fs, None]).sum(0); l = np.linalg.norm(acc)
    n = acc / l if l > 1e-20 else N[fs[0]]
    t = np.cross(n, [0, 0, 1.0]) if abs(n[2]) < 0.9 else np.cross(n, [1.0, 0, 0]); t /= np.linalg.norm(t); b = np.cross(n, t)
    vs = np.unique(I[fs]); X = P[vs]
    uv = np.stack([X @ t, X @ b], 1)
    # xoay về hộp bao nhỏ nhất (PCA) → xếp gọn hơn
    c = uv.mean(0); C = np.cov((uv - c).T) if len(uv) > 2 else np.eye(2)
    w, V = np.linalg.eigh(C); uv = (uv - c) @ V[:, ::-1]
    return vs, uv

def shelf_pack(sizes, S, pad):
    """sizes: list (w,h) texel; trả vị trí (x,y) hoặc None nếu không vừa"""
    order = sorted(range(len(sizes)), key=lambda i: -sizes[i][1])
    pos = [None] * len(sizes); x = pad; y = pad; sh = 0
    for i in order:
        w, h = sizes[i]
        if w + 2 * pad > S or h + 2 * pad > S: return None
        if x + w + pad > S: x = pad; y += sh + pad; sh = 0
        if y + h + pad > S: return None
        pos[i] = (x, y); x += w + pad; sh = max(sh, h)
    return pos

def build_atlas(items, S, pad=6):
    """items: list dict(P, I, charts:[(vs, uv2d_m)]) → gán uv atlas. Tìm mật độ (texel/m) lớn nhất xếp vừa S×S."""
    allc = [(k, ci) for k, it in enumerate(items) for ci in range(len(it['charts']))]
    ext = [items[k]['charts'][ci][1].max(0) - items[k]['charts'][ci][1].min(0) for k, ci in allc]
    area = sum(max(e[0], 1e-4) * max(e[1], 1e-4) for e in ext)
    d = math.sqrt(S * S * 0.75 / max(area, 1e-9)); best = None
    for _ in range(40):
        sizes = [(int(math.ceil(e[0] * d)) + 1, int(math.ceil(e[1] * d)) + 1) for e in ext]
        pos = shelf_pack(sizes, S, pad)
        if pos is None: d *= 0.96; continue
        best = (d, pos); break
    d, pos = best
    for (k, ci), p in zip(allc, pos):
        vs, uv = items[k]['charts'][ci]
        q = (uv - uv.min(0)) * d + np.array(p) + 0.5
        items[k].setdefault('atlas', []).append((vs, q / S))
    return d

def split_vertices(I, charts):
    """đỉnh dùng chung bởi nhiều chart → nhân bản. Trả I mới + mảng orig (chỉ số gốc của mỗi đỉnh mới) + chart id / đỉnh"""
    nV = int(I.max()) + 1
    fchart = np.empty(len(I), np.int64)
    for c, fs in enumerate(charts): fchart[fs] = c
    owner = -np.ones(nV, np.int64); orig = list(range(nV)); vchart = [-1] * nV; key = {}
    I2 = I.copy()
    for f in range(len(I)):
        c = fchart[f]
        for k in range(3):
            v = I[f, k]
            if owner[v] < 0: owner[v] = c; vchart[v] = c; continue
            if owner[v] == c: continue
            kk = (v, c)
            if kk not in key: key[kk] = len(orig); orig.append(v); vchart.append(c)
            I2[f, k] = key[kk]
    return I2, np.array(orig), np.array(vchart)
