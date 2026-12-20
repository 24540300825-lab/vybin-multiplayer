#!/usr/bin/env python3
"""Decal xa cho biến thể cây (src/tree-var.js): áp ĐÚNG hàm dáng tán (cụm cành + dáng tổng + nghiêng) lên ảnh decal gốc
assets/decal/h_tree1.png / h_tree2.png (nhìn ngang) → h_tree1_v1.png … + cập nhật h_meta.json.
Chạy: python3 tools/tree_var_decal.py   (đọc TREE_VARS trực tiếp từ src/tree-var.js)"""
import json, math, re, os
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), '..'); DEC = os.path.join(ROOT, 'assets/decal')
src = open(os.path.join(ROOT, 'src/tree-var.js'), encoding='utf8').read()
VARS = {}
for base in ('tree1', 'tree2'):
    blk = re.search(base + r': \[(.*?)\]', src, re.S).group(1)
    VARS[base] = [dict((k, float(v)) for k, v in re.findall(r'(\w+): (-?[\d.]+)', m)) for m in re.findall(r'\{([^}]*)\}', blk)]
# khung tán đo trong game (cuống lá LOD0) + chiều cao + hộp cây
FR = {'tree1': dict(mn=(-0.7287, 0.7212, -0.6970), mx=(0.8337, 3.0761, 0.7411), H=3.101, bx=(-0.815, 0.92)),
      'tree2': dict(mn=(-0.9938, 0.6682, -0.8618), mx=(0.8435, 2.6255, 0.8451), H=2.694, bx=(-1.052, 0.89))}
M32 = 0xffffffff
def imul(a, b): return ((a & M32) * (b & M32)) & M32
def h3(x, y, z, s):
    h = imul(x, 374761393) ^ imul(y, 668265263) ^ imul(z, 1274126177) ^ imul(s, 1442695041)
    h = imul(h ^ (h >> 13), 1274126177); h ^= h >> 16
    return (h & M32) / 4294967295
def clumps(q):
    s = int(q['seed']); n = int(q['n']); C = [(0, -0.02, 0, 0.9 - 0.12 * q['gap'])]; a0 = h3(1, 2, 3, s) * 6.283
    for i in range(n):
        a = a0 + i / n * 6.283 + (h3(i, 7, 1, s) - 0.5) * 1.1
        el = 0.05 + h3(i, 3, 9, s) * 0.62
        d = (0.42 + h3(i, 5, 2, s) * 0.14) * q['sp']; ce = math.cos(math.asin(min(0.95, el)))
        C.append((math.cos(a) * ce * d, el * d * 0.95, math.sin(a) * ce * d, 0.5 + h3(i, 9, 4, s) * 0.12))
    C.append(((h3(5, 5, 5, s) - 0.5) * 0.2, 0.25, (h3(6, 6, 6, s) - 0.5) * 0.2, 0.7))
    return C
def shellR(nx, ny, nz, C):
    acc = np.zeros_like(nx); K = 14
    for (cx, cy, cz, r) in C:
        b = nx * cx + ny * cy + nz * cz; disc = b * b - (cx * cx + cy * cy + cz * cz - r * r)
        ok = disc > 0; acc += np.where(ok, np.exp(np.minimum(K * (b + np.sqrt(np.maximum(disc, 0))), 60)), 0)
    return np.where(acc > 0, np.log(np.maximum(acc, 1e-30)) / K, 0.7)
def ss(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)
def radialF(nx, ny, nz, C, q):
    f = np.clip(shellR(nx, ny, nz, C) / 0.97, 0.8, 1.22 + 0.1 * q['gap'])
    k = ss((0.2 - ny) / 0.55)
    return f + (1 - f) * k
def deform(x0, y0_, z0, fr, q, C):
    c = [(a + b) / 2 for a, b in zip(fr['mn'], fr['mx'])]; r = [(b - a) / 2 for a, b in zip(fr['mn'], fr['mx'])]
    H = fr['H']; Y0 = fr['mn'][1]; R = q['raise'] * H
    yb = Y0 + r[1] * 0.25; y1 = c[1]
    w = ss((y0_ - yb) / (y1 - yb))
    dx, dy, dz = (x0 - c[0]) / r[0], (y0_ - c[1]) / r[1], (z0 - c[2]) / r[2]; L = np.maximum(np.sqrt(dx * dx + dy * dy + dz * dz), 1e-6)
    f = radialF(dx / L, dy / L, dz / L, C, q); g = 1 + (f - 1) * w * np.minimum(1, L * 1.2)
    x = c[0] + (x0 - c[0]) * g; y = c[1] + (y0_ - c[1]) * g; z = c[2] + (z0 - c[2]) * g
    dr = max(0, q['cw'] - 0.95) * 1.5; hd = np.minimum(1.2, np.sqrt(dx * dx + dz * dz))
    y = y - dr * r[1] * hd * hd * ss((0.7 - dy) / 0.9) * w
    wc = ss((y0_ - (Y0 - 0.35 * r[1])) / (0.6 * r[1])); fh = np.maximum(0, 1 - y0_ / (0.11 * H)); hs = wc * q['cw'] + (1 - wc) * q['tw'] * (1 + q['fl'] * fh ** 3)
    x = x * hs
    y = np.where(y >= Y0, Y0 + R + (y - Y0) * q['ch'], y * (Y0 + R) / Y0)
    lean = np.power(np.maximum(0, y / H), 1.8) * H
    return x + q['lx'] * lean, y
meta = json.load(open(os.path.join(DEC, 'h_meta.json')))
for base, vs in VARS.items():
    im = np.asarray(Image.open(os.path.join(DEC, 'h_' + base + '.png')).convert('RGBA')).astype(np.float32)
    Hh, Ww = im.shape[:2]; M = meta[base]; fr = FR[base]
    ppm = Ww / M['w']; cx = (fr['bx'][0] + fr['bx'][1]) / 2
    def px2w(u, v): return cx + (u + 0.5 - Ww / 2) / ppm, (Hh - (v + 0.5)) / ppm - M['base'] * M['h']
    zc = (fr['mn'][2] + fr['mx'][2]) / 2
    for vi, q in enumerate(vs):
        C = clumps(q)
        # canvas ra: rộng/cao thêm 40% (cùng px/m)
        W2, H2 = int(Ww * 2.0) // 2 * 2, int(Hh * 1.5)
        uu, vv = np.meshgrid(np.arange(W2), np.arange(H2))
        X = cx + (uu + 0.5 - W2 / 2) / ppm; Y = (H2 - (vv + 0.5)) / ppm - M['base'] * M['h']
        # nghịch đảo lặp: tìm p sao cho deform(p) = (X,Y)
        px, py = X.copy(), Y.copy()
        for _ in range(16):
            fx, fy = deform(px, py, np.full_like(px, zc), fr, q, C)
            px -= (fx - X) * 0.8; py -= (fy - Y) * 0.8
        su = (px - cx) * ppm + Ww / 2 - 0.5; sv = Hh - ((py + M['base'] * M['h']) * ppm) - 0.5
        # lấy mẫu song tuyến
        u0 = np.floor(su).astype(int); v0 = np.floor(sv).astype(int); fu = (su - u0)[..., None]; fv = (sv - v0)[..., None]
        def S(u, v):
            ok = (u >= 0) & (u < Ww) & (v >= 0) & (v < Hh)
            out = im[np.clip(v, 0, Hh - 1), np.clip(u, 0, Ww - 1)].copy(); out[~ok] = 0; return out
        out = S(u0, v0) * (1 - fu) * (1 - fv) + S(u0 + 1, v0) * fu * (1 - fv) + S(u0, v0 + 1) * (1 - fu) * fv + S(u0 + 1, v0 + 1) * fu * fv
        a = out[..., 3] > 8
        ys, xs = np.where(a); pad = 4
        x0, x1 = max(0, xs.min() - pad), min(W2, xs.max() + pad + 1); y0, y1 = max(0, ys.min() - pad), min(H2, ys.max() + pad + 1)
        # đối xứng quanh tâm cây (để billboard xoay đúng gốc): giữ cột tâm ở giữa
        half = max(W2 / 2 - x0, x1 - W2 / 2); x0, x1 = int(W2 / 2 - half), int(W2 / 2 + half)
        crop = out[y0:y1, max(0, x0):min(W2, x1)]
        img = Image.fromarray(np.clip(crop, 0, 255).astype(np.uint8), 'RGBA')
        k = base + '_v%d' % (vi + 1)
        img.save(os.path.join(DEC, 'h_' + k + '.png'), optimize=True)
        bot_v = H2 - (M['base'] * M['h']) * ppm      # đáy cây (y=0) trên canvas
        hh = crop.shape[0] / ppm
        meta[k] = {'w': round(crop.shape[1] / ppm, 3), 'h': round(hh, 3), 'bh': round(float(hh * (1 - (y1 - bot_v) / crop.shape[0])), 3), 'base': round(float((y1 - bot_v) / crop.shape[0]), 4)}
        print(k, meta[k], img.size)
json.dump(meta, open(os.path.join(DEC, 'h_meta.json'), 'w'))
